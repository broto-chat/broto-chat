import { createHash, timingSafeEqual } from 'node:crypto'
import { totalmem } from 'node:os'
import { join } from 'node:path'
import {
  type Config,
  conexoesStdio,
  execucoesSimultaneas,
  infoDoBuild,
  VERSAO,
  VERSAO_MINIMA_APP,
} from '@broto/config'
import type { Banco } from '@broto/db'
import {
  Apps,
  type CodigoErroConta,
  type ErroDeConta,
  type EscolhaDeConta,
  type GanchosGestao,
  Motor,
} from '@broto/motor'
import {
  type Agente,
  type Aviso,
  CATALOGO_APPS,
  type Conexao,
  type ContaIa,
  casaComRotina,
  chaveApp,
  criaCiclo,
  custo,
  descreveErro,
  destinoDoPedido,
  type EventoGithub,
  horaNoFuso,
  type Id,
  inicioDoMes,
  leEventoGithub,
  leQuandoGithub,
  limiteDe,
  type Preferencias,
  permissoesDe,
  podeAprovar,
  type Rotina,
  type SituacaoVoz,
  type Workspace,
} from '@broto/tipos'
import { type Context, Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { serveStatic } from 'hono/bun'
import { secureHeaders } from 'hono/secure-headers'
import type { AgendaGoogle } from './agendaGoogle'
import { Atualizador } from './atualizacao'
import { pessoaDoPedido } from './auth'
import { entregaVisivel } from './avisoVisivel'
import { SEGREDOS } from './chaves'
import type { Cifra } from './cifra'
import { criaEnviador, type Enviador } from './email'
import { ipPrivadoLiberado, laco, recusaEnderecoLocal } from './enderecoLocal'
import { Central } from './eventos'
import { rotasGithubApp } from './githubApp'
import { doWs, ErroPedido, type Vars } from './http/pedido'
import { criaPermissoes } from './http/permissoes'
import { registraRotas } from './http/registro'
import { BloqueioTotp, ipDoPedido, Limitador, limitaPorIp } from './limite'
import { LimiteHora, MAX_DISPAROS_HORA } from './limiteGithub'
import { LoginsClaude, pastaDaConta } from './loginClaude'
import { CentralMaquinas, hashToken, novoToken } from './maquinas'
import { criaNuvens, type ProvedorNuvem } from './nuvem'
import {
  caminhoSeguro,
  criaLog,
  type Log,
  Metricas,
  observa,
  RegistroErros,
  tokenMetricasCerto,
} from './observabilidade'
import { PreviasDeLink } from './previaLink'
import { ehDoApp, enviaPushApp } from './pushApp'
import { PedidosDeSenha, rotasSenha } from './recuperaSenha'
import { criaRelogios, encerraTudo } from './relogios'
import { rotasSso } from './rotasSso'
import { type lerDisco, registraVersao } from './saude'
import { rotasScim } from './scim'
import { aleatorio } from './sso'
import { PonteTelegram } from './telegram'
import { emGb, passaTravado, TravaDeDisco, textoDaTrava } from './travaDeDisco'
import { VigiaGithub } from './vigiaGithub'
import { escolheMotorDeVoz, type MotorEscolhido, transcreve } from './voz'
import { lePcm, VozLocal } from './vozLocal'
import { type AvisoPush, chavesVapid, enviaPush, type Inscricao } from './webpush'

export interface Dependencias {
  config: Config
  db: Banco
  cifra: Cifra
  /** troca o motor (testes) */
  motor?: Motor
  /** troca as conexões com apps (testes) */
  apps?: Apps
  /** troca os provedores de nuvem (testes) */
  nuvens?: ProvedorNuvem[]
  /** troca o fetch do webhook de auditoria (testes) */
  fetch?: typeof fetch
  /** a leitura do espaço em disco: o main.ts passa a da máquina; sem ela, nada trava por disco */
  disco?: typeof lerDisco
  /** troca o log (testes) */
  log?: Log
  /** erros recentes deste servidor (o main.ts passa o mesmo que pega os erros do processo) */
  erros?: RegistroErros
  /** troca o fetch da descoberta e do teste de modelos locais (testes) */
  buscaLocal?: typeof fetch
  /** troca o fetch do GitHub App (testes) */
  buscaGithub?: typeof fetch
  /** entradas das contas Claude por login (testes trocam o `claude` por um falso) */
  loginsClaude?: LoginsClaude
  /** troca a consulta de registros TXT da prova de domínio do SSO (testes) */
  txt?: (nome: string) => Promise<string[][]>
  /** troca o envio de e-mail (testes) */
  enviador?: Enviador
  /** troca o fetch da procura de versão nova e a conferência do atualizador (testes) */
  buscaAtualizacao?: typeof fetch
  /** fetch do motor de transcrição das mensagens de voz (os testes trocam) */
  buscaVoz?: typeof fetch
  /** os modelos de voz que rodam neste servidor (os testes trocam) */
  vozLocal?: VozLocal
  /** a agenda do Google das Reuniões (nos testes, com o Google de mentira) */
  agendaGoogle?: AgendaGoogle
  /** fetch para api.telegram.org (os testes trocam) */
  fetchTelegram?: typeof fetch
  /** prévias de link nas mensagens (testes trocam a rede) */
  previas?: PreviasDeLink
  existeArquivo?: (caminho: string) => boolean
  horaAgora?: () => number
  /** troca o fetch do Web Push (testes) */
  buscaPush?: (url: string, init: RequestInit) => Promise<Response>
}

const hashDe = (x: string) => createHash('sha256').update(x).digest()

/** o maior corpo que a API aceita (10 MB); mais que isso volta 413 */
const LIMITE_CORPO = 10 * 1024 * 1024

/**
 * O servidor do broto.chat: API em /api, tempo real em /api/w/:ws/eventos (SSE) e, em
 * produção, o front compilado. Um processo só.
 */
export function criaApp(d: Dependencias) {
  const { config: cfg, db, cifra } = d
  const central = new Central()
  const relogios = criaRelogios()
  registraVersao(db, VERSAO)
  const chaves = new Map<string, string>()
  const loginsClaude =
    d.loginsClaude ??
    new LoginsClaude({ dataDir: cfg.DATA_DIR, bin: cfg.CLAUDE_BIN, novoId: () => aleatorio(12) })

  const carregaChaves = async (ws: Id) => {
    for (const n of SEGREDOS) {
      const v = db.segredo(ws, n)
      if (v) chaves.set(`${ws}:${n}`, await cifra.decifra(v).catch(() => ''))
      else chaves.delete(`${ws}:${n}`)
    }
    // a chave de cada conta de IA (ADR 0029): só em memória, para o motor escolher na hora
    for (const k of [...chaves.keys()]) if (k.startsWith(`${ws}:conta-ia:`)) chaves.delete(k)
    for (const conta of db.contasIa(ws)) {
      const v = db.segredo(ws, `conta-ia:${conta.id}`)
      if (v) chaves.set(`${ws}:conta-ia:${conta.id}`, await cifra.decifra(v).catch(() => ''))
    }
  }
  // no arranque: rotinas e passagens rodam antes de alguém abrir o app
  void (async () => {
    for (const w of db.todosWorkspaces()) {
      await carregaChaves(w.id).catch(() => {})
      chaves.set(`${w.id}:carregado`, '1')
    }
  })()

  /** Conta de IA de uma chamada do motor (ADR 0028, 0029): a fixa do agente ou a primeira da ordem com folga. */
  const contaPara = (agente: Agente, pular: ReadonlySet<Id>): EscolhaDeConta => {
    const ws = agente.workspaceId
    if (agente.provedor !== 'anthropic' && agente.provedor !== 'openai' && agente.provedor !== 'claude-code')
      return { tipo: 'nenhuma' }
    const agora = Date.now()
    // removida e pausada não contam: com todas pausadas, vale o caminho antigo (chave do cofre ou login da máquina)
    const contas = db
      .contasIa(ws)
      .filter((x) => x.provedor === agente.provedor && !x.removidaEm && x.estado !== 'desativada')
    if (!contas.length) return { tipo: 'nenhuma' }
    const chaveDe = (id: Id) => chaves.get(`${ws}:conta-ia:${id}`) || ''
    // conta de login do Claude Code não tem chave: vale a pasta dela
    const login = (x: ContaIa) => x.provedor === 'claude-code'
    const livre = (x: ContaIa) =>
      !pular.has(x.id) &&
      (login(x) || !!chaveDe(x.id)) &&
      (x.estado === 'ativa' || (x.estado === 'limite' && (x.limiteAte ?? 0) <= agora))
    const escolhe = (x: ContaIa): EscolhaDeConta => ({
      tipo: 'conta',
      id: x.id,
      apelido: x.apelido,
      chave: login(x) ? '' : chaveDe(x.id),
      ...(x.enderecoBase ? { enderecoBase: x.enderecoBase } : {}),
      ...(login(x) ? { pasta: pastaDaConta(cfg.DATA_DIR, x.id) } : {}),
    })
    const fixa = agente.contaIaId ? contas.find((x) => x.id === agente.contaIaId) : undefined
    if (fixa)
      return livre(fixa)
        ? escolhe(fixa)
        : { tipo: 'fixa', apelido: fixa.apelido, voltaEm: fixa.limiteAte ?? undefined }
    const conta = contas.find(livre)
    if (conta) return escolhe(conta)
    const volta = contas
      .map((x) => x.limiteAte ?? 0)
      .filter((t) => t > agora)
      .sort((a, b) => a - b)[0]
    return { tipo: 'esgotadas', voltaEm: volta }
  }

  /** Uma conta falhou: limite e crédito voltam com o tempo; credencial ruim fica inválida até trocar. */
  const marcaConta = (contaId: Id, codigo: CodigoErroConta, voltaEm?: number, erro?: ErroDeConta) => {
    const conta = db.contaIa(contaId)
    if (!conta) return
    // o texto cru do provedor só no log do servidor, cortado: é o que explica um "acesso recusado"
    if (erro) log.warn('conta de IA parou', { contaId, codigo, bruto: erro.bruto.slice(0, 600) })
    const limite = codigo === 'limite_esgotado' || codigo === 'credito_esgotado'
    // conta Claude por login: antes de dizer "acesso recusado", confere com o próprio `claude` se o
    // login caiu mesmo; se ele diz que está logado, foi falha de momento e a conta continua valendo
    if (!limite && conta.provedor === 'claude-code') {
      void loginsClaude.status(pastaDaConta(cfg.DATA_DIR, conta.id)).then((st) => {
        if (st.logado) {
          log.warn('conta Claude falhou mas segue logada; não marquei como recusada', { contaId, codigo })
          return
        }
        aplicaMarca(conta, codigo, voltaEm, st.motivo ?? erro?.message)
      })
      return
    }
    aplicaMarca(conta, codigo, voltaEm, erro?.message)
  }
  const aplicaMarca = (conta: ContaIa, codigo: CodigoErroConta, voltaEm?: number, motivo?: string) => {
    const contaId = conta.id
    const nova =
      codigo === 'limite_esgotado' || codigo === 'credito_esgotado'
        ? db.atualizaContaIa(contaId, {
            estado: 'limite',
            limiteAte: voltaEm ?? Date.now() + (codigo === 'credito_esgotado' ? 6 : 1) * 3600_000,
            motivo: motivo ?? null,
          })
        : db.atualizaContaIa(contaId, { estado: 'invalida', limiteAte: null, motivo: motivo ?? null })
    db.registra({
      workspaceId: conta.workspaceId,
      tipo: 'conta_ia.indisponivel',
      atorTipo: 'sistema',
      atorId: null,
      resumo: `A conta de IA ${conta.apelido} ficou ${nova?.estado === 'invalida' ? 'sem acesso' : 'no limite'}`,
      dados: { contaId, codigo },
    })
    avisa(conta.workspaceId, { tipo: 'contas_ia', workspaceId: conta.workspaceId })
  }
  const contaOk = (contaId: Id) => {
    const conta = db.contaIa(contaId)
    if (conta?.estado !== 'limite') return
    db.atualizaContaIa(contaId, { estado: 'ativa', limiteAte: null })
    avisa(conta.workspaceId, { tipo: 'contas_ia', workspaceId: conta.workspaceId })
  }
  const ambiente: Record<string, string | undefined> = {
    ANTHROPIC_API_KEY: cfg.ANTHROPIC_API_KEY,
    OPENAI_API_KEY: cfg.OPENAI_API_KEY,
    OPENAI_BASE_URL: cfg.OPENAI_BASE_URL,
    VOZ_URL: cfg.VOZ_URL,
    VOZ_API_KEY: cfg.VOZ_API_KEY,
    VOZ_MODELO: cfg.VOZ_MODELO,
  }
  /** o token de instalação do app do GitHub, ligado quando as rotas do GitHub existem */
  let tokenGithub: ((ws: Id) => Promise<string>) | null = null
  const apps =
    d.apps ??
    new Apps({
      db,
      publicUrl: cfg.PUBLIC_URL,
      stdio: conexoesStdio(cfg),
      avisa: (ws, a) => central.avisa(ws, a),
      // MCP por HTTP não alcança a rede interna (#527): só o que o dono do servidor liberou e,
      // com o servidor só nesta máquina, o próprio localhost (servidor MCP local)
      rede: {
        excecoes: [
          ...cfg.CONEXOES_REDE_INTERNA,
          ...(['127.0.0.1', '::1', 'localhost'].includes(cfg.HOST) ? ['localhost', '127.0.0.1', '::1'] : []),
        ],
        // ...menos a porta do próprio broto, que só abre se escrita com a porta (#702)
        proibidos: ['localhost', '127.0.0.1', '::1', '0.0.0.0'].map((h) => `${h}:${cfg.PORT}`),
      },
      tokenGithubApp: (ws) => {
        if (!tokenGithub) throw new Error('o app do GitHub não está ligado neste servidor')
        return tokenGithub(ws)
      },
      cofre: {
        le: async (ws, n) => {
          const v = db.segredo(ws, n)
          return v ? await cifra.decifra(v).catch(() => undefined) : undefined
        },
        grava: async (ws, n, v) => db.guardaSegredo(ws, n, await cifra.cifra(v)),
      },
    })
  const maquinas = new CentralMaquinas({
    db,
    avisa: (ws, a) => central.avisa(ws, a),
    enderecoInterno: () => cfg.ENDERECO_INTERNO ?? `http://localhost:${cfg.PORT}`,
    dataDir: cfg.DATA_DIR,
    programaMaquina: cfg.MAQUINA_BIN,
    // assumir a tela é poder fazer tudo o que o agente faz nela: só quem decide os pedidos dele
    // ou quem gerencia as máquinas (ADR 0059)
    podeAssumir: (wsId, pessoaId, agenteId) => quemDecideAgente(wsId, pessoaId, agenteId, true),
    // devolveu a tela com um pedido de ajuda aberto: o agente segue (ADR 0059)
    aoDevolver: ({ workspaceId, agenteId, pessoaId }) => {
      if (!quemDecideAgente(workspaceId, pessoaId, agenteId, false)) return
      for (const ap of db.aprovacoes(workspaceId, 'pendente')) {
        if (ap.agenteId !== agenteId || ap.ferramenta !== 'pedir_ajuda_na_tela') continue
        db.respondeAprovacao(ap.id, 'feito')
        try {
          motor.decide(ap.id, 'aprovada', pessoaId, 'conversa')
        } catch (e) {
          log.warn('ajuda na tela', { erro: descreveErro(e) })
        }
      }
    },
    origemPermitida: (origem, host) => {
      try {
        const o = new URL(origem)
        return (
          o.origin === new URL(cfg.PUBLIC_URL).origin ||
          (host !== null && o.host === host) ||
          (laco(new URL(cfg.PUBLIC_URL).hostname) && laco(o.hostname))
        )
      } catch {
        return false
      }
    },
  })
  // o que a gestão faz fora do banco; preenchido mais abaixo (o e-mail nasce depois do motor)
  const ganchosGestao: GanchosGestao = {}
  // o motor nasce antes do e-mail; o aviso dele passa pelo mesmo caminho
  let avisaDoMotor = (ws: Id, a: Aviso) => central.avisa(ws, a)
  /**
   * Endereço do runtime local da primeira conta local ativa (ADR 0028), sem o /v1 que o motor
   * acrescenta. Vence o segredo antigo OLLAMA_URL. Conta removida, desativada ou inválida não conta.
   */
  const enderecoLocalDaConta = (ws: Id) => {
    const conta = db
      .contasIa(ws)
      .find(
        (x) =>
          x.provedor === 'ollama' &&
          x.estado === 'ativa' &&
          x.enderecoBase &&
          !recusaEnderecoLocal(x.enderecoBase, { redePrivada: cfg.CONTAS_IA_REDE_PRIVADA }),
      )
    return conta?.enderecoBase?.replace(/\/v1\/?$/, '')
  }
  const motor =
    d.motor ??
    new Motor({
      apps,
      db,
      dataDir: cfg.DATA_DIR,
      urlPublica: cfg.PUBLIC_URL,
      avisa: (ws, a) => avisaDoMotor(ws, a),
      chave: (ws, n) =>
        (n === 'OLLAMA_URL' && enderecoLocalDaConta(ws)) ||
        chaves.get(`${ws}:${n}`) ||
        ambiente[n] ||
        undefined,
      contas: { contaPara, marcaConta, contaOk },
      ollamaUrl: cfg.OLLAMA_URL,
      claudeBin: cfg.CLAUDE_BIN,
      paralelas: execucoesSimultaneas(cfg.EXECUCOES_SIMULTANEAS, totalmem()),
      repeticao: {
        repeticoes: cfg.PROVEDOR_REPETICOES,
        recuoMs: cfg.PROVEDOR_RECUO_MS,
        recuoMaxMs: cfg.PROVEDOR_RECUO_MAX_MS,
      },
      limiteFerramentas: cfg.FERRAMENTAS_LIMITE,
      ...(cfg.MEMORIA_EMBEDDINGS === 'ligado'
        ? { embeddings: { modelo: cfg.MEMORIA_EMBEDDING_MODELO } }
        : {}),
      openaiBase: cfg.OPENAI_BASE_URL,
      // conta compatível com OpenAI: confere o IP resolvido a cada chamada e a cada redirecionamento
      redeContasIa: (base) => {
        const liberado = cfg.CONTAS_IA_REDE_PRIVADA ? ipPrivadoLiberado(base) : null
        return { excecoes: liberado ? [liberado] : [] }
      },
      maquinas,
      maquinaPadrao: (ws) => maquinaDoTime(ws),
      registraErro: (wsId, e, onde) => {
        erros.registra('servidor', e, onde, wsId)
      },
      cofre: async (id) => {
        const v = db.valorCofre(id)
        return v ? await cifra.decifra(v) : null
      },
      ganchos: ganchosGestao,
      comandos: { segundos: cfg.COMANDO_TIMEOUT_S, maxSaidaKb: cfg.COMANDO_MAX_SAIDA_KB },
      enderecoPonte: () => cfg.ENDERECO_INTERNO ?? `http://localhost:${cfg.PORT}`,
    })
  const enviador = d.enviador ?? criaEnviador(cfg.SMTP_URL, cfg.SMTP_DE)
  ganchosGestao.convidou = (cv, ws, quem) => {
    if (!enviador) return
    const nome = (quem && db.pessoa(quem)?.nome) || 'Alguém'
    enviador({
      para: cv.email,
      assunto: `${nome} chamou você para o ${ws.nome} no broto.chat`,
      texto: `${nome} chamou você para o time ${ws.nome}, onde pessoas e agentes trabalham juntos.\n\nEntre por aqui:\n${cfg.PUBLIC_URL}/convite/${cv.token}`,
    }).catch((e) => log.error('convite', { erro: descreveErro(e) }))
  }
  ganchosGestao.conexaoMudou = (cx, ligar) => {
    void apps
      .fecha(cx.id)
      .then(async () => {
        if (!ligar) return
        const nova = await apps.testa(cx)
        avisa(cx.workspaceId, { tipo: 'conexao', conexao: nova })
      })
      .catch((e) => log.error('app', { erro: descreveErro(e) }))
  }
  ganchosGestao.conexaoApagada = (cx) => {
    void apps.fecha(cx.id).catch(() => {})
  }
  ganchosGestao.maquinaApagada = (m) => maquinas.remove(m)

  /** Em silêncio agora? ("22:00" a "08:00" atravessa a meia-noite.) */
  const emSilencio = (p: Preferencias, fuso: string) => {
    const sil = p.notificacoes.silencio
    if (!sil) return false
    const agora = horaNoFuso(Date.now(), fuso)
    return sil.de <= sil.ate ? agora >= sil.de && agora < sil.ate : agora >= sil.de || agora < sil.ate
  }

  /** Avisos por e-mail e por Web Push (#478), para quem pediu, fora do horário de silêncio. */
  const porEmail = (wsId: Id, a: Aviso) => {
    const ws = db.workspace(wsId)
    if (!ws) return
    let tipo: keyof Preferencias['notificacoes']['tipos'] | null = null
    let assunto = ''
    let texto = ''
    let so: Id | null = null
    let para: Id[] | null = null
    let caminho = `/w/${wsId}`
    if (a.tipo === 'aprovacao' && a.aprovacao.estado === 'pendente') {
      const ag = db.agente(a.aprovacao.agenteId)
      if (ag) para = destinoDoPedido(ag, db.setores(wsId))
      tipo = 'aprovacoes'
      caminho = `/w/${wsId}/caixa`
      assunto = `${ag?.nome ?? 'Um agente'} pede seu ok`
      texto = `${a.aprovacao.titulo}\n\nAbra o broto.chat para aprovar ou recusar:\n${cfg.PUBLIC_URL}/w/${wsId}`
    } else if (a.tipo === 'execucao' && a.execucao.estado === 'falhou') {
      const ag = db.agente(a.execucao.agenteId)
      tipo = 'falhas'
      assunto = `${ag?.nome ?? 'Um agente'} não conseguiu: ${a.execucao.titulo}`
      texto = `${a.execucao.erro ?? 'Algo deu errado.'}\n\n${cfg.PUBLIC_URL}/w/${wsId}`
    } else if (a.tipo === 'entrega') {
      // arquivo que saiu de uma conversa: só para quem está nela (#675)
      const conversaId = a.entrega.execucaoId ? (db.execucao(a.entrega.execucaoId)?.conversaId ?? null) : null
      if (conversaId)
        para = db
          .participantes(conversaId)
          .filter((x) => x.tipo === 'pessoa')
          .map((x) => x.id)
      tipo = 'entregas'
      assunto = `Pronto: ${a.entrega.titulo}`
      caminho = `/w/${wsId}/biblioteca`
      texto = `${a.entrega.formato.toUpperCase()} pronto na Biblioteca:\n${cfg.PUBLIC_URL}/w/${wsId}/biblioteca`
    } else if (a.tipo === 'mensagem' && a.mensagem.autorTipo === 'agente') {
      const ag = db.agente(a.mensagem.autorId ?? '')
      const citado = db
        .membros(wsId)
        .find((m) => new RegExp(`@${m.nome.split(' ')[0]}\\b`, 'iu').test(a.mensagem.texto))
      if (citado) {
        tipo = 'mencoes'
        so = citado.id
        caminho = `/w/${wsId}/c/${a.conversaId}`
        assunto = `${ag?.nome ?? 'Um agente'} mencionou você`
        texto = `${a.mensagem.texto.slice(0, 2000)}\n\n${cfg.PUBLIC_URL}/w/${wsId}/c/${a.conversaId}`
      }
    }
    if (!tipo) return
    for (const m of db.membros(wsId)) {
      const pref = db.preferencias(wsId, m.id)
      if (!pref.notificacoes.tipos[tipo]) continue
      const porMail = !!enviador && pref.notificacoes.email
      const aparelhos = db.pushDe(m.id)
      if (!porMail && aparelhos.length === 0) continue
      if (so && m.id !== so) continue
      if (para && !para.includes(m.id)) continue
      // a mesma regra das rotas e do /eventos (#698); na dúvida, não manda
      let pode = false
      try {
        pode = emailVisivel(ws, m.id, a)
      } catch {}
      if (!pode) continue
      if (emSilencio(pref, ws.ajustes.fuso)) continue
      if (porMail && enviador)
        enviador({ para: m.email, assunto, texto }).catch((e) =>
          log.error('e-mail', { erro: descreveErro(e) }),
        )
      if (aparelhos.length > 0)
        void empurra(aparelhos, {
          titulo: assunto,
          texto: texto.split('\n')[0] ?? '',
          url: caminho,
          etiqueta: tipo,
        }).catch((e) => log.error('push', { erro: descreveErro(e) }))
    }
  }
  /** Manda o aviso a cada aparelho; inscrição que o serviço diz estar morta é apagada. */
  const empurra = async (aparelhos: Inscricao[], aviso: AvisoPush) => {
    // o app de celular nativo recebe pelo serviço de push do Expo; o navegador, por Web Push
    const doApp = aparelhos.filter((i) => ehDoApp(i.endpoint)).map((i) => i.endpoint)
    if (doApp.length) for (const morto of await enviaPushApp(doApp, aviso, d.buscaPush)) db.apagaPush(morto)
    const navegadores = aparelhos.filter((i) => !ehDoApp(i.endpoint))
    if (!navegadores.length) return
    const k = await chavesVapid(db, cifra)
    const contato = cfg.PUBLIC_URL.startsWith('https://') ? cfg.PUBLIC_URL : 'https://broto.chat'
    for (const i of navegadores) {
      if ((await enviaPush(i, aviso, k, contato, d.buscaPush)) === 'expirada') db.apagaPush(i.endpoint)
    }
  }
  /**
   * O e-mail deste aviso pode ir para esta pessoa (#698)? Falha só para quem vê o agente e, se a
   * execução é de uma conversa, participa dela ou decide os pedidos do agente; entrega pela regra
   * da Biblioteca. Pedido de ok e menção já têm destino certo.
   */
  const emailVisivel = (ws: Workspace, pessoaId: Id, a: Aviso) => {
    if (a.tipo === 'execucao') {
      if (!visaoDe(ws, pessoaId).ve(a.execucao.agenteId)) return false
      return leitorDe(ws, pessoaId, permissoesDe(contextoDe(ws, pessoaId))).trabalho(a.execucao)
    }
    if (a.tipo === 'entrega') {
      const l = leitorDe(ws, pessoaId, permissoesDe(contextoDe(ws, pessoaId)))
      return entregaVisivel(
        a.entrega,
        { ve: visaoDe(ws, pessoaId).ve, decide: l.decide },
        l.participa,
        conversaDaExecucao,
      )
    }
    return true
  }
  // Telegram (ADR 0071): o que chega no bot entra pelas rotas do app, como a pessoa, com o token dela;
  // `app` só é usado quando chega algo, depois de montado
  const telegram = new PonteTelegram({
    db,
    cifra,
    publicUrl: cfg.PUBLIC_URL,
    ...(d.fetchTelegram ? { fetch: d.fetchTelegram } : {}),
    chamaApi: (metodo, caminho, token, corpo) =>
      Promise.resolve(
        app.request(`http://broto.local${caminho}`, {
          method: metodo,
          headers: {
            authorization: `Bearer ${token}`,
            ...(corpo ? { 'content-type': 'application/json' } : {}),
          },
          ...(corpo ? { body: JSON.stringify(corpo) } : {}),
        }),
      ),
  })
  const avisa = (ws: Id, a: Aviso) => {
    central.avisa(ws, a)
    porEmail(ws, a)
    telegram.aviso(ws, a)
  }
  avisaDoMotor = avisa

  const app = new Hono<{ Variables: Vars }>()
  const log = d.log ?? criaLog(cfg.LOG_NIVEL, cfg.LOG_FORMATO)
  const metricas = new Metricas()
  const erros = d.erros ?? new RegistroErros()
  app.use('*', observa(log, metricas))

  // ---- limite de tentativas (issue #36)
  const janelaMs = cfg.LIMITE_JANELA_S * 1000
  const porIp = new Limitador(cfg.LIMITE_TENTATIVAS, janelaMs)
  const porConta = new Limitador(cfg.LIMITE_TENTATIVAS, janelaMs)
  const porTokenIp = new Limitador(cfg.LIMITE_TENTATIVAS * 3, janelaMs)
  const porCadastro = new Limitador(cfg.LIMITE_TENTATIVAS, janelaMs)
  // /parear-celular/ver (#1050): conta também o pedido que dá certo, para não virar sonda de bilhetes
  const porVerPareamento = new Limitador(cfg.LIMITE_TENTATIVAS * 3, janelaMs)
  const totp = new BloqueioTotp(5)
  const ipDe = (c: Context) => ipDoPedido(c, cfg.TRUST_PROXY)
  for (const caminho of [
    '/scim/*',
    '/api/gatilho/*',
    '/api/gancho/*',
    '/api/mcp/*',
    '/api/convite/*',
    '/api/v1/*',
  ])
    app.use(caminho, limitaPorIp(porTokenIp, ipDe))
  app.use('/api/conta/cadastro', async (c, next) =>
    c.req.method === 'POST' ? limitaPorIp(porCadastro, ipDe, true)(c, next) : next(),
  )
  // cabeçalhos de segurança em toda resposta; HSTS só quando o endereço é https
  app.use(
    '*',
    secureHeaders({
      xContentTypeOptions: true,
      xFrameOptions: 'DENY',
      contentSecurityPolicy: { frameAncestors: ["'none'"] },
      referrerPolicy: 'same-origin',
      strictTransportSecurity: cfg.PUBLIC_URL.startsWith('https:')
        ? 'max-age=15552000; includeSubDomains'
        : false,
      crossOriginResourcePolicy: false,
      crossOriginOpenerPolicy: false,
    }),
  )
  // corpo grande demais é recusado antes de ser lido (413)
  app.use(
    '/api/*',
    bodyLimit({
      maxSize: LIMITE_CORPO,
      onError: (c) => c.json({ erro: 'O pedido é grande demais.' }, 413),
    }),
  )

  // ---- trava de disco: com o disco quase cheio, o broto para os agentes antes que uma gravação
  // falhe pela metade, recusa o que grava e volta sozinho quando há espaço

  /** Os processos dos agentes que gravam no disco do servidor: os locais e os da máquina "Este servidor". */
  const paraProcessosNoDisco = async () => {
    motor.processos.encerra()
    for (const w of db.todosWorkspaces())
      for (const m of db.maquinas(w.id)) {
        if (m.tipo !== 'servidor' || !maquinas.ligada(m.id)) continue
        for (const a of db.agentes(w.id)) {
          const r = await maquinas
            .pede<{ processos?: { id: string; estado: string }[] }>(
              m.id,
              { tipo: 'processo', agente: a.id, acao: 'listar' },
              10_000,
            )
            .catch(() => null)
          for (const p of r?.processos ?? [])
            if (p.estado === 'rodando')
              await maquinas
                .pede(m.id, { tipo: 'processo', agente: a.id, acao: 'parar', id: p.id }, 10_000)
                .catch(() => null)
        }
      }
  }
  const travaDeDisco = new TravaDeDisco({
    ler: () => d.disco?.(cfg.DATA_DIR) ?? null,
    aoTravar: (livre) => {
      const paradas = motor.travar(textoDaTrava(livre))
      log.warn('disco quase cheio: agentes parados', { livre, paradas: paradas.length })
      for (const w of db.todosWorkspaces()) {
        db.registra({
          workspaceId: w.id,
          tipo: 'servidor.disco_travado',
          atorTipo: 'sistema',
          atorId: null,
          resumo: `Disco quase cheio (${emGb(livre)} livres): agentes parados até liberar espaço`,
          dados: { livre, paradas: paradas.filter((e) => e.workspaceId === w.id).length },
        })
        central.avisa(w.id, { tipo: 'disco', ...travaDeDisco.estado })
      }
      paraProcessosNoDisco().catch((e) =>
        log.warn('parar processos na trava de disco', { erro: descreveErro(e) }),
      )
    },
    aoDestravar: (livre) => {
      log.info('disco com espaço de volta: agentes seguem', { livre })
      for (const w of db.todosWorkspaces()) {
        db.registra({
          workspaceId: w.id,
          tipo: 'servidor.disco_destravado',
          atorTipo: 'sistema',
          atorId: null,
          resumo: `Espaço de volta (${emGb(livre)} livres): os agentes seguem de onde pararam`,
          dados: { livre },
        })
        central.avisa(w.id, { tipo: 'disco', ...travaDeDisco.estado })
      }
      motor.destravar()
    },
  })
  travaDeDisco.confere()
  relogios.aCada(() => travaDeDisco.confere(), 30_000)
  // travado, o que grava é recusado (507) antes de chegar ao banco; ler, entrar, sair e apagar passam
  app.use('/api/*', async (c, next) => {
    if (!travaDeDisco.travado || passaTravado(c.req.method, c.req.path)) return next()
    return c.json(
      {
        erro: textoDaTrava(travaDeDisco.estado.livre ?? 0),
        codigo: 'disco_cheio',
        disco: travaDeDisco.estado,
      },
      507,
    )
  })

  app.onError((erro, c) => {
    if (erro instanceof ErroPedido) return c.json({ erro: erro.message }, erro.status)
    log.error('erro não tratado', {
      erro: descreveErro(erro),
      metodo: c.req.method,
      caminho: caminhoSeguro(c.req.path),
    })
    const rota = c.req.routePath && c.req.routePath !== '/*' ? c.req.routePath : 'outra'
    // só entra no relatório o erro de uma rota de workspace, preso a ele (#537)
    const wsDoErro = (c.get('workspace') as Workspace | undefined)?.id
    if (wsDoErro) erros.registra('servidor', erro, `${c.req.method} ${caminhoSeguro(rota)}`, wsDoErro)
    return c.json({ erro: 'Algo deu errado do nosso lado.' }, 500)
  })

  // métricas locais (texto do Prometheus): só com o token do servidor, nunca sem ele
  app.get('/api/metricas', (c) => {
    if (!tokenMetricasCerto(cfg.METRICAS_TOKEN, c)) throw new ErroPedido(401, 'Sem acesso às métricas.')
    return c.text(metricas.texto())
  })

  app.get('/api/health', (c) =>
    c.json({
      ok: true,
      app: 'broto.chat',
      versao: VERSAO,
      versaoMinimaApp: VERSAO_MINIMA_APP,
      build: infoDoBuild(),
      publico: cfg.PUBLIC_URL,
      maquina: { so: process.platform, arquitetura: process.arch },
      // a tela de "disco cheio" pergunta aqui se já pode voltar
      disco: { travado: travaDeDisco.travado },
    }),
  )

  // ---- o app de computador que ligou este servidor (rotas que só ele abre, pelo APP_TOKEN)
  const doApp = (c: Context) => {
    const t = c.req.header('x-broto-app') ?? ''
    const certo = cfg.APP_TOKEN ?? ''
    if (!certo || !timingSafeEqual(hashDe(t), hashDe(certo))) throw new ErroPedido(404, 'Não encontrado.')
  }

  const DIR_MAQUINA = join(import.meta.dir, '..', '..', 'maquina')

  // ---- conta

  const seguro = cfg.PUBLIC_URL.startsWith('https')

  rotasSso({ app, db, cifra, publico: cfg.PUBLIC_URL, seguro, avisa: (ws, a) => avisa(ws, a) })
  rotasScim({ app, db, publico: cfg.PUBLIC_URL, avisa: (ws, a) => avisa(ws, a) })
  // esqueci a senha (#710): link por e-mail, de uso único, que vence em 30 min
  const pedidosDeSenha = new PedidosDeSenha()
  rotasSenha({
    app,
    db,
    enviador,
    publico: cfg.PUBLIC_URL,
    pedidos: pedidosDeSenha,
    ip: ipDe,
    tentativas: cfg.LIMITE_TENTATIVAS,
    janelaMs,
    erro: (texto, dados) => log.error(texto, dados),
  })

  /** A pessoa do pedido, ou 401. */
  const eu = (c: Parameters<typeof pessoaDoPedido>[0]) => {
    const p = pessoaDoPedido(c, db)
    if (!p) throw new ErroPedido(401, 'Entre na sua conta.')
    return p
  }

  // ---- versão nova do servidor (ADR 0058): só quem é dono do primeiro workspace (o dono do
  // servidor) vê e atualiza; num servidor com cadastro aberto, quem chega depois não mexe nele

  const atualizador = new Atualizador({
    db,
    dataDir: cfg.DATA_DIR,
    versao: VERSAO,
    canal: cfg.CANAL,
    modo: cfg.BROTO_INSTALACAO ?? 'nenhum',
    busca: d.buscaAtualizacao ?? fetch,
    ...(d.existeArquivo ? { existe: d.existeArquivo } : {}),
    ...(d.horaAgora ? { hora: d.horaAgora } : {}),
    log: (t) => log.info(t),
  })
  if (cfg.BROTO_INSTALACAO) {
    atualizador.limpaPedidoVelho()
    const tique = () =>
      void atualizador.tique().catch((e) => log.warn('atualização', { erro: (e as Error).message }))
    relogios.depois(tique, 2 * 60_000)
    relogios.aCada(tique, 15 * 60_000)
  }

  // ---- tudo dentro de um workspace

  const w = new Hono<{ Variables: Vars }>()

  w.use('*', async (c, next) => {
    const p = pessoaDoPedido(c, db)
    if (!p) throw new ErroPedido(401, 'Entre na sua conta.')
    const wsId = c.req.param('ws') ?? ''
    const cargo = db.cargo(wsId, p.id)
    const ws = db.workspace(wsId)
    if (!cargo || !ws) throw new ErroPedido(404, 'Workspace não encontrado.')
    c.set('pessoa', p)
    c.set('workspace', ws)
    c.set('cargo', cargo)
    if (!chaves.has(`${ws.id}:carregado`)) {
      await carregaChaves(ws.id)
      chaves.set(`${ws.id}:carregado`, '1')
    }
    await next()
  })

  const permissoesDoPedido = criaPermissoes({ db, avisa })
  const { contextoDe, leitorDe, conversaDaExecucao, visaoDe } = permissoesDoPedido

  /** Preço de uma execução pelo cérebro atual do agente. */
  const precoDe = (ws: Workspace) => {
    const cache = new Map<Id, Agente | null>()
    return (agenteId: Id, entrada: number, saida: number) => {
      if (!cache.has(agenteId)) cache.set(agenteId, db.agente(agenteId))
      const a = cache.get(agenteId)
      return a ? (custo(a.provedor, a.modelo, entrada, saida, ws.ajustes.precos) ?? 0) : 0
    }
  }
  const donoDe = (agenteId: Id) => db.agente(agenteId)?.responsavelId ?? null

  /** Gasto do mês da pessoa e o limite que vale para ela. */
  const usoDaPessoa = (ws: Workspace, pessoaId: Id) => {
    const m = db.membro(ws.id, pessoaId)
    const execs = db
      .execucoesDesde(ws.id, inicioDoMes())
      .filter((e) => (e.pessoaId ?? donoDe(e.agenteId)) === pessoaId)
    const gasto = execs.reduce((s, e) => s + precoDe(ws)(e.agenteId, e.tokensEntrada, e.tokensSaida), 0)
    const limite = m ? limiteDe(m, ws.ajustes.limites) : { valor: null, origem: 'padrao' as const }
    return {
      gasto,
      pedidos: execs.length,
      limite: limite.valor,
      origem: limite.origem,
      noLimite: ws.ajustes.limites.noLimite,
    }
  }

  /** Setor, responsável e a quem responde: confere que existem e que não fecham um ciclo. */
  const validaOrganizacao = (ws: Workspace, antes: Agente, m: Partial<Agente>) => {
    if (m.setorId) doWs(db.setor(m.setorId), ws)
    if (m.responsavelId && !db.membro(ws.id, m.responsavelId))
      throw new ErroPedido(400, 'Essa pessoa não está no time.')
    if (m.respondeA) {
      doWs(db.agente(m.respondeA), ws)
      if (criaCiclo(antes.id, m.respondeA, db.agentes(ws.id)))
        throw new ErroPedido(409, 'Assim um agente acabaria respondendo a si mesmo.')
    }
  }
  // prévia de um link nas mensagens: o servidor lê o <head> da página, sem rede interna (ADR 0063)
  const previas =
    d.previas ??
    new PreviasDeLink({
      proibidos: ['localhost', '127.0.0.1', '::1', '0.0.0.0'].map((h) => `${h}:${cfg.PORT}`),
    })

  // ---- voz: ditado no campo e mensagens de voz viram texto

  const vozLocal = d.vozLocal ?? new VozLocal({ dataDir: cfg.DATA_DIR, log })
  const motorDoWs = (ws: Workspace): MotorEscolhido | null =>
    escolheMotorDeVoz({
      motor: ws.ajustes.voz,
      chave: (n) => chaves.get(`${ws.id}:${n}`) || ambiente[n] || undefined,
      contas: db.contasIa(ws.id),
      chaveDaConta: (id) => chaves.get(`${ws.id}:conta-ia:${id}`) || '',
    })
  /** O que foi dito, ou null sem motor, com o modelo local ainda por baixar ou sem nada entendido. */
  const transcreveNoWs = async (
    ws: Workspace,
    audio: Uint8Array,
    mime: string,
    contexto?: string,
  ): Promise<string | null> => {
    const m = motorDoWs(ws)
    if (!m) return null
    if (m.tipo === 'local') {
      // o modelo local só lê WAV PCM; o ditado da tela já manda assim
      const pcm = lePcm(audio)
      if (!pcm || !vozLocal.pronto(m.modelo)) return null
      return vozLocal.transcreve(m.modelo, pcm)
    }
    const nomes = [
      ...db.dicionarioDaVoz(ws.id),
      ...db.agentes(ws.id).map((a) => a.nome),
      ...db.canais(ws.id).map((x) => x.nome),
    ]
    return transcreve(m, audio, mime, {
      nomes,
      ...(contexto ? { contexto } : {}),
      ...(d.buscaVoz ? { busca: d.buscaVoz } : {}),
    })
  }
  const situacaoVoz = (ws: Workspace): SituacaoVoz => {
    const m = motorDoWs(ws)
    const transcreve = m ? m.tipo === 'api' || vozLocal.pronto(m.modelo) : false
    return {
      transcreve,
      motor: ws.ajustes.voz ?? null,
      usando: m && transcreve ? m.descricao : null,
      local: transcreve && m?.tipo === 'local',
      localDisponivel: vozLocal.disponivel,
      locais: vozLocal.modelos.map((id) => ({ id, situacao: vozLocal.situacao(id) })),
      fala: vozLocal.situacao(vozLocal.modeloFala),
      chaveGuardada: Boolean(chaves.get(`${ws.id}:VOZ_API_KEY`)),
    }
  }

  const nuvens = d.nuvens ?? criaNuvens()

  relogios.aCada(() => db.expiraGravacoes(), 60_000)
  /** Liga a conexão: OAuth devolve o endereço de entrada; o resto testa e lista as ferramentas. */
  const liga = async (conexao: Conexao) => {
    if (conexao.autenticacao === 'oauth') {
      try {
        const url = await apps.comecaEntrada(conexao)
        return { conexao: db.conexao(conexao.id) ?? conexao, entrar: url }
      } catch (erro) {
        const nova = db.atualizaConexao(conexao.id, {
          estado: 'erro',
          erro: (erro as Error).message.slice(0, 300),
        })
        if (nova) avisa(nova.workspaceId, { tipo: 'conexao', conexao: nova })
        return { conexao: nova ?? conexao, entrar: null }
      }
    }
    return { conexao: await apps.testa(conexao), entrar: null }
  }

  // ---- rotinas do GitHub: o webhook e o leitor de eventos entregam aqui

  /** Um fato do GitHub dispara as rotinas que o escutam. A chave segura a repetição entre as vias. */
  const agenteLeGithub = (r: Rotina) => {
    const a = db.agente(r.agenteId)
    return !!a && !a.arquivado && apps.agenteLeGithub(a)
  }
  const limiteGithub = new LimiteHora()
  const entregaGithub = (ws: Id, e: EventoGithub) => {
    for (const r of db.rotinas(ws)) {
      if (!r.ativa || r.gatilho !== 'github' || !agenteLeGithub(r)) continue
      const f = leQuandoGithub(r.quando)
      if (!f || !casaComRotina(f, e)) continue
      if (!limiteGithub.tenta(r.id, Date.now())) continue
      motor.disparaRotina(r, e.resumo, e.chave, true, `${r.nome} · ${e.chave}`)
    }
  }
  const vigiaGithub = new VigiaGithub({
    busca: d.buscaGithub ?? fetch,
    repos: () => {
      const m = new Map<string, Set<string>>()
      for (const r of db.rotinasGithubAtivas()) {
        const f = leQuandoGithub(r.quando)
        if (!f?.repo || !agenteLeGithub(r)) continue
        m.set(r.workspaceId, (m.get(r.workspaceId) ?? new Set()).add(f.repo))
      }
      return m
    },
    token: (ws) => apps.tokenGithubDoTime(ws),
    entrega: entregaGithub,
  })
  relogios.aCada(() => {
    if (!travaDeDisco.travado) void vigiaGithub.passo()
  }, 15_000)
  /** O motivo, em uma frase curta, de a rotina do GitHub não disparar ou de pedir cuidado. */
  const avisoRotinaGithub = (r: Rotina, repo: string): string => {
    if (!agenteLeGithub(r)) return 'o agente não tem acesso ao GitHub'
    const est = repo ? vigiaGithub.estado(r.workspaceId, repo) : null
    if (est?.erro) return est.erro
    if (limiteGithub.cortou(r.id, Date.now()))
      return `passou de ${MAX_DISPAROS_HORA} disparos por hora e deixou fatos de fora`
    if (est?.publico) return 'repositório público: qualquer pessoa pode escrever o que o agente lê'
    return ''
  }

  const githubApp = rotasGithubApp({
    app,
    w,
    db,
    cifra,
    publico: cfg.PUBLIC_URL,
    buscaGithub: d.buscaGithub ?? fetch,
    ipDe,
    erro: ErroPedido,
    aoInstalar: (ws, quem) => ligaFerramentasGithub(ws, quem),
    aoEvento: (ws, tipo, payload) => {
      const e = leEventoGithub(tipo, payload)
      if (e) entregaGithub(ws, e)
    },
  })
  tokenGithub = githubApp.token

  /**
   * App do GitHub instalado: os agentes ganham as ferramentas do GitHub (MCP) com o token de
   * instalação, renovado sozinho (ADR 0054). Uma só conexão dessas por workspace, para todos os
   * agentes, como uma conexão nova: escrita pede ok.
   */
  const ligaFerramentasGithub = (ws: Id, quem: Id) => {
    if (db.conexoes(ws).some((x) => x.autenticacao === 'github-app')) return
    const modelo = CATALOGO_APPS.find((x) => x.id === 'github')
    if (!modelo) return
    const conexao = db.criaConexao({
      workspaceId: ws,
      app: 'github',
      nome: 'GitHub (app do broto)',
      slug: db.slugLivre(ws, 'github'),
      transporte: 'http',
      url: modelo.url ?? '',
      args: [],
      autenticacao: 'github-app',
    })
    for (const a of db.agentes(ws)) {
      const novo = db.atualizaAgente(a.id, { acessos: { ...a.acessos, [chaveApp(conexao.id)]: 'escrever' } })
      if (novo) avisa(ws, { tipo: 'agente', agente: novo })
    }
    db.registra({
      workspaceId: ws,
      tipo: 'conexao.criada',
      atorTipo: 'pessoa',
      atorId: quem,
      resumo: 'Ligou as ferramentas do GitHub pelo app do broto',
      dados: { conexaoId: conexao.id, app: 'github', autenticacao: 'github-app' },
    })
    avisa(ws, { tipo: 'conexao', conexao })
    void liga(conexao).catch(() => {})
  }

  const fundo = registraRotas({
    app,
    w,
    cfg,
    db,
    cifra,
    log,
    erros,
    avisa,
    motor,
    eu,
    buscaAuditoria: d.fetch ?? fetch,
    enviador,
    chaves,
    carregaChaves,
    ambiente,
    voz: { local: vozLocal, situacao: situacaoVoz, motorDoWs, transcreve: transcreveNoWs },
    telegram,
    ganchosGestao,
    precoDe,
    donoDe,
    validaOrganizacao,
    buscaGithub: d.buscaGithub,
    tokenGithub: (ws) => apps.tokenGithubDoTime(ws),
    maquinas,
    nuvens,
    apps,
    liga,
    githubApp,
    relogios,
    loginsClaude,
    buscaLocal: d.buscaLocal,
    txt: d.txt,
    central,
    avisoRotinaGithub,
    disco: d.disco,
    travaDeDisco,
    agendaGoogle: d.agendaGoogle,
    seguro,
    ipDe,
    previas,
    usoDaPessoa,
    porTokenIp,
    doApp,
    dirMaquina: DIR_MAQUINA,
    atualizador,
    porIp,
    porConta,
    porVerPareamento,
    totp,
    pedidosDeSenha,
    metricas,
    ...permissoesDoPedido,
  })

  app.route('/api/w/:ws', w)

  // o conector MCP é sem OAuth (a chave vai no endereço): quem procura OAuth recebe 404, não a página
  app.all('/.well-known/*', (c) => c.json({ erro: 'Não encontrado.' }, 404))

  app.all('/api/*', (c) => c.json({ erro: 'Não encontrado.' }, 404))

  if (cfg.WEB_DIR) {
    app.use('/*', serveStatic({ root: cfg.WEB_DIR }))
    // a SPA cuida das rotas: tudo o que não é arquivo vai para o index
    // (com a raiz e o caminho reescrito: um caminho absoluto em `path` vira relativo e dá 404)
    app.get('*', serveStatic({ root: cfg.WEB_DIR, rewriteRequestPath: () => '/index.html' }))
  }

  /** Quem decide os pedidos do agente; com `maquinas`, quem gerencia as máquinas também vale. */
  function quemDecideAgente(wsId: Id, pessoaId: Id, agenteId: Id, maquinasVale: boolean) {
    const ws = db.workspace(wsId)
    const a = db.agente(agenteId)
    if (!ws || !a || a.workspaceId !== wsId || !db.cargo(wsId, pessoaId)) return false
    const perms = permissoesDe(contextoDe(ws, pessoaId))
    return (
      (maquinasVale && perms.has('maquinas.gerenciar')) || podeAprovar(pessoaId, a, db.setores(wsId), perms)
    )
  }

  // ---- a máquina do time (ADR 0059): quem não escolheu uma usa esta. Numa VPS, "Este servidor"
  // liga sozinho na primeira vez que um agente trabalha; "nenhuma" nos ajustes desliga isso

  const criandoMaquina = new Map<Id, Promise<Id | null>>()
  const criaMaquinaDoServidor = async (wsId: Id): Promise<Id | null> => {
    let m = db.maquinas(wsId).find((x) => x.tipo === 'servidor')
    if (!m) {
      const token = novoToken()
      const nova = db.criaMaquina(
        { workspaceId: wsId, nome: 'Este servidor', tipo: 'servidor' },
        hashToken(token),
      )
      try {
        db.guardaSegredo(wsId, `maquina:${nova.id}`, await cifra.cifra(token))
        maquinas.ligaNoServidor(nova, token)
      } catch (e) {
        db.apagaMaquina(nova.id)
        log.warn('máquina do time', { erro: descreveErro(e) })
        return null
      }
      db.registra({
        workspaceId: wsId,
        tipo: 'maquina.criada',
        atorTipo: 'sistema',
        atorId: null,
        resumo: 'Ligou a máquina Este servidor para os agentes',
        dados: { maquinaId: nova.id, tipo: 'servidor' },
      })
      avisa(wsId, { tipo: 'maquina', maquina: nova })
      m = nova
    }
    db.atualizaWorkspace(wsId, { ajustes: { maquinaPadraoId: m.id } })
    avisa(wsId, { tipo: 'workspace' })
    // a primeira ligação leva uns segundos: espera para a primeira ação não dar "desligada"
    for (let i = 0; i < 40 && !maquinas.ligada(m.id); i++) await Bun.sleep(250)
    return m.id
  }
  const maquinaDoTime = async (ws: Workspace): Promise<Id | null> => {
    const escolhida = db.workspace(ws.id)?.ajustes.maquinaPadraoId
    if (escolhida !== undefined) return escolhida
    if (cfg.BROTO_INSTALACAO !== 'vps' || !cfg.MAQUINA_BIN) return null
    let p = criandoMaquina.get(ws.id)
    if (!p) {
      p = criaMaquinaDoServidor(ws.id).finally(() => criandoMaquina.delete(ws.id))
      criandoMaquina.set(ws.id, p)
    }
    return p
  }

  /** Na subida: conta de IA com endereço que a regra nova recusa para e avisa (#1019). */
  const confereContasIaAntigas = () => {
    for (const w of db.todosWorkspaces()) fundo.confereEnderecosContasIa(w.id)
  }

  /** As máquinas "neste servidor" voltam junto com ele. */
  const religaMaquinas = async () => {
    for (const w of db.todosWorkspaces())
      for (const m of db.maquinas(w.id)) {
        if (m.tipo !== 'servidor') continue
        const t = db.segredo(w.id, `maquina:${m.id}`)
        if (t) maquinas.ligaNoServidor(m, await cifra.decifra(t))
      }
  }

  return {
    app,
    encerra: () => encerraTudo(relogios, [motor, telegram, maquinas, apps]),
    motor,
    travaDeDisco,
    central,
    apps,
    maquinas,
    religaMaquinas,
    confereContasIaAntigas,
    githubApp,
    vigiaGithub,
    enviaAgendadas: fundo.enviaAgendadas,
    avisaReunioesComecando: fundo.avisaReunioesComecando,
    entregaGithub,
    avisa,
    reverificaDominiosSso: fundo.reverificaDominiosSso,
    telegram,
  }
}
