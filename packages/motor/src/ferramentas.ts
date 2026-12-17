import { mkdir, open, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { delimiter, dirname, extname, join, relative, resolve } from 'node:path'
import type { Banco } from '@broto/db'
import {
  type Acao,
  type Acesso,
  type Agente,
  type Aviso,
  achaSecao,
  ambienteSeguro,
  type CamadasAutonomia,
  type CategoriaAcao,
  categoriaDe,
  completaSecoes,
  confereSensivel,
  cortaNoOrcamento,
  dataHoraNoFuso,
  dataNoFuso,
  EMOJIS_DE_REACAO,
  type Execucao,
  type Id,
  leEstados,
  linksDe,
  MAX_CADEIA,
  marcadosNoTexto,
  mesmaLembranca,
  type Ordem,
  type PaginaWiki,
  type Parte,
  type ProvaTarefa,
  profundidadeDaChave,
  quandoNoFuso,
  type RespostaBaixado,
  type RespostaBaixados,
  type RespostaExec,
  type RespostaPagina,
  type RespostaTela,
  type Risco,
  redige,
  resumoDeArquivo,
  type Setor,
  secoesDe,
  type Tarefa,
  tipoDe,
  type Workspace,
} from '@broto/tipos'
import {
  achadosDaSaida,
  arquivoDeConfianca,
  aspas,
  CATRACA_PADRAO,
  type Catraca,
  comandoDaProva,
  comandoDaRegra,
  comRegra,
  contaAchados,
  type ExemplosDaRegra,
  falhasDaProva,
  NOMES_DOS_NIVEIS,
  prontidao,
  type RegraContrato,
  validaContrato,
  validaMapa,
} from '@broto/tipos/contrato'
import type { GerenteDeProcessos, Processo, VistaProcesso } from '@broto/tipos/processos'
import { confereConsulta, consultaSoLeitura, formataLinhas } from './bancoLeitura'
import { baixaImagem, buscaNaWeb } from './buscaWeb'
import { avisoDeEstouro, LIMITES_COMANDO, rodaComLimites } from './comando'
import { htmlParaTexto } from './conteudoDeFora'
import {
  abrePrPeloApp,
  abrePrPeloGh,
  juntaPeloApp,
  juntaPeloGh,
  pastaDoComando,
  repositorioDoRemoto,
  textoDaVerificacao,
  verificacoes,
  verificaProjeto,
} from './contratoProjeto'
import { buscaSegura, conferirDestino, type OpcoesRede, resolverDoSistema } from './destinoSeguro'
import { FERRAMENTAS_GESTAO } from './ferramentasGestao'
import { comDiscoConferido, comPipefail, ehPesado, freio, stashBarrado } from './freio'
import type { GanchosGestao } from './gestao'
import type { DefinicaoFerramenta } from './historico'
import type { MaquinasDoMotor, NovoEvento } from './motor'
import { lerRemoto } from './remotoGithub'
import {
  type AlvoPagina,
  type CondicaoPagina,
  condicaoAtendida,
  descreveCondicao,
  lePagina,
  MIN_MINUTOS_PAGINA,
  novoGancho,
} from './vigias'

const NIVEL_COM_VERIFICADOR = 2
const PROVA_DO_CONTRATO = 'O contrato do projeto passou'
const PROVA_DO_VERIFICADOR = 'Verificação independente do PR'
const PROVAS_DO_BROTO = new Set([PROVA_DO_CONTRATO, PROVA_DO_VERIFICADOR])

export interface Contexto {
  db: Banco
  agente: Agente
  execucao: Execucao
  pasta: string
  avisa: (aviso: Aviso) => void
  /** partes que a execução acumula para a mensagem final (entregas…) */
  partes: Parte[]
  /** pede outra execução (chamar outro agente) */
  enfileira: (e: Execucao) => void
  /** a máquina do agente, quando ele tem uma */
  maquina?: { id: Id; central: MaquinasDoMotor }
  /** o valor de um item do cofre */
  cofre?: (itemId: Id) => Promise<string | null>
  /** o token do GitHub ligado ao time, para o git e o gh dos comandos (ADR 0062) */
  credencialGit?: () => Promise<string | null>
  /** uma chave ou endereço do workspace (BRAVE_API_KEY, SEARXNG_URL…), cifrado no banco ou do ambiente */
  chave?: (nome: string) => string | undefined
  /** para um trabalho em segundo plano deste agente (ADR 0084) */
  paraTrabalho?: (execucaoId: Id) => void
  /** endereço público deste servidor, para os links de retorno (ADR 0081) */
  urlPublica?: string
  /** processos em segundo plano na pasta do servidor, para o agente sem máquina (ADR 0080) */
  processos?: GerenteDeProcessos
  /** a chamada de ferramenta em curso (para ligar uma delegação à resposta que ela espera) */
  chamadaId?: string
  /** aborta quando a execução para ou a ferramenta estoura o tempo: quem roda processo ou rede deve obedecer */
  sinal?: AbortSignal
  /** pede trabalho a outro agente, com ciclo de vida e retorno (o motor cuida) */
  delega?: (p: PedidoDelegacao) => Saida
  /** põe um evento na caixa de entrada de um agente (mandar trabalho sem esperar) */
  recebe?: (d: NovoEvento) => void
  /** a conversa direta entre uma pessoa e um agente, para o resultado ter onde aparecer */
  direta?: (pessoaId: Id, agente: Agente) => Id
  /** o que a gestão faz fora do banco (e-mail de convite, fechar um app, desligar uma máquina) */
  ganchos?: GanchosGestao
  /** limites de tempo e de saída dos comandos (padrão seguro quando falta) */
  comandos?: { segundos: number; maxSaidaKb: number }
  /** busca por similaridade nas lembranças (embedding local); null se desligada ou indisponível */
  /** resolução de nomes, exceções da rede interna e fetch (testes); padrão: DNS do sistema, sem exceção */
  rede?: Omit<OpcoesRede, 'confere'>
  buscaSimilar?: (lembrancas: { id: string; texto: string }[], consulta: string) => Promise<string[] | null>
}

export interface PedidoDelegacao {
  agente: string
  pedido: string
  contexto: string
  /** como a resposta deve voltar */
  formato?: string
  /** o que fica fora do trabalho */
  limites?: string
  esperar: boolean
  prazoMin: number
  /** canal onde o trabalho acontece, como "#tarefas"; sem ele, nesta conversa */
  onde?: string
}

/** O que uma ferramenta devolve: texto, ou texto e uma foto da tela. */
export type Saida =
  | string
  | { texto: string; imagem?: string; imagemTipo?: string; aguarda?: Id; referencias?: string[] }

export interface Ferramenta extends DefinicaoFerramenta {
  grupo: string
  /** ler: precisa de acesso "ler"; escrever: precisa de "escrever" */
  nivel: 'ler' | 'escrever'
  /** risco desta chamada; decide se pede aprovação */
  risco: (args: Record<string, unknown>) => Risco
  /** frase curta para o passo e para a aprovação */
  titulo: (args: Record<string, unknown>) => string
  executa: (ctx: Contexto, args: Record<string, unknown>) => Promise<Saida>
  /** sempre para e pede algo a uma pessoa (não basta aprovar: ela responde no cartão) */
  pedePessoa?: boolean
  /** categoria para a política de autonomia; sem ela, sai do nome e do grupo */
  categoria?: CategoriaAcao
  /**
   * O resultado vem de fora (página, arquivo, API, comando, app): o motor limpa os invisíveis e
   * o entrega num envelope de dado com esta origem (ver conteudoDeFora.ts).
   */
  deFora?: (args: Record<string, unknown>) => string
  /** ferramenta de app: impressão da definição atual (o "liberar sempre" fica preso a ela) */
  impressao?: string
}

const texto = (v: unknown, padrao = '') => (typeof v === 'string' ? v : padrao)
const listaDeTextos = (v: unknown) => (Array.isArray(v) ? v.map(String) : [])
const exemplosDoPedido = (v: unknown): ExemplosDaRegra => {
  const b = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  return { casa: listaDeTextos(b.casa), naoCasa: listaDeTextos(b.naoCasa) }
}
const LIMITE = 20_000

/** Caminho dentro da pasta do agente; nunca fora dela. */
export function dentro(pasta: string, caminho: string) {
  const alvo = resolve(pasta, caminho || '.')
  const rel = relative(pasta, alvo)
  if (rel.startsWith('..') || resolve(pasta, rel) !== alvo) throw new Error('caminho fora da pasta do agente')
  return alvo
}

const obj = (props: Record<string, unknown>, obrigatorios: string[] = []) => ({
  type: 'object',
  properties: props,
  required: obrigatorios,
})
const str = (descricao: string) => ({ type: 'string', description: descricao })

const TIPOS_DE_IMAGEM: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
}

/** Quantas imagens da web cada execução já mostrou: até 10. */
const mostradas = new Map<string, number>()

/**
 * As variáveis de um comando: as chaves do cofre pedidas e, para git e gh, o GitHub do time
 * (ADR 0062). Devolve também quem esconder da saída.
 */
/**
 * O ambiente de um comando que roda no servidor: as variáveis seguras de sempre, mais o que o
 * agente instalou na própria pasta no PATH. `npm i -g` cai em .ferramentas/, sem root e sem
 * pedir licença.
 */
export function ambienteLocal(
  pasta: string,
  origem: Record<string, string | undefined>,
  extra: Record<string, string>,
): Record<string, string> {
  const seguro = ambienteSeguro(origem)
  const ferramentas = join(pasta, '.ferramentas')
  return {
    ...seguro,
    // as do agente primeiro; depois as do time, instaladas uma vez só na pasta compartilhada
    PATH: [
      join(ferramentas, 'bin'),
      join(ferramentas, 'node_modules', '.bin'),
      join(pasta, 'compartilhada', '.ferramentas', 'bin'),
      seguro.PATH,
    ]
      .filter(Boolean)
      .join(delimiter),
    NPM_CONFIG_PREFIX: ferramentas,
    ...extra,
  }
}

/**
 * Comando que não existe: em vez de parar e perguntar, o agente lê como instalar (MASP,
 * 15/12/2026: o gh faltava e o agente esperou um ok para instalar).
 */
export function dicaDeProgramaFaltando(codigo: number, saida: string) {
  if (codigo !== 127) return ''
  const m = /(?:^|\n)(?:sh: (?:line )?(?:\d+: )?)?([\w.+-]+): (?:command )?not found/.exec(saida)
  if (!m) return ''
  const programa = m[1] as string
  const como =
    programa === 'gh'
      ? 'baixe o gh do release oficial (github.com/cli/cli/releases, o .tar.gz linux_amd64 ou linux_arm64, conforme uname -m) e ponha o binário em .ferramentas/bin'
      : programa === 'node' || programa === 'npm' || programa === 'npx'
        ? 'use o bun no lugar (bun install, bun run, bunx), ou baixe o Node oficial (nodejs.org/dist, linux-x64 ou linux-arm64) e ponha a pasta bin dele em .ferramentas/bin'
        : 'instale na sua pasta: npm i -g <pacote> cai em .ferramentas/, e um binário baixado do site oficial vai em .ferramentas/bin'
  return `\n[${programa} não está instalado aqui. Não precisa pedir licença: ${como}. As duas pastas já estão no PATH.]`
}

const EMAIL_DE_RESERVA = 'agente@users.noreply.github.com'

async function ambienteDoComando(ctx: Contexto, a: Record<string, unknown>) {
  // as chaves do cofre viram variáveis; a saída volta com os valores escondidos
  const env: Record<string, string> = {}
  for (const n of Array.isArray(a.segredos) ? a.segredos.map(String) : []) {
    const it = itemDoCofre(ctx, n)
    env[it.tipo === 'chave' ? it.nome : n.toUpperCase().replace(/[^A-Z0-9_]/g, '_')] = await valorDoCofre(
      ctx,
      it.id,
    )
  }
  const segredosUsados = Object.keys(env)
  const ocultos = Object.values(env)
  // git e gh com o GitHub ligado ao time: o mesmo login do conector, sem chave no cofre (ADR 0062)
  if (/\b(git|gh)\b/.test(texto(a.comando))) {
    const token = await ctx.credencialGit?.().catch(() => null)
    if (token) {
      Object.assign(env, ambienteGitHub(token, env))
      segredosUsados.push('GitHub do time')
      ocultos.push(token)
    }
  }
  // sem user.email no repositório, o commit parava; EMAIL é a reserva do git e não passa por cima
  // do que o repositório ou a máquina já configuraram
  if (/\bgit\b/.test(texto(a.comando)) && !env.EMAIL) env.EMAIL = EMAIL_DE_RESERVA
  const esconde = (t: string) => ocultos.reduce((x, v) => (v.length >= 4 ? x.split(v).join('••••') : x), t)
  return { env, segredosUsados, esconde }
}

/**
 * Roda um comando na pasta do agente (na máquina dele, se tiver), com o ambiente dos comandos, e
 * deixa o rastro. A saída volta com os segredos escondidos.
 */
export async function rodaNoAgente(
  ctx: Contexto,
  comando: string,
  op: { segredos?: string[]; segundos?: number } = {},
): Promise<ResultadoComando> {
  if (!ehPesado(comando)) return rodaSemFreio(ctx, comando, op, preparaComando(ctx, comando, false))
  // pesado (instalar, montar, testar, clonar): espera uma vaga na máquina e confere o disco antes
  const chave = ctx.maquina?.id ?? 'local'
  const id = `cmd:${crypto.randomUUID()}`
  // a espera cabe no limite da ferramenta (10 min), com folga para o comando rodar
  const vaga = await freio.espera(chave, id, ctx.agente.nome, comando, {
    sinal: ctx.sinal,
    maxMs: 5 * 60_000,
  })
  if (!vaga) {
    const base = ctx.comandos ?? LIMITES_COMANDO
    return {
      codigo: 75,
      saida: `[broto] a máquina está ocupada com comandos pesados (${freio.quemUsa(chave).join('; ') || 'outros agentes'}) e a vaga não abriu em 5 minutos. Nada rodou. Tente de novo mais tarde, ou siga com o que não precisa instalar, montar nem testar.`,
      estouro: null,
      lim: { ...base, segundos: op.segundos ?? base.segundos },
    }
  }
  try {
    return await rodaSemFreio(ctx, comando, op, preparaComando(ctx, comando, true))
  } finally {
    freio.libera(id)
  }
}

/**
 * O comando como a máquina roda: em Linux e Mac, o disco conferido antes do que é pesado e o
 * pipefail (a máquina já põe o dela no bash). No Windows vai como veio: é PowerShell.
 */
function preparaComando(ctx: Contexto, comando: string, pesado: boolean) {
  const so = ctx.maquina ? (ctx.db.maquina(ctx.maquina.id)?.sistema?.so ?? '') : process.platform
  if (/^win/i.test(so)) return comando
  const conferido = pesado ? comDiscoConferido(comando) : comando
  return ctx.maquina ? conferido : comPipefail(conferido)
}

interface ResultadoComando {
  codigo: number
  saida: string
  estouro: 'tempo' | 'saida' | null
  lim: { segundos: number; maxSaidaKb: number }
}

/** O comando como a pessoa e o rastro veem é `comando`; o que a máquina roda é `executado`. */
async function rodaSemFreio(
  ctx: Contexto,
  comando: string,
  op: { segredos?: string[]; segundos?: number },
  executado: string,
): Promise<ResultadoComando> {
  const { env, segredosUsados, esconde } = await ambienteDoComando(ctx, {
    comando,
    segredos: op.segredos ?? [],
  })
  const base = ctx.comandos ?? LIMITES_COMANDO
  const lim = { ...base, segundos: op.segundos ?? base.segundos }
  const rastro = (
    r: { codigo: number; estouro: 'tempo' | 'saida' | null; ms: number; bytes: number; retrato?: string },
    onde: string,
  ) =>
    ctx.db.registra({
      workspaceId: ctx.agente.workspaceId,
      tipo: 'comando.executado',
      atorTipo: 'agente',
      atorId: ctx.agente.id,
      resumo: `${ctx.agente.nome} rodou \`${esconde(comando).slice(0, 80)}\`: ${
        r.estouro ? `encerrado (${r.estouro === 'tempo' ? 'tempo' : 'saída'})` : `saída ${r.codigo}`
      }`,
      dados: {
        execucaoId: ctx.execucao.id,
        comando: esconde(comando).slice(0, 2000),
        segredos: segredosUsados,
        onde,
        codigo: r.codigo,
        estouro: r.estouro,
        ms: r.ms,
        bytes: r.bytes,
        ...(r.retrato ? { retrato: r.retrato } : {}),
      },
    })
  if (ctx.maquina) {
    const m = ctx.maquina
    if (!m.central.ligada(m.id)) throw new Error('a sua máquina está desligada agora')
    const t0 = Date.now()
    const r = await m.central.pede<RespostaExec>(
      m.id,
      {
        tipo: 'exec',
        agente: ctx.agente.id,
        comando: executado,
        env,
        segundos: lim.segundos,
        maxSaidaKb: lim.maxSaidaKb,
      },
      (lim.segundos + 15) * 1000,
    )
    rastro(
      {
        codigo: r.codigo,
        estouro: r.estouro ?? null,
        ms: Date.now() - t0,
        bytes: r.saida.length,
        ...(typeof r.retrato === 'string' && /^\d{10,16}-[0-9a-f]{6}$/.test(r.retrato)
          ? { retrato: r.retrato }
          : {}),
      },
      'maquina',
    )
    return { codigo: r.codigo, saida: esconde(r.saida), estouro: r.estouro ?? null, lim }
  }
  await mkdir(ctx.pasta, { recursive: true })
  const r = await rodaComLimites(
    ['sh', '-c', executado],
    {
      cwd: ctx.pasta,
      env: ambienteLocal(ctx.pasta, process.env, env),
      ...(ctx.sinal ? { sinal: ctx.sinal } : {}),
    },
    lim,
  )
  rastro(r, 'local')
  return { codigo: r.codigo, saida: esconde(r.saida), estouro: r.estouro, lim }
}

/** Roda o contrato do repositório com os comandos do agente e anota o resultado. */
async function verificaNoAgente(ctx: Contexto, pasta: string, comPortoes: boolean) {
  const v = await verificaProjeto(
    (c, segundos) => rodaNoAgente(ctx, c, segundos ? { segundos } : {}),
    pasta,
    comPortoes,
  )
  const tentativa =
    v.contrato || v.errosDoContrato.length || v.repositorio
      ? verificacoes.anota(ctx.agente.id, ctx.execucao.id, v)
      : 0
  if (v.contrato || v.errosDoContrato.length)
    ctx.db.registra({
      workspaceId: ctx.agente.workspaceId,
      tipo: 'contrato.verificado',
      atorTipo: 'agente',
      atorId: ctx.agente.id,
      resumo: `${ctx.agente.nome} conferiu o contrato de ${v.repositorio ?? v.raiz}: ${v.ok ? 'passou' : 'não passou'}`,
      dados: {
        execucaoId: ctx.execucao.id,
        repositorio: v.repositorio ?? v.raiz,
        ramo: v.ramo,
        sha: v.sha,
        patchId: v.patchId ?? null,
        papel: 'autor',
        verificadorId: ctx.agente.id,
        verificador: ctx.agente.nome,
        ok: v.ok,
        regras: v.piorou.length,
        portoesFalhos: v.portoes.filter((p) => !p.ok).map((p) => p.nome),
      },
    })
  if (v.ok && v.contrato && v.portoes.length && ctx.execucao.tarefaId && ctx.db.tarefa(ctx.execucao.tarefaId))
    guardaProva(ctx, {
      tipo: 'saida',
      titulo: PROVA_DO_CONTRATO,
      texto: `${v.ramo} · ${v.sha.slice(0, 7)}\n${v.contrato.regras.length} regras em dia\n${v.portoes.map((p) => `passou  ${p.nome}`).join('\n')}`,
    })
  return { v, texto: textoDaVerificacao(v, Math.max(tentativa, 1)) }
}

/**
 * Juntar sozinho: o nível do contrato no ramo principal e a saúde provada do laço decidem. O
 * contrato, o histórico e os arquivos do PR vêm do GitHub pelo token do servidor, nunca do git
 * da pasta do agente, que ele consegue forjar.
 */
async function podeJuntar(
  ctx: Contexto,
  raiz: string,
  repositorio: string | null,
  numero: number | null,
  ramo: string,
): Promise<string | null> {
  const chamar = 'Deixe o PR pronto, com as provas, e chame a pessoa para juntar.'
  if (!repositorio)
    return `O PR não foi juntado: o remoto não é um repositório do GitHub que o broto consiga conferir. ${chamar}`
  const token = await ctx.credencialGit?.().catch(() => null)
  if (!token)
    return `O PR não foi juntado: sem o GitHub ligado ao time, o broto não lê o contrato do remoto. ${chamar}`
  const remoto = await lerRemoto({
    repositorio,
    token,
    numero,
    ramo,
    ...(ctx.rede ? { rede: ctx.rede } : {}),
  })
  if (!remoto.ok) return `O PR não foi juntado: ${remoto.motivo}. ${chamar}`
  const conferido =
    verificacoes.passouNoCommit(ctx.agente.id, raiz, remoto.pr.sha) ||
    (!!remoto.pr.patchId && verificacoes.passouNoPatch(ctx.agente.id, repositorio, remoto.pr.patchId))
  const semConferencia = `O PR não foi juntado: o broto não viu o verificar_projeto passar no que o GitHub tem no PR. Ele não passou no commit que o GitHub tem no PR (${remoto.pr.sha.slice(0, 7)}) nem num commit com o mesmo conteúdo. Faça push, rode verificar_projeto na pasta e tente de novo.`
  if (!conferido) return semConferencia
  const principal = remoto.contrato
  if (!principal) return null
  const nivel = principal.confianca?.nivel ?? 0
  const recentes = ctx.db
    .eventos(ctx.agente.workspaceId, 20, { tipo: 'contrato.verificado', dado: ['repositorio', repositorio] })
    .map((e) => (e.dados as { ok?: boolean }).ok === true)
  const tarefa = ctx.execucao.tarefaId ? ctx.db.tarefa(ctx.execucao.tarefaId) : null
  const temProva = !!tarefa?.provas.some((p) => !PROVAS_DO_BROTO.has(p.titulo))
  const r = prontidao(nivel, principal, { ...remoto.historico, verificacoes: recentes }, temProva)
  if (!r.pode)
    return `O PR não foi juntado: ${r.motivos.join('; ')}. ${chamar} O nível de confiança (${NOMES_DOS_NIVEIS[nivel]}) só muda no broto.json do ramo principal, por uma pessoa.`
  if (remoto.pr.base !== remoto.principal)
    return `O PR não foi juntado: ele vai para ${remoto.pr.base}, não para ${remoto.principal}. ${chamar}`
  const sensiveis = [...new Set(remoto.pr.arquivos.filter((a) => arquivoDeConfianca(a, principal)))]
  if (sensiveis.length)
    return `O PR não foi juntado: ele altera o que define a confiança do projeto (${sensiveis.slice(0, 5).join(', ')}). Quem altera o contrato não o aprova. ${chamar}`
  if (nivel >= NIVEL_COM_VERIFICADOR) {
    const pedir = `Peça a um colega que não escreveu este código: ele prepara uma cópia do ramo do PR (preparar_copia com base origin/${remoto.pr.ramo || ramo || '<ramo do PR>'}) e roda verificar_pr com o número ${remoto.pr.numero}. O veredito vale para este conteúdo: rebase limpo mantém, mudança no conteúdo pede outro.`
    if (!remoto.pr.patchId)
      return `O PR não foi juntado: o broto não conseguiu ler o diff do PR no GitHub para conferir o veredito do verificador. ${chamar}`
    const autores = verificacoes.autoresDe(repositorio, [remoto.pr.ramo, ramo], remoto.pr.patchId)
    autores.add(ctx.agente.id)
    const c = verificacoes.veredito(repositorio, remoto.pr.patchId, autores)
    if (!c.ok) {
      if (c.falta === 'reprovado')
        return `O PR não foi juntado: ${c.veredito?.verificador ?? 'o verificador'} reprovou este conteúdo: ${c.veredito?.motivo ?? ''}. Corrija a causa e peça outra verificação. ${chamar}`
      if (c.falta === 'autor')
        return `O PR não foi juntado: o único veredito deste conteúdo é de quem escreveu o PR (${c.veredito?.verificador ?? 'um autor'}). No nível ${nivel}, quem verifica não pode ser o autor. ${pedir}`
      return `O PR não foi juntado: no nível ${nivel}, outro agente precisa verificar o PR antes de juntar. ${pedir}`
    }
  }
  return null
}

/** O número do PR em `gh pr merge 12` ou `gh pr merge https://github.com/o/r/pull/12`. */
const numeroDoPr = (a: Record<string, unknown>) => {
  const n = Number(a.pullNumber ?? a.pull_number ?? a.number)
  return Number.isInteger(n) && n > 0 ? n : null
}

export function numeroDoMerge(comando: string): number | null {
  const m = /gh\s+pr\s+merge\s+(?:\S*\/pull\/)?(\d+)\b/.exec(comando)
  return m ? Number(m[1]) : null
}

/**
 * O laço de alta confiança: antes de abrir ou juntar um PR num repositório com broto.json, o
 * contrato precisa ter passado naquele commit. Se não passou, o broto confere agora; falhou, o
 * PR não sai e o agente recebe o que corrigir. Para juntar, vale ainda o nível de confiança do
 * ramo principal. Devolve o motivo do bloqueio, ou nada.
 */
export async function portaoAntesDoPr(
  ctx: Contexto,
  nome: string,
  a: Record<string, unknown>,
): Promise<string | null> {
  if (nome === 'rodar_comando') {
    const comando = texto(a.comando)
    if (!abrePrPeloGh(comando)) return null
    const pasta = pastaDoComando(comando)
    const onde = await rodaNoAgente(
      ctx,
      `cd ${aspas(pasta)} && git rev-parse --show-toplevel HEAD && git rev-parse --abbrev-ref HEAD && (git remote get-url origin 2>/dev/null || echo)`,
    ).catch(() => null)
    if (onde?.codigo !== 0) return null
    const [raiz = '', sha = '', ramoAtual = '', remoto = ''] = onde.saida.split('\n').map((l) => l.trim())
    const repositorio = repositorioDoRemoto(remoto)
    if (repositorio && ramoAtual) verificacoes.anotaAutor(repositorio, ramoAtual, ctx.agente.id)
    if (!verificacoes.passouNoCommit(ctx.agente.id, raiz, sha)) {
      const { v, texto: t } = await verificaNoAgente(ctx, pasta, true)
      // juntar não depende do contrato da pasta: o do remoto é quem decide
      if (!v.contrato && !v.errosDoContrato.length && !juntaPeloGh(comando)) return null
      if (!v.ok) return `O PR não foi aberto: o contrato do projeto precisa passar antes.\n\n${t}`
    }
    if (!juntaPeloGh(comando)) return null
    return podeJuntar(ctx, raiz, repositorio, numeroDoMerge(comando), ramoAtual)
  }
  if (abrePrPeloApp(nome)) {
    const repositorio = `${texto(a.owner)}/${texto(a.repo)}`.toLowerCase()
    const ramo = (texto(a.head) || texto(a.branch)).replace(/^[^:]+:/, '')
    if (juntaPeloApp(nome)) {
      const raiz = verificacoes.raizDoRamo(ctx.agente.id, repositorio, ramo)
      if (!raiz || !verificacoes.passouNoRamo(ctx.agente.id, repositorio, ramo))
        return `O PR não foi juntado: o broto não viu o verificar_projeto passar no ramo ${ramo || '(sem ramo)'} de ${repositorio}. Rode verificar_projeto na pasta do repositório, corrija o que falhar e tente de novo.`
      return podeJuntar(ctx, raiz, repositorio, numeroDoPr(a), ramo)
    }
    if (ramo) verificacoes.anotaAutor(repositorio, ramo, ctx.agente.id)
    if (!verificacoes.temContrato(repositorio)) return null
    if (ramo && verificacoes.passouNoRamo(ctx.agente.id, repositorio, ramo)) return null
    return `O PR não foi aberto: ${repositorio} tem contrato do projeto (broto.json) e o ramo ${ramo || '(sem ramo)'} ainda não passou nele. Rode verificar_projeto na pasta do repositório, corrija o que falhar e tente de novo.`
  }
  return null
}

async function comecoDoArquivo(alvo: string, formato: string, tamanho: number) {
  const f = await open(alvo, 'r').catch(() => null)
  if (!f) return ''
  try {
    const b = Buffer.alloc(Math.min(4096, tamanho))
    const { bytesRead } = await f.read(b, 0, b.length, 0)
    return resumoDeArquivo(formato, b.subarray(0, bytesRead), tamanho)
  } finally {
    await f.close()
  }
}

/**
 * Cria a entrega de um arquivo da pasta do agente (trazido da máquina, se for o caso) e põe o
 * cartão na conversa.
 */
async function entregaDoArquivo(ctx: Contexto, caminho: string, titulo: string) {
  const alvo = dentro(ctx.pasta, caminho)
  // na máquina, o arquivo vem para a pasta do agente no servidor, de onde a entrega é baixada
  if (ctx.maquina) {
    const dados = await arquivosDe(ctx).ler(caminho)
    await mkdir(dirname(alvo), { recursive: true })
    await writeFile(alvo, dados)
  }
  const info = await stat(alvo)
  const formato = extname(caminho).slice(1).toLowerCase() || 'txt'
  const e = ctx.db.criaEntrega({
    workspaceId: ctx.agente.workspaceId,
    agenteId: ctx.agente.id,
    execucaoId: ctx.execucao.id,
    titulo,
    formato,
    caminho,
    tamanho: info.size,
  })
  // só o começo do arquivo: um vídeo ou um zip nunca vira texto no cartão
  const inicio = TIPOS_DE_IMAGEM[`.${formato}`] ? '' : await comecoDoArquivo(alvo, formato, info.size)
  ctx.partes.push({ tipo: 'entrega', entregaId: e.id, titulo: e.titulo, formato, resumo: inicio })
  ctx.avisa({ tipo: 'entrega', entrega: e })
  return e
}

/**
 * O retorno de uma sessão de tarefa lembra o número dela: a volta roda fora da tarefa, e é pelo
 * número que o agente marca item, diário e prova.
 */
export function daTarefa(db: Pick<Banco, 'tarefa'>, tarefaId: Id | null | undefined) {
  const t = tarefaId ? db.tarefa(tarefaId) : null
  return t
    ? ` Isto é da tarefa #${t.numero} (${t.titulo}): para marcar item, registrar progresso ou anexar prova, mande tarefa: ${t.numero}.`
    : ''
}

/** Os números de ADR que aparecem numa lista de caminhos (docs/adr/0123-assunto.md). */
export function numerosDeAdr(saida: string) {
  const n: number[] = []
  for (const linha of saida.split('\n')) {
    const nome = linha.trim().split('/').at(-1) ?? ''
    if (nome.endsWith('.md') && /^\d{4}-/.test(nome)) n.push(Number(nome.slice(0, 4)))
  }
  return n
}

/** O fuso do workspace, para toda hora que volta ao agente. */
const fusoDe = (ctx: Contexto) =>
  ctx.db.workspace(ctx.agente.workspaceId)?.ajustes.fuso ?? 'America/Sao_Paulo'

/** O parâmetro das ferramentas de plano e prova para quem trabalha fora da execução da tarefa. */
const TAREFA_PELO_NUMERO = {
  tarefa: {
    type: 'number',
    description: 'número da tarefa no quadro; precisa só se você não está trabalhando dentro dela',
  },
}

/**
 * Que tarefas do quadro um agente enxerga: as sem dono, as dele e as de colegas sem setor ou do
 * mesmo setor, a mesma regra das notas. O principal (que cuida do time) vê o quadro todo.
 */
export function tarefaVisivel(
  t: Pick<Tarefa, 'agenteId'>,
  agente: Pick<Agente, 'id' | 'setorId'>,
  setorDoDono: (id: Id) => Id | null | undefined,
  principalId: Id | null,
) {
  if (agente.id === principalId || !t.agenteId || t.agenteId === agente.id) return true
  const setor = setorDoDono(t.agenteId)
  return !setor || setor === agente.setorId
}

/** O quadro como o agente desta execução enxerga. */
function quadroDe(ctx: Contexto, arquivadas = false) {
  const ws = ctx.db.workspace(ctx.agente.workspaceId)
  const agentes = new Map(ctx.db.agentes(ctx.agente.workspaceId).map((a) => [a.id, a]))
  return ctx.db
    .tarefas(ctx.agente.workspaceId)
    .filter((t) => arquivadas || !t.arquivada)
    .filter((t) =>
      tarefaVisivel(t, ctx.agente, (id) => agentes.get(id)?.setorId, ws?.ajustes.principalId ?? null),
    )
}

const ESTADOS_TAREFA: Record<string, string> = {
  a_fazer: 'a fazer',
  fazendo: 'fazendo',
  revisao: 'revisão',
  feita: 'feita',
}
const ORDEM_ESTADO = ['fazendo', 'revisao', 'a_fazer', 'feita']
const ORDEM_PRIORIDADE = ['alta', 'normal', 'baixa']

/** Uma linha do quadro: número, estado, título, dono, prioridade, prazo e o plano andado. */
export function linhaDoQuadro(t: Tarefa, dono: string, fuso: string) {
  const feitos = t.plano.filter((i) => i.feito).length
  return [
    `#${t.numero} [${ESTADOS_TAREFA[t.estado] ?? t.estado}] ${t.titulo.slice(0, 120)}`,
    `dono: ${dono}`,
    ...(t.prioridade !== 'normal' ? [`prioridade ${t.prioridade}`] : []),
    ...(t.prazo ? [`prazo ${dataNoFuso(t.prazo, fuso)}`] : []),
    ...(t.plano.length ? [`plano ${feitos}/${t.plano.length}`] : []),
    ...(t.arquivada ? ['arquivada'] : []),
  ].join(' · ')
}

/** Junta uma prova à tarefa da execução e avisa a tela. */
function guardaProva(ctx: Contexto, prova: Omit<ProvaTarefa, 'id' | 'em'>, a: Record<string, unknown> = {}) {
  const t = tarefaDa(ctx, a)
  const x = ctx.db.atualizaTarefa(t.id, {
    provas: [...t.provas, { ...prova, id: crypto.randomUUID(), em: Date.now() }],
  })
  if (x) ctx.avisa({ tipo: 'tarefa', tarefa: x })
  return x ?? t
}

const FORMATOS_DE_VIDEO = new Set(['webm', 'mp4', 'mov'])

let explorador: string | null = null
/** O explorador num arquivo só, em JavaScript, para rodar na máquina do agente com bun ou node. */
async function codigoDoExplorador() {
  if (explorador) return explorador
  const r = await Bun.build({
    entrypoints: [join(import.meta.dir, 'explorador.ts')],
    target: 'node',
    format: 'esm',
  })
  const saida = r.outputs[0]
  if (!r.success || !saida) throw new Error('não consegui montar o explorador')
  explorador = await saida.text()
  return explorador
}

/** Grava um arquivo na pasta do agente pelos comandos dele (vale na máquina e no servidor). */
const gravaPeloComando = (ctx: Contexto, caminho: string, conteudo: string) =>
  rodaNoAgente(
    ctx,
    `mkdir -p "$(dirname ${aspas(caminho)})" && printf %s ${aspas(Buffer.from(conteudo).toString('base64'))} | base64 -d > ${aspas(caminho)}`,
  )

/** Trabalhos em segundo plano andando ao mesmo tempo por agente (ADR 0084). */
const MAX_TRABALHOS = 3
const ESTADO_DO_TRABALHO: Record<string, string> = {
  na_fila: 'na fila',
  rodando: 'trabalhando',
  esperando: 'esperando um ok ou outro agente',
  pronta: 'terminou',
  falhou: 'falhou',
  parada: 'parado',
}

/** Vigias de página e link ativas por agente. */
const MAX_VIGIAS = 20

/** Quem esconder na saída de cada processo (os valores do cofre que ele recebeu); só nesta vida do servidor. */
const ocultosDoProcesso = new Map<string, (t: string) => string>()

/** No lugar da saída de um processo com segredos quando não dá mais para mascarar. */
export const SAIDA_RETIDA =
  '(a saída fica retida: o processo recebeu chaves do cofre e não consegui buscá-las para escondê-las)'

/**
 * Como mascarar a saída de um processo: os valores das chaves do cofre que ele recebeu e o token
 * do GitHub do time. Depois de um reinício, busca os valores de novo pelos nomes. Sem conseguir,
 * devolve null: quem chama retém a saída em vez de mostrar uma chave.
 */
export async function mascaraDoProcesso(
  o: {
    db: Banco
    workspaceId: Id
    cofre?: (itemId: Id) => Promise<string | null>
    credencialGit?: () => Promise<string | null>
  },
  p: { id: string; segredos?: unknown; github?: unknown },
): Promise<((t: string) => string) | null> {
  const guardada = ocultosDoProcesso.get(p.id)
  if (guardada) return guardada
  const nomes = Array.isArray(p.segredos) ? p.segredos.map(String) : []
  if (!nomes.length && p.github !== true) return (t) => t
  const ocultos: string[] = []
  try {
    for (const n of nomes) {
      const it = o.db.itemCofrePorNome(o.workspaceId, n)
      const v = it && o.cofre ? await o.cofre(it.id) : null
      if (!v) return null
      ocultos.push(v)
    }
    if (p.github === true) {
      const token = o.credencialGit ? await o.credencialGit() : null
      if (!token) return null
      ocultos.push(token)
    }
  } catch {
    return null
  }
  const esconde = (t: string) => ocultos.reduce((x, v) => (v.length >= 4 ? x.split(v).join('••••') : x), t)
  ocultosDoProcesso.set(p.id, esconde)
  return esconde
}

/** "rodando há 3 min", "terminou com código 0 em 42 s", "parado". */
export function descreveProcesso(
  p: Pick<Processo, 'estado' | 'inicio' | 'fim' | 'codigo'>,
  agora = Date.now(),
) {
  const dur = (ms: number) =>
    ms < 60_000
      ? `${Math.round(ms / 1000)} s`
      : ms < 3_600_000
        ? `${Math.round(ms / 60_000)} min`
        : `${(ms / 3_600_000).toFixed(1)} h`
  if (p.estado === 'rodando') return `rodando há ${dur(agora - p.inicio)}`
  if (p.estado === 'terminou')
    return `terminou com código ${p.codigo ?? '?'} em ${dur((p.fim ?? agora) - p.inicio)}`
  if (p.estado === 'parado') return 'parado'
  return 'perdido (a máquina reiniciou ou o processo sumiu)'
}

/** Pede à máquina do agente ou faz na pasta do servidor. */
async function pedeProcesso<T>(
  ctx: Contexto,
  acao: { acao: 'listar' } | { acao: 'ver'; id: string; linhas: number } | { acao: 'parar'; id: string },
  local: () => T | Promise<T>,
): Promise<T> {
  if (!ctx.maquina) return local()
  const m = ctx.maquina
  if (!m.central.ligada(m.id)) throw new Error('a sua máquina está desligada agora')
  return m.central.pede<T>(m.id, { tipo: 'processo', agente: ctx.agente.id, ...acao })
}

/** Um item de pasta, venha da máquina ou do disco do servidor. */
type ItemDePasta = { nome: string; pasta: boolean }

/**
 * Os arquivos do agente onde ele trabalha (ADR 0083): na máquina, se ele tem uma, a mesma pasta
 * dos comandos; senão, a pasta dele no servidor. Ler cai na pasta do servidor quando o arquivo
 * não está na máquina (um anexo que não chegou lá, um arquivo de antes da máquina).
 */
export function arquivosDe(ctx: Contexto) {
  const local = {
    async listar(caminho: string): Promise<ItemDePasta[]> {
      const alvo = dentro(ctx.pasta, caminho)
      await mkdir(alvo, { recursive: true })
      const itens = await readdir(alvo, { withFileTypes: true })
      return itens.map((i) => ({ nome: i.name, pasta: i.isDirectory() }))
    },
    ler: (caminho: string) => readFile(dentro(ctx.pasta, caminho)),
    async escrever(caminho: string, dados: Buffer) {
      const alvo = dentro(ctx.pasta, caminho)
      await mkdir(dirname(alvo), { recursive: true })
      await writeFile(alvo, dados)
    },
  }
  const m = ctx.maquina
  if (!m) return local
  const pede = <T>(ordem: { acao: string; caminho: string; base64?: string }) => {
    if (!m.central.ligada(m.id)) throw new Error('a sua máquina está desligada agora')
    dentro(ctx.pasta, ordem.caminho)
    return m.central.pede<T>(m.id, { tipo: 'arquivo', agente: ctx.agente.id, ...ordem } as Ordem, 60_000)
  }
  return {
    async listar(caminho: string) {
      return (await pede<{ itens: ItemDePasta[] }>({ acao: 'listar', caminho })).itens
    },
    async ler(caminho: string) {
      try {
        return Buffer.from((await pede<{ base64: string }>({ acao: 'ler', caminho })).base64, 'base64')
      } catch (erro) {
        const noServidor = await local.ler(caminho).catch(() => null)
        if (noServidor) return noServidor
        throw erro
      }
    },
    async escrever(caminho: string, dados: Buffer) {
      if (dados.length > 10 * 1024 * 1024) throw new Error('arquivo maior que 10 MB')
      await pede({ acao: 'escrever', caminho, base64: dados.toString('base64') })
    },
  }
}

export const FERRAMENTAS: Ferramenta[] = [
  {
    nome: 'listar_arquivos',
    grupo: 'arquivos',
    nivel: 'ler',
    descricao: 'Lista os arquivos de uma pasta do seu computador (a sua pasta de trabalho).',
    parametros: obj({ pasta: str('subpasta, opcional') }),
    risco: () => 'baixo',
    titulo: (a) => `Listar ${texto(a.pasta, 'a pasta')}`,
    async executa(ctx, a) {
      const itens = await arquivosDe(ctx).listar(texto(a.pasta, '.'))
      if (!itens.length) return '(pasta vazia)'
      return itens.map((i) => (i.pasta ? `${i.nome}/` : i.nome)).join('\n')
    },
  },
  {
    nome: 'ler_arquivo',
    grupo: 'arquivos',
    nivel: 'ler',
    descricao: 'Lê um arquivo de texto do seu computador.',
    parametros: obj({ caminho: str('caminho relativo à sua pasta') }, ['caminho']),
    risco: () => 'baixo',
    titulo: (a) => `Ler ${texto(a.caminho)}`,
    deFora: (a) => `arquivo ${texto(a.caminho)}`,
    async executa(ctx, a) {
      const conteudo = (await arquivosDe(ctx).ler(texto(a.caminho))).toString('utf8')
      return conteudo.length > LIMITE ? `${conteudo.slice(0, LIMITE)}\n…(cortado)` : conteudo
    },
  },
  {
    nome: 'ver_imagem',
    grupo: 'arquivos',
    nivel: 'ler',
    descricao:
      'Olha uma imagem da sua pasta (PNG, JPEG, WebP ou GIF, até 5 MB), por exemplo uma foto ou um print que ' +
      'a pessoa anexou em recebidos/. Você vê a imagem no resultado.',
    parametros: obj({ caminho: str('caminho relativo à sua pasta') }, ['caminho']),
    risco: () => 'baixo',
    titulo: (a) => `Ver ${texto(a.caminho)}`,
    async executa(ctx, a) {
      const caminho = texto(a.caminho)
      const tipo = TIPOS_DE_IMAGEM[extname(caminho).toLowerCase()]
      if (!tipo) throw new Error('só PNG, JPEG, WebP ou GIF')
      const dados = await arquivosDe(ctx).ler(caminho)
      if (dados.length > 5 * 1024 * 1024) throw new Error('imagem maior que 5 MB')
      return {
        texto: `Imagem ${caminho} (${tamanhoLegivel(dados.length)}).`,
        imagem: dados.toString('base64'),
        imagemTipo: tipo,
      }
    },
  },
  {
    nome: 'escrever_arquivo',
    grupo: 'arquivos',
    nivel: 'escrever',
    descricao: 'Cria ou substitui um arquivo de texto no seu computador.',
    parametros: obj({ caminho: str('caminho relativo à sua pasta'), conteudo: str('conteúdo completo') }, [
      'caminho',
      'conteudo',
    ]),
    risco: () => 'baixo',
    titulo: (a) => `Escrever ${texto(a.caminho)}`,
    async executa(ctx, a) {
      await arquivosDe(ctx).escrever(texto(a.caminho), Buffer.from(texto(a.conteudo), 'utf8'))
      return `Escrevi ${texto(a.caminho)} (${texto(a.conteudo).length} caracteres).`
    },
  },
  {
    nome: 'entregar',
    grupo: 'arquivos',
    nivel: 'escrever',
    descricao:
      'Entrega um arquivo que você criou: ele aparece como cartão na conversa para a pessoa abrir. Use ao terminar um documento, relatório ou planilha.',
    parametros: obj({ caminho: str('arquivo já escrito na sua pasta'), titulo: str('título curto') }, [
      'caminho',
      'titulo',
    ]),
    risco: () => 'baixo',
    titulo: (a) => `Entregar ${texto(a.titulo, texto(a.caminho))}`,
    async executa(ctx, a) {
      const e = await entregaDoArquivo(ctx, texto(a.caminho), texto(a.titulo, texto(a.caminho)))
      return `Entrega criada: ${e.titulo}.`
    },
  },
  {
    nome: 'rodar_comando',
    grupo: 'comandos',
    nivel: 'escrever',
    descricao:
      'Roda um comando de terminal (bash) na sua pasta, com limite de tempo (60 s por padrão) e de saída; passou do limite, o comando é encerrado. Com segredos, as chaves do cofre entram como variáveis de ambiente (você não vê os valores). ' +
      'git e gh no github.com já entram com o GitHub ligado ao time, quando você escreve no app GitHub: clone, branch, commit, push e gh pr funcionam sem chave no cofre.',
    parametros: obj(
      {
        comando: str('o comando'),
        segredos: {
          type: 'array',
          items: { type: 'string' },
          description: 'nomes de chaves do cofre, como GITHUB_TOKEN',
        },
      },
      ['comando'],
    ),
    risco: () => 'alto',
    titulo: (a) =>
      `Rodar \`${texto(a.comando).slice(0, 80)}\`${Array.isArray(a.segredos) && a.segredos.length ? ` com ${a.segredos.join(', ')}` : ''}`,
    deFora: () => 'saída de comando',
    async executa(ctx, a) {
      const comando = texto(a.comando)
      const semStash = stashBarrado(comando)
      if (semStash) throw new Error(semStash)
      const bloqueio = await portaoAntesDoPr(ctx, 'rodar_comando', a)
      if (bloqueio) return bloqueio
      const r = await rodaNoAgente(ctx, comando, {
        segredos: Array.isArray(a.segredos) ? a.segredos.map(String) : [],
      })
      const corpo = r.saida.slice(0, LIMITE) || '(sem saída)'
      return `${r.estouro ? `${avisoDeEstouro(r.estouro, r.lim)}\n` : ''}código de saída ${r.codigo}\n${corpo}${dicaDeProgramaFaltando(r.codigo, r.saida)}`
    },
  },
  {
    nome: 'reservar_adr',
    grupo: 'comandos',
    nivel: 'escrever',
    descricao:
      'Reserva o número do próximo ADR de um repositório, para você e por 7 dias: olha docs/adr na main, nos PRs abertos e as reservas dos colegas. ' +
      'Use antes de criar o arquivo do ADR; nunca chute o próximo número, porque vários agentes escolhiam o mesmo ao mesmo tempo.',
    parametros: obj(
      {
        pasta: str('a pasta do repositório dentro da sua; padrão: a sua pasta'),
        assunto: str('o assunto do ADR, curto'),
      },
      ['assunto'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Reservar o número do ADR: ${texto(a.assunto).slice(0, 60)}`,
    async executa(ctx, a) {
      const pasta = texto(a.pasta) || '.'
      const r = await rodaNoAgente(
        ctx,
        `cd ${aspas(pasta)} && echo "REPO $(git remote get-url origin 2>/dev/null)" && git fetch -q origin 2>/dev/null; ` +
          'for ref in origin/HEAD origin/main origin/master HEAD; do git ls-tree --name-only "$ref" docs/adr/ 2>/dev/null && break; done; ' +
          "gh pr list --state open --limit 50 --json files --jq '.[].files[].path' 2>/dev/null; true",
      )
      const repo =
        /^REPO (.*)$/m
          .exec(r.saida)?.[1]
          ?.trim()
          .replace(/\.git$/, '') || pasta
      const usados = numerosDeAdr(r.saida)
      if (!usados.length && r.codigo !== 0)
        throw new Error(`não consegui ler docs/adr em ${pasta}: ${r.saida.slice(-300)}`)
      // as reservas dos colegas, lidas e gravadas sem esperar nada no meio: dois pedidos juntos
      // nunca saem com o mesmo número
      const semana = Date.now() - 7 * 24 * 3_600_000
      const reservados = ctx.db
        .eventos(ctx.agente.workspaceId, 2000, { desde: semana, tipo: 'adr.reservado' })
        .filter((ev) => ev.dados?.repo === repo)
        .map((ev) => Number(ev.dados?.numero) || 0)
      const numero = Math.max(0, ...usados, ...reservados) + 1
      const id = String(numero).padStart(4, '0')
      ctx.db.registra({
        workspaceId: ctx.agente.workspaceId,
        tipo: 'adr.reservado',
        atorTipo: 'agente',
        atorId: ctx.agente.id,
        resumo: `${ctx.agente.nome} reservou o ADR ${id} (${texto(a.assunto).slice(0, 80)})`,
        dados: { repo, numero, assunto: texto(a.assunto).slice(0, 200), execucaoId: ctx.execucao.id },
      })
      return `Use o ADR ${id}: está reservado para você por 7 dias. O maior em uso era ${String(Math.max(0, ...usados)).padStart(4, '0')}${reservados.length ? `, e os colegas já reservaram até ${String(Math.max(...reservados)).padStart(4, '0')}` : ''}.`
    },
  },
  {
    nome: 'verificar_projeto',
    grupo: 'comandos',
    nivel: 'escrever',
    descricao:
      'Confere o contrato do projeto (broto.json na raiz do repositório): as regras com a catraca e os portões (lint, tipos, testes...). ' +
      'Rode antes de dizer que terminou e antes de abrir PR: o PR só sai com o contrato passando no commit. Falhou? Corrija a causa e rode de novo; ' +
      'nunca desligue a checagem nem contorne a regra. Depois de 3 falhas no mesmo trabalho, pare e chame a pessoa.',
    parametros: obj(
      {
        pasta: str('a pasta do repositório dentro da sua; padrão: a sua pasta'),
        portoes: { type: 'boolean', description: 'rodar também os portões; padrão sim' },
      },
      [],
    ),
    risco: () => 'alto',
    titulo: (a) => `Conferir o contrato${texto(a.pasta) ? ` de ${texto(a.pasta).slice(0, 60)}` : ''}`,
    deFora: () => 'saída de comando',
    async executa(ctx, a) {
      const { texto: t } = await verificaNoAgente(ctx, texto(a.pasta) || '.', a.portoes !== false)
      return t
    },
  },
  {
    nome: 'verificar_pr',
    grupo: 'comandos',
    nivel: 'escrever',
    descricao:
      'Verifica o PR de outro agente como verificador independente: roda o contrato e os portões de novo numa cópia do ramo do PR (preparar_copia com base origin/<ramo do PR>) e registra o seu veredito com o motivo. ' +
      'Leia o diff inteiro (git diff origin/<principal>...HEAD) antes da descrição do PR e desconfie dela: CI verde e aprovação de bot não são veredito. ' +
      'Prove o comportamento (rode o teste, abra a tela) e diga o que viu. Não mexa no código: quem preparou o ramo, abriu o PR ou conferiu como autor não pode verificar. ' +
      'O veredito vale para aquele conteúdo: rebase limpo mantém, mudança no conteúdo pede outra verificação. Nos níveis 2 e 3, o PR só junta com um veredito que aprova.',
    parametros: obj(
      {
        pasta: str('a cópia do ramo do PR, na ponta que o GitHub tem'),
        numero: { type: 'number', description: 'o número do PR' },
        veredito: { type: 'string', enum: ['aprova', 'reprova'], description: 'o seu veredito' },
        motivo: str('por que aprova ou reprova, em poucas linhas'),
        auditoria: str('o que o diff faz de fato, arquivo por arquivo, e onde difere da descrição do PR'),
        prova: str('o que você rodou para provar o comportamento e o que viu'),
      },
      ['pasta', 'numero', 'veredito', 'motivo', 'auditoria', 'prova'],
    ),
    risco: () => 'alto',
    titulo: (a) => `Verificar o PR ${texto(String(a.numero ?? '')).slice(0, 10)}`,
    deFora: () => 'saída de comando',
    async executa(ctx, a) {
      const pasta = texto(a.pasta) || '.'
      const numero = Number(a.numero)
      if (!Number.isInteger(numero) || numero <= 0) throw new Error('diga o número do PR')
      if (a.veredito !== 'aprova' && a.veredito !== 'reprova') throw new Error('veredito: aprova ou reprova')
      const motivo = texto(a.motivo).trim()
      const auditoria = texto(a.auditoria).trim()
      const prova = texto(a.prova).trim()
      if (!motivo || !auditoria || !prova)
        throw new Error('o veredito pede motivo, auditoria do diff e a prova do comportamento')
      const onde = await rodaNoAgente(
        ctx,
        `cd ${aspas(pasta)} && git rev-parse HEAD && (git remote get-url origin 2>/dev/null || echo) && git status --porcelain`,
      )
      if (onde.codigo !== 0) throw new Error(`${pasta} não é um repositório git`)
      const [sha = '', url = '', ...sujos] = onde.saida.split('\n').map((l) => l.trim())
      const repositorio = repositorioDoRemoto(url)
      if (!repositorio)
        return 'Não verifiquei: o remoto da cópia não é um repositório do GitHub que o broto consiga conferir.'
      const token = await ctx.credencialGit?.().catch(() => null)
      if (!token) return 'Não verifiquei: sem o GitHub ligado ao time, o broto não lê o PR.'
      const remoto = await lerRemoto({ repositorio, token, numero, ...(ctx.rede ? { rede: ctx.rede } : {}) })
      if (!remoto.ok) return `Não verifiquei: ${remoto.motivo}.`
      const { pr } = remoto
      if (pr.sha !== sha)
        return `Não verifiquei: a cópia está em ${sha.slice(0, 7)} e o PR no GitHub está em ${pr.sha.slice(0, 7)}. Atualize a cópia (git fetch origin e git checkout --detach ${pr.sha}) e rode de novo.`
      if (sujos.some(Boolean))
        return 'Não verifiquei: a cópia tem mudança sem commit. Quem verifica não mexe no código; descarte a mudança ou prepare outra cópia.'
      if (!pr.patchId) return 'Não verifiquei: o broto não conseguiu ler o diff do PR no GitHub.'
      if (verificacoes.autoresDe(repositorio, [pr.ramo], pr.patchId).has(ctx.agente.id))
        return `Você não pode verificar o PR ${numero}: o broto viu você escrever este conteúdo (preparou o ramo, abriu o PR ou conferiu como autor). Quem verifica é outro agente: chame um colega que não mexeu neste código.`
      const v = await verificaProjeto(
        (c, segundos) => rodaNoAgente(ctx, c, segundos ? { segundos } : {}),
        pasta,
        true,
      )
      const falhos = v.portoes.filter((p) => !p.ok).map((p) => p.nome)
      const aprovado = a.veredito === 'aprova' && v.ok
      const motivoFinal =
        a.veredito === 'aprova' && !v.ok
          ? `o contrato não passou${falhos.length ? ` (${falhos.join(', ')})` : ''}. ${motivo}`
          : motivo
      verificacoes.anotaVeredito({
        repositorio,
        numero,
        patchId: pr.patchId,
        sha,
        verificadorId: ctx.agente.id,
        verificador: ctx.agente.nome,
        aprovado,
        motivo: motivoFinal,
      })
      ctx.db.registra({
        workspaceId: ctx.agente.workspaceId,
        tipo: 'contrato.verificado',
        atorTipo: 'agente',
        atorId: ctx.agente.id,
        resumo: `${ctx.agente.nome} verificou o PR ${numero} de ${repositorio}: ${aprovado ? 'aprovou' : 'reprovou'}`,
        dados: {
          execucaoId: ctx.execucao.id,
          repositorio,
          ramo: pr.ramo,
          sha,
          patchId: pr.patchId,
          numero,
          papel: 'verificador',
          verificadorId: ctx.agente.id,
          verificador: ctx.agente.nome,
          veredito: aprovado ? 'aprova' : 'reprova',
          motivo: motivoFinal.slice(0, 500),
          ok: v.ok,
          regras: v.piorou.length,
          portoesFalhos: falhos,
        },
      })
      if (ctx.execucao.tarefaId && ctx.db.tarefa(ctx.execucao.tarefaId))
        guardaProva(ctx, {
          tipo: 'saida',
          titulo: PROVA_DO_VERIFICADOR,
          texto:
            `PR ${numero} · ${sha.slice(0, 7)} · ${aprovado ? 'aprova' : 'reprova'}\n${motivoFinal}\n\nO que o diff faz:\n${auditoria}\n\nProva:\n${prova}`.slice(
              0,
              8000,
            ),
        })
      if (!aprovado)
        return [
          `Veredito registrado: o PR ${numero} está reprovado (${motivoFinal}).`,
          ...v.errosDoContrato.map((e) => `broto.json: ${e}`),
          ...(v.relatorioRegras && !v.ok ? [`Regras quebradas:\n${v.relatorioRegras}`] : []),
          ...v.portoes.filter((p) => !p.ok).map((p) => `Portão ${p.nome} falhou:\n${p.saida}`),
          'Conte ao autor o que corrigir; depois de mudar, o PR pede outra verificação.',
        ].join('\n')
      return `Veredito registrado: você aprovou o PR ${numero} (${pr.sha.slice(0, 7)}). Vale para este conteúdo: rebase limpo mantém, mudança no conteúdo pede outra verificação.`
    },
  },
  {
    nome: 'adicionar_regra',
    grupo: 'comandos',
    nivel: 'escrever',
    descricao:
      'Transforma uma correção numa regra do contrato do projeto (broto.json): um padrão proibido, conferido com git grep -E, com a mensagem de como corrigir. ' +
      'Os casos que já existem entram na catraca e só podem cair; arquivo novo começa do zero. Sem broto.json, cria um. ' +
      'Use quando a pessoa corrigir algo que dá para conferir sempre (uma API proibida, um padrão que se espalha, um arquivo fora do lugar). ' +
      'A regra precisa provar que funciona: exemplos.casa (linhas, ou caminhos no tipo arquivo, que ela pega) e exemplos.naoCasa (o que ela deixa passar), conferidos com o mesmo git antes de gravar. ' +
      'Só para o que vale sempre: uma correção de um caso só não vira regra. Depois rode verificar_projeto e mande o broto.json e a catraca no PR.',
    parametros: obj(
      {
        pasta: str('a pasta do repositório dentro da sua; padrão: a sua pasta'),
        id: str('nome curto em minúsculas com hífen, como "sem-timer-zero"'),
        padrao: str('expressão regular estendida do git grep -E (evite \\b)'),
        arquivos: {
          type: 'array',
          items: { type: 'string' },
          description: 'pathspecs do git, como "src/*.ts" e ":!*.test.ts"',
        },
        mensagem: str('como corrigir, para quem quebrar a regra'),
        tipo: {
          type: 'string',
          enum: ['conteudo', 'arquivo'],
          description: 'arquivo: o padrão confere o caminho',
        },
        exemplos: {
          type: 'object',
          description: 'a prova da regra: casa é o que ela pega, naoCasa o que ela deixa passar',
          properties: {
            casa: { type: 'array', items: { type: 'string' } },
            naoCasa: { type: 'array', items: { type: 'string' } },
          },
          required: ['casa', 'naoCasa'],
        },
      },
      ['id', 'padrao', 'arquivos', 'mensagem', 'exemplos'],
    ),
    risco: () => 'alto',
    titulo: (a) => `Adicionar a regra ${texto(a.id).slice(0, 40)} ao contrato`,
    async executa(ctx, a) {
      const pasta = texto(a.pasta) || '.'
      const regra: RegraContrato = {
        id: texto(a.id).trim(),
        padrao: texto(a.padrao),
        arquivos: Array.isArray(a.arquivos) ? a.arquivos.map(String) : [],
        mensagem: texto(a.mensagem).trim(),
        ...(a.tipo === 'arquivo' ? { tipo: 'arquivo' as const } : {}),
        exemplos: exemplosDoPedido(a.exemplos),
      }
      const raizR = await rodaNoAgente(ctx, `cd ${aspas(pasta)} && git rev-parse --show-toplevel`)
      if (raizR.codigo !== 0) throw new Error(`${pasta} não é um repositório git`)
      const naRaiz = `cd ${aspas(raizR.saida.trim())} && `
      const lido = await rodaNoAgente(ctx, `${naRaiz}cat broto.json 2>/dev/null`)
      let atual: unknown = null
      if (lido.codigo === 0 && lido.saida.trim()) {
        try {
          atual = JSON.parse(lido.saida)
        } catch {
          throw new Error('o broto.json do repositório não é JSON válido; corrija antes')
        }
      }
      const antes = atual ? validaContrato(atual) : null
      if (antes && !antes.ok) throw new Error(`o broto.json já está inválido: ${antes.erros.join('; ')}`)
      const v = validaContrato(comRegra(antes?.ok ? antes.contrato : null, regra))
      if (!v.ok) throw new Error(v.erros.join('; '))
      const contrato = v.contrato
      const prova = await rodaNoAgente(ctx, comandoDaProva(regra), { segundos: 60 })
      const falhas = falhasDaProva(regra, prova.saida)
      if (falhas.length) throw new Error(`a regra não prova o que diz: ${falhas.join('; ')}`)
      const busca = await rodaNoAgente(ctx, `${naRaiz}${comandoDaRegra(regra)} || true`, { segundos: 120 })
      const achados = achadosDaSaida(regra, busca.saida)
      const porArquivo = contaAchados([regra], achados)[regra.id] ?? {}
      const caminhoCatraca = contrato.catraca ?? CATRACA_PADRAO
      const lidaCatraca = await rodaNoAgente(ctx, `${naRaiz}cat ${aspas(caminhoCatraca)} 2>/dev/null`)
      let catraca: Catraca = {}
      try {
        if (lidaCatraca.codigo === 0 && lidaCatraca.saida.trim())
          catraca = JSON.parse(lidaCatraca.saida) as Catraca
      } catch {
        catraca = {}
      }
      catraca[regra.id] = Object.fromEntries(
        Object.entries(porArquivo).sort(([x], [y]) => x.localeCompare(y)),
      )
      const grava = (caminho: string, conteudo: string) =>
        rodaNoAgente(
          ctx,
          `${naRaiz}mkdir -p "$(dirname ${aspas(caminho)})" && printf %s ${aspas(Buffer.from(conteudo).toString('base64'))} | base64 -d > ${aspas(caminho)}`,
        )
      const g1 = await grava('broto.json', `${JSON.stringify(contrato, null, 2)}\n`)
      const g2 = await grava(caminhoCatraca, `${JSON.stringify(catraca, null, 2)}\n`)
      if (g1.codigo !== 0 || g2.codigo !== 0)
        throw new Error(`não consegui gravar o contrato: ${g1.saida || g2.saida}`)
      const total = achados.length
      return (
        `Regra ${regra.id} no contrato${antes ? '' : ' (o projeto ganhou um broto.json)'}. ` +
        (total
          ? `Já havia ${total} caso(s) em ${Object.keys(porArquivo).length} arquivo(s); eles entraram na catraca e só podem cair. Corrija os que der e desça a catraca.`
          : 'Nenhum caso hoje: a partir de agora, qualquer caso novo barra o PR.') +
        ' Rode verificar_projeto e mande broto.json e a catraca no PR.'
      )
    },
  },
  {
    nome: 'preparar_copia',
    grupo: 'comandos',
    nivel: 'escrever',
    descricao:
      'Prepara a sua cópia de trabalho de um repositório: um clone compartilhado em compartilhada/repos (feito uma vez, depois só atualizado) ' +
      'e uma cópia só sua (git worktree) num ramo novo, em trabalhos/. Cada trabalho tem a sua cópia, e vários agentes mexem no mesmo repositório sem pisar um no outro. ' +
      'Use sempre que for mudar código. Ao terminar e depois do PR, remova com remover_copia.',
    parametros: obj(
      {
        repositorio: str('endereço do repositório (https ou git@) ou pasta de um clone que já existe'),
        ramo: str('nome do ramo novo, como feat/arrastar-cartoes'),
        base: str('de onde o ramo sai; padrão: o ramo principal do remoto'),
      },
      ['repositorio', 'ramo'],
    ),
    risco: () => 'alto',
    titulo: (a) =>
      `Preparar a cópia de ${texto(a.repositorio).slice(0, 60)} no ramo ${texto(a.ramo).slice(0, 40)}`,
    deFora: () => 'saída de comando',
    async executa(ctx, a) {
      const repo = texto(a.repositorio).trim()
      const ramo = texto(a.ramo).trim()
      if (!/^[A-Za-z0-9._/-]+$/.test(ramo) || ramo.startsWith('-') || ramo.includes('..'))
        throw new Error('nome de ramo inválido: letras, números, ponto, hífen e barra')
      const remoto = /^(https:\/\/|git@)/.test(repo)
      const nome = (
        repositorioDoRemoto(repo) ??
        repo
          .replace(/\.git$/, '')
          .split('/')
          .filter(Boolean)
          .slice(-2)
          .join('/')
      )
        .replace(/[^A-Za-z0-9._-]+/g, '__')
        .toLowerCase()
      if (!nome) throw new Error('não reconheci o repositório')
      const espelho = remoto ? `compartilhada/repos/${nome}` : repo
      const destino = `trabalhos/${ctx.execucao.id.slice(0, 8)}-${ramo.replace(/[^A-Za-z0-9._-]+/g, '-')}`
      const passos = [
        remoto
          ? `if [ -d ${aspas(`${espelho}/.git`)} ]; then git -C ${aspas(espelho)} fetch -q --prune origin; else mkdir -p compartilhada/repos && git clone -q ${aspas(repo)} ${aspas(espelho)}; fi`
          : `git -C ${aspas(espelho)} fetch -q --prune origin`,
        `base=${texto(a.base).trim() ? aspas(texto(a.base).trim()) : `"$(git -C ${aspas(espelho)} symbolic-ref -q --short refs/remotes/origin/HEAD || echo origin/main)"`}`,
        `git -C ${aspas(espelho)} worktree prune`,
        `git -C ${aspas(espelho)} worktree add -q -b ${aspas(ramo)} "$PWD/${destino}" "$base"`,
        `echo "pronto: ${destino} (ramo ${ramo}, de $base)"`,
      ]
      const r = await rodaNoAgente(ctx, passos.join(' && '), { segundos: 300 })
      if (r.codigo !== 0) throw new Error(r.saida.slice(-1500) || 'não consegui preparar a cópia')
      const origem = remoto
        ? repo
        : (await rodaNoAgente(ctx, `git -C ${aspas(espelho)} remote get-url origin`).catch(() => null))?.saida
      const doRemoto = repositorioDoRemoto(origem ?? '')
      if (doRemoto) verificacoes.anotaAutor(doRemoto, ramo, ctx.agente.id)
      return `${r.saida.trim().split('\n').at(-1)}\nTrabalhe em ${destino}. Rode verificar_projeto com pasta "${destino}" antes do PR.`
    },
  },
  {
    nome: 'remover_copia',
    grupo: 'comandos',
    nivel: 'escrever',
    descricao:
      'Remove uma cópia de trabalho feita com preparar_copia, depois do PR. Recusa se houver mudança sem commit ou commit sem push, a menos que forcar seja verdadeiro.',
    parametros: obj(
      {
        pasta: str('a pasta da cópia, como trabalhos/ab12cd34-feat-x'),
        forcar: { type: 'boolean', description: 'remover mesmo com trabalho não salvo' },
      },
      ['pasta'],
    ),
    risco: () => 'alto',
    titulo: (a) => `Remover a cópia ${texto(a.pasta).slice(0, 60)}`,
    async executa(ctx, a) {
      const pasta = texto(a.pasta).trim().replace(/\/+$/, '')
      if (!/^trabalhos\/[A-Za-z0-9][A-Za-z0-9._-]*$/.test(pasta) || pasta.includes('..'))
        throw new Error('só removo cópias em trabalhos/, uma pasta por vez e sem ..')
      const p = aspas(pasta)
      if (a.forcar !== true) {
        const pendente = await rodaNoAgente(
          ctx,
          `git -C ${p} status --porcelain; if git -C ${p} rev-parse -q --verify @{u} >/dev/null; then git -C ${p} log --oneline @{u}..HEAD; else git -C ${p} log --oneline origin/HEAD..HEAD 2>/dev/null; fi`,
        )
        if (pendente.saida.trim())
          return `A cópia tem trabalho não salvo (mudança sem commit ou commit sem push) e ficou onde está:\n${pendente.saida.trim().slice(0, 1500)}\nFaça commit e push, ou use forcar se pode jogar fora.`
      }
      const r = await rodaNoAgente(
        ctx,
        `comum="$(git -C ${p} rev-parse --path-format=absolute --git-common-dir)" && git -C "$comum/.." worktree remove --force "$PWD/${pasta}" && git -C "$comum/.." worktree prune`,
      )
      if (r.codigo !== 0) throw new Error(r.saida.slice(-1000))
      return `Cópia ${pasta} removida.`
    },
  },
  {
    nome: 'explorar_app',
    grupo: 'comandos',
    nivel: 'escrever',
    descricao:
      'Usa o app como uma pessoa usaria e conta o que quebra: abre cada função do mapa de funções num Chrome sem tela, tira prints (claro e escuro, computador e celular), ' +
      'clica no que dá para clicar (nunca no que apaga, paga, envia ou sai) e junta os erros do console. Lê do broto.json o endereço das provas, como montar e como subir o app. ' +
      'Só aponte para um ambiente de teste ou de demonstração, nunca para produção. Ao achar erro: uma tarefa por problema, preparar_copia, corrigir a causa, verificar_projeto e anexar_prova.',
    parametros: obj(
      {
        pasta: str('a pasta do repositório dentro da sua; padrão: a sua pasta'),
        funcoes: { type: 'array', items: { type: 'string' }, description: 'ids do mapa; padrão: todas' },
        cliques: { type: 'number', description: 'cliques por tela; padrão 6, 0 só tira prints' },
        construir: str(
          'o "construir" das provas do broto.json, igual, para a pessoa ver no pedido; vazio se não houver',
        ),
        iniciar: str('o "iniciar" das provas do broto.json, igual; vazio se não houver'),
        antes_de_abrir: str('o "antesDeAbrir" das provas do broto.json, igual; vazio se não houver'),
      },
      [],
    ),
    risco: () => 'alto',
    titulo: (a) => `Explorar o app${texto(a.pasta) ? ` de ${texto(a.pasta).slice(0, 60)}` : ''}`,
    deFora: () => 'saída do explorador',
    async executa(ctx, a) {
      const pasta = texto(a.pasta) || '.'
      const raizR = await rodaNoAgente(ctx, `cd ${aspas(pasta)} && git rev-parse --show-toplevel`)
      if (raizR.codigo !== 0) throw new Error(`${pasta} não é um repositório git`)
      const raiz = raizR.saida.trim()
      const lido = await rodaNoAgente(ctx, `cd ${aspas(raiz)} && cat broto.json`)
      const v = validaContrato(JSON.parse(lido.codigo === 0 && lido.saida.trim() ? lido.saida : 'null'))
      if (!v.ok) throw new Error('o repositório precisa de um broto.json válido, com mapa e provas')
      const { mapa, provas } = v.contrato
      if (!mapa || !provas)
        throw new Error('o broto.json precisa de "mapa" e "provas" (o endereço das telas)')
      const queRoda = {
        construir: provas.construir ?? '',
        iniciar: provas.iniciar ?? '',
        antes_de_abrir: provas.antesDeAbrir ?? '',
      }
      const conferidos = Object.entries(queRoda).every(([k, esperado]) => texto(a[k]) === esperado)
      if (!conferidos)
        throw new Error(
          `Estes comandos do broto.json vão rodar na sua máquina. Chame explorar_app de novo passando-os, iguais, para a pessoa ver no pedido: ${JSON.stringify(queRoda)} (endereço: ${provas.endereco})`,
        )
      const mapaLido = await rodaNoAgente(ctx, `cd ${aspas(raiz)} && cat ${aspas(mapa)}`)
      const m = validaMapa(
        JSON.parse(mapaLido.codigo === 0 && mapaLido.saida.trim() ? mapaLido.saida : 'null'),
      )
      if (!m.ok) throw new Error(`o mapa de funções está inválido: ${m.erros.slice(0, 3).join('; ')}`)
      const pedidas = Array.isArray(a.funcoes) ? a.funcoes.map(String) : []
      const funcoes = (
        pedidas.length ? m.mapa.funcoes.filter((f) => pedidas.includes(f.id)) : m.mapa.funcoes
      ).map((f) => ({ id: f.id, rota: f.rota }))
      if (!funcoes.length) throw new Error('nenhuma função do mapa com esses ids')
      const saida = `provas/explorador-${ctx.execucao.id.slice(0, 8)}`
      const opcoes = {
        endereco: provas.endereco,
        funcoes,
        saida,
        raiz,
        cliques: typeof a.cliques === 'number' ? Math.max(0, Math.min(20, a.cliques)) : 6,
        ...(provas.antesDeAbrir ? { antesDeAbrir: provas.antesDeAbrir } : {}),
      }
      const g1 = await gravaPeloComando(ctx, '.broto/explorador.mjs', await codigoDoExplorador())
      const g2 = await gravaPeloComando(ctx, '.broto/explorador.json', JSON.stringify(opcoes))
      if (g1.codigo !== 0 || g2.codigo !== 0)
        throw new Error('não consegui levar o explorador para a sua pasta')
      const corre =
        '(command -v bun >/dev/null && bun .broto/explorador.mjs .broto/explorador.json || node .broto/explorador.mjs .broto/explorador.json)'
      const passos = [
        provas.construir ? `(cd ${aspas(raiz)} && ${provas.construir}) >/dev/null 2>&1` : '',
        provas.iniciar
          ? `(cd ${aspas(raiz)} && ${provas.iniciar}) >/dev/null 2>&1 & app=$!; sleep 8; ${corre}; kill $app 2>/dev/null; true`
          : corre,
      ].filter(Boolean)
      const r = await rodaNoAgente(ctx, passos.join(' && '), { segundos: 900 })
      const ultima = r.saida.trim().split('\n').at(-1) ?? ''
      let tiros: { funcao: string; tema: string; tela: string; arquivo: string; erros: string[] }[]
      try {
        const lidoJson = JSON.parse(ultima) as typeof tiros | { erro: string }
        if (!Array.isArray(lidoJson)) throw new Error(lidoJson.erro)
        tiros = lidoJson
      } catch (e) {
        throw new Error(`o explorador não terminou: ${(e as Error).message || r.saida.slice(-800)}`)
      }
      const comErro = tiros.filter((t) => t.erros.length)
      const nomes = new Map(m.mapa.funcoes.map((f) => [f.id, f.nome]))
      if (ctx.execucao.tarefaId && ctx.db.tarefa(ctx.execucao.tarefaId))
        for (const t of comErro.slice(0, 6)) {
          const e = await entregaDoArquivo(
            ctx,
            `${saida}/${t.arquivo.split('/').at(-1)}`,
            `${nomes.get(t.funcao) ?? t.funcao} com erro`,
          )
          guardaProva(ctx, {
            tipo: 'imagem',
            titulo: `${nomes.get(t.funcao) ?? t.funcao}: ${t.erros[0]?.slice(0, 80) ?? ''}`,
            entregaId: e.id,
            funcao: t.funcao,
          })
        }
      const funcoesComErro = [...new Set(comErro.map((t) => t.funcao))]
      return [
        `Explorei ${funcoes.length} função(ões): ${tiros.length} prints em ${saida}.`,
        funcoesComErro.length
          ? `${funcoesComErro.length} com erro:\n${funcoesComErro
              .map((f) => {
                const t = comErro.filter((x) => x.funcao === f)
                return `- ${nomes.get(f) ?? f} (${f}), ${t.map((x) => `${x.tela} ${x.tema}`).join(', ')}:\n  ${[...new Set(t.flatMap((x) => x.erros))].slice(0, 5).join('\n  ')}`
              })
              .join(
                '\n',
              )}\nPara cada problema: uma tarefa, preparar_copia, corrigir a causa, verificar_projeto e anexar_prova com o print de antes e depois.`
          : 'Nenhum erro no console nem nos cliques.',
      ].join('\n')
    },
  },
  {
    nome: 'processo_iniciar',
    grupo: 'comandos',
    nivel: 'escrever',
    descricao:
      'Inicia um comando que continua rodando em segundo plano no seu computador: servidor de desenvolvimento ' +
      '(npm run dev), build ou testes demorados, um download grande. Volta na hora com o id; leia a saída com ' +
      'processo_ver e pare com processo_parar. Por padrão você é acordado nesta conversa quando ele terminar, com o ' +
      'código e as últimas linhas: não fique conferindo em loop. Para comandos rápidos, use rodar_comando.',
    parametros: obj(
      {
        comando: str('o comando'),
        nome: str('nome curto, como "dev do site"'),
        avisar_ao_terminar: { type: 'boolean', description: 'acordar você quando terminar; padrão sim' },
        segredos: { type: 'array', items: { type: 'string' }, description: 'nomes de chaves do cofre' },
      },
      ['comando'],
    ),
    risco: () => 'alto',
    titulo: (a) => `Iniciar \`${texto(a.comando).slice(0, 80)}\` em segundo plano`,
    async executa(ctx, a) {
      const comando = texto(a.comando).trim()
      if (!comando) throw new Error('falta o comando')
      const semStash = stashBarrado(comando)
      if (semStash) throw new Error(semStash)
      // pesado em segundo plano também ocupa uma vaga da máquina, até o processo terminar
      const pesado = ehPesado(comando)
      const chave = ctx.maquina?.id ?? 'local'
      const reserva = `proc:${crypto.randomUUID()}`
      if (
        pesado &&
        !(await freio.espera(chave, reserva, ctx.agente.nome, comando, {
          sinal: ctx.sinal,
          maxMs: 5 * 60_000,
        }))
      )
        throw new Error(
          `a máquina está ocupada com comandos pesados (${freio.quemUsa(chave).join('; ') || 'outros agentes'}) e a vaga não abriu em 5 minutos. Nada foi iniciado: tente de novo mais tarde.`,
        )
      const executado = preparaComando(ctx, comando, pesado)
      const { env, segredosUsados, esconde } = await ambienteDoComando(ctx, a)
      const nome = texto(a.nome).trim().slice(0, 80) || undefined
      // o que a saída pode conter de secreto, para mascarar depois de um reinício também
      const marcas = {
        ...(Array.isArray(a.segredos) && a.segredos.length ? { segredos: a.segredos.map(String) } : {}),
        ...(segredosUsados.includes('GitHub do time') ? { github: true } : {}),
      }
      let p: Processo
      try {
        if (ctx.maquina) {
          const m = ctx.maquina
          if (!m.central.ligada(m.id)) throw new Error('a sua máquina está desligada agora')
          p = await m.central.pede<Processo>(m.id, {
            tipo: 'processo',
            agente: ctx.agente.id,
            acao: 'iniciar',
            comando: executado,
            env,
            ...(nome ? { nome } : {}),
            ...marcas,
          })
        } else {
          if (!ctx.processos) throw new Error('processos em segundo plano não estão disponíveis aqui')
          await mkdir(ctx.pasta, { recursive: true })
          p = ctx.processos.inicia({
            agente: ctx.agente.id,
            pasta: ctx.pasta,
            comando: executado,
            ...(nome ? { nome } : {}),
            ...marcas,
            env: ambienteLocal(ctx.pasta, process.env, env),
          })
        }
      } catch (erro) {
        freio.libera(reserva)
        throw erro
      }
      if (pesado) freio.troca(reserva, p.id)
      ocultosDoProcesso.set(p.id, esconde)
      ctx.db.registra({
        workspaceId: ctx.agente.workspaceId,
        tipo: 'comando.processo',
        atorTipo: 'agente',
        atorId: ctx.agente.id,
        resumo: `${ctx.agente.nome} iniciou \`${esconde(comando).slice(0, 80)}\` em segundo plano`,
        dados: {
          execucaoId: ctx.execucao.id,
          processo: p.id,
          comando: esconde(comando).slice(0, 2000),
          segredos: segredosUsados,
          onde: ctx.maquina ? 'maquina' : 'local',
        },
      })
      const avisa = a.avisar_ao_terminar !== false
      if (avisa)
        ctx.db.criaVigia({
          workspaceId: ctx.agente.workspaceId,
          agenteId: ctx.agente.id,
          conversaId: ctx.execucao.conversaId,
          threadId: ctx.execucao.threadId,
          pessoaId: ctx.execucao.pessoaId,
          tipo: 'processo',
          alvo: {
            processo: p.id,
            nome: p.nome,
            ...marcas,
            ...(ctx.maquina ? { maquina: ctx.maquina.id } : {}),
          },
          motivo: `o processo ${p.nome} terminar`,
          proximaEm: Date.now() + 10_000,
          // um servidor de desenvolvimento pode ficar dias no ar: a vigia dura até 7
          expiraEm: Date.now() + 7 * 86_400_000,
        })
      return `Processo ${p.id} (${p.nome}) rodando em segundo plano, pid ${p.pid}.${
        avisa ? ' Você será acordado aqui quando ele terminar.' : ''
      } Veja a saída com processo_ver.`
    },
  },
  {
    nome: 'processo_ver',
    grupo: 'comandos',
    nivel: 'ler',
    descricao:
      'Mostra o estado de um processo em segundo plano (rodando, terminou, parado), o código de saída, as portas ' +
      'que ele anunciou e as últimas linhas da saída. Sem id, lista os seus processos.',
    parametros: obj({
      id: str('o id do processo; vazio lista todos'),
      linhas: { type: 'number', description: 'até 400; padrão 80' },
    }),
    risco: () => 'baixo',
    titulo: (a) => (texto(a.id) ? `Ver o processo ${texto(a.id)}` : 'Listar processos'),
    deFora: () => 'saída de processo',
    async executa(ctx, a) {
      const id = texto(a.id).trim()
      if (!id) {
        const lista = await pedeProcesso<{ processos: Processo[] }>(ctx, { acao: 'listar' }, () => ({
          processos: ctx.processos?.lista(ctx.agente.id, ctx.pasta) ?? [],
        }))
        if (!lista.processos.length) return 'Você não tem processos em segundo plano.'
        return lista.processos
          .slice(-20)
          .reverse()
          .map((p) => `${p.id} · ${p.nome} · ${descreveProcesso(p)}`)
          .join('\n')
      }
      const linhas = Math.max(1, Math.min(Number(a.linhas) || 80, 400))
      const v = await pedeProcesso<VistaProcesso>(ctx, { acao: 'ver', id, linhas }, () => {
        if (!ctx.processos) throw new Error('esse processo não existe')
        return ctx.processos.ve(ctx.agente.id, ctx.pasta, id, linhas)
      })
      const esconde = await mascaraDoProcesso(
        {
          db: ctx.db,
          workspaceId: ctx.agente.workspaceId,
          ...(ctx.cofre ? { cofre: ctx.cofre } : {}),
          ...(ctx.credencialGit ? { credencialGit: ctx.credencialGit } : {}),
        },
        v,
      )
      const saida = esconde ? esconde(v.saida).slice(-LIMITE) : SAIDA_RETIDA
      return `${v.nome} · ${descreveProcesso(v)}${v.portas.length ? ` · portas ${v.portas.join(', ')}` : ''}\n${
        saida || '(sem saída ainda)'
      }`
    },
  },
  {
    nome: 'processo_parar',
    grupo: 'comandos',
    nivel: 'escrever',
    descricao: 'Para um processo em segundo plano seu, com tudo o que ele abriu.',
    parametros: obj({ id: str('o id do processo') }, ['id']),
    risco: () => 'baixo',
    titulo: (a) => `Parar o processo ${texto(a.id)}`,
    async executa(ctx, a) {
      const id = texto(a.id).trim()
      const p = await pedeProcesso<Processo>(ctx, { acao: 'parar', id }, () => {
        if (!ctx.processos) throw new Error('esse processo não existe')
        return ctx.processos.para(ctx.agente.id, ctx.pasta, id)
      })
      freio.libera(id)
      // parado de propósito: ninguém precisa ser acordado por isso
      for (const v of ctx.db.vigiasDoAgente(ctx.agente.id))
        if (v.tipo === 'processo' && v.alvo.processo === id)
          ctx.db.atualizaVigia(v.id, { estado: 'cancelada' })
      return `${p.nome}: ${descreveProcesso(p)}.`
    },
  },
  {
    nome: 'abrir_pagina',
    grupo: 'web',
    nivel: 'ler',
    descricao: 'Abre uma página ou API pública (GET) e devolve o texto.',
    parametros: obj({ url: str('endereço https') }, ['url']),
    risco: () => 'baixo',
    titulo: (a) =>
      `Abrir ${texto(a.url)
        .replace(/^https?:\/\//, '')
        .slice(0, 60)}`,
    deFora: (a) => `página ${texto(a.url).slice(0, 200)}`,
    async executa(ctx, a) {
      const url = texto(a.url)
      if (!/^https?:\/\//.test(url)) throw new Error('use um endereço http ou https')
      const r = await buscaSegura(
        url,
        {
          signal: ctx.sinal
            ? AbortSignal.any([ctx.sinal, AbortSignal.timeout(20_000)])
            : AbortSignal.timeout(20_000),
          headers: { 'user-agent': 'broto.chat' },
        },
        rede(ctx),
      )
      const corpo = await r.text()
      // só o que uma pessoa veria: sem script, style, comentários nem texto escondido
      const html = (r.headers.get('content-type') ?? '').includes('html')
      const limpo = html ? htmlParaTexto(corpo) : corpo
      return `HTTP ${r.status}\n${limpo.slice(0, LIMITE)}${html ? dicaDePaginaVazia(limpo, Boolean(ctx.maquina)) : ''}`
    },
  },
  {
    nome: 'buscar_na_web',
    grupo: 'web',
    nivel: 'ler',
    descricao:
      'Busca na web e devolve os resultados (título, endereço e trecho). Use para fatos atuais, notícias, preços, ' +
      'documentação e qualquer coisa que pode ter mudado; depois abra as páginas que importam com abrir_pagina ' +
      'e cite as fontes com os links.',
    parametros: obj(
      {
        consulta: str('o que buscar, em poucas palavras'),
        quantos: { type: 'number', description: 'de 1 a 10; padrão 8' },
      },
      ['consulta'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Buscar “${texto(a.consulta).slice(0, 80)}”`,
    deFora: (a) => `busca por ${texto(a.consulta).slice(0, 120)}`,
    async executa(ctx, a) {
      const consulta = texto(a.consulta).trim().slice(0, 300)
      if (!consulta) throw new Error('falta o que buscar')
      const r = await buscaNaWeb(consulta, {
        braveKey: ctx.chave?.('BRAVE_API_KEY'),
        searxngUrl: ctx.chave?.('SEARXNG_URL'),
        rede: rede(ctx),
        sinal: ctx.sinal,
        limite: Number(a.quantos) || 8,
      })
      if (!r.achados.length) return `Nada encontrado para “${consulta}” (${r.motor}).`
      return [
        `Resultados para “${consulta}” (${r.motor}):`,
        ...r.achados.map((x, i) => `${i + 1}. ${x.titulo}\n   ${x.url}${x.trecho ? `\n   ${x.trecho}` : ''}`),
      ].join('\n')
    },
  },
  {
    nome: 'mostrar_imagens',
    grupo: 'web',
    nivel: 'ler',
    descricao:
      'Mostra na conversa imagens da web de que você está falando (um produto, um lugar, um gráfico), pelo ' +
      'endereço https de cada imagem, até 6 por vez. Elas são copiadas para a sua pasta e aparecem na resposta; ' +
      'imagem em Markdown (![](…)) não aparece. Cite o site de onde veio.',
    parametros: obj(
      {
        imagens: {
          type: 'array',
          description: 'até 6',
          items: {
            type: 'object',
            properties: { url: { type: 'string' }, titulo: { type: 'string' } },
            required: ['url'],
          },
        },
      },
      ['imagens'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Mostrar ${Array.isArray(a.imagens) ? a.imagens.length : 0} imagem(ns)`,
    async executa(ctx, a) {
      const pedidas = (Array.isArray(a.imagens) ? a.imagens : []).slice(0, 6) as {
        url?: unknown
        titulo?: unknown
      }[]
      if (!pedidas.length) throw new Error('mande ao menos uma imagem')
      const ja = mostradas.get(ctx.execucao.id) ?? 0
      if (ja >= 10) return 'Você já mostrou 10 imagens nesta tarefa; passe os próximos como links.'
      const linhas: string[] = []
      let feitas = 0
      for (const p of pedidas.slice(0, 10 - ja)) {
        const url = texto(p.url).trim()
        try {
          const { dados, formato } = await baixaImagem(url, rede(ctx), ctx.sinal)
          const nome = new Bun.CryptoHasher('sha256').update(dados).digest('hex').slice(0, 12)
          const caminho = `imagens-da-web/${nome}.${formato}`
          await mkdir(join(ctx.pasta, 'imagens-da-web'), { recursive: true })
          await writeFile(join(ctx.pasta, caminho), dados)
          const site = new URL(url).hostname.replace(/^www\./, '')
          const e = ctx.db.criaEntrega({
            workspaceId: ctx.agente.workspaceId,
            agenteId: ctx.agente.id,
            execucaoId: ctx.execucao.id,
            titulo: texto(p.titulo).trim().slice(0, 120) || `Imagem de ${site}`,
            formato,
            caminho,
            tamanho: dados.length,
          })
          ctx.partes.push({ tipo: 'entrega', entregaId: e.id, titulo: e.titulo, formato, resumo: site })
          ctx.avisa({ tipo: 'entrega', entrega: e })
          feitas++
          linhas.push(`ok: ${url}`)
        } catch (x) {
          linhas.push(`não mostrei ${url}: ${(x as Error).message} (passe como link)`)
        }
      }
      mostradas.set(ctx.execucao.id, ja + feitas)
      if (mostradas.size > 2000) mostradas.delete(mostradas.keys().next().value as string)
      return `${feitas} imagem(ns) na resposta.\n${linhas.join('\n')}`
    },
  },
  {
    nome: 'chamar_api',
    grupo: 'web',
    nivel: 'escrever',
    descricao: 'Envia dados para uma API (POST, PUT, PATCH ou DELETE).',
    parametros: obj(
      {
        url: str('endereço https'),
        metodo: str('POST, PUT, PATCH ou DELETE'),
        corpo: str('corpo JSON, opcional'),
      },
      ['url', 'metodo'],
    ),
    risco: () => 'medio',
    titulo: (a) =>
      `${texto(a.metodo, 'POST').toUpperCase()} ${texto(a.url)
        .replace(/^https?:\/\//, '')
        .slice(0, 60)}`,
    deFora: (a) => `API ${texto(a.url).slice(0, 200)}`,
    async executa(ctx, a) {
      const metodo = texto(a.metodo, 'POST').toUpperCase()
      if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(metodo)) throw new Error('método inválido')
      const r = await buscaSegura(
        texto(a.url),
        {
          method: metodo,
          headers: { 'content-type': 'application/json' },
          ...(a.corpo ? { body: texto(a.corpo) } : {}),
          signal: ctx.sinal
            ? AbortSignal.any([ctx.sinal, AbortSignal.timeout(20_000)])
            : AbortSignal.timeout(20_000),
        },
        rede(ctx),
      )
      return `HTTP ${r.status}\n${(await r.text()).slice(0, 4000)}`
    },
  },
  {
    nome: 'criar_tarefa',
    grupo: 'tarefas',
    nivel: 'escrever',
    descricao: 'Cria uma tarefa no quadro do time, opcionalmente para um agente pelo nome.',
    parametros: obj(
      { titulo: str('título curto'), descricao: str('detalhes'), agente: str('nome do agente, opcional') },
      ['titulo'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Criar tarefa "${texto(a.titulo).slice(0, 60)}"`,
    async executa(ctx, a) {
      const alvo = a.agente ? ctx.db.agentePorNome(ctx.agente.workspaceId, texto(a.agente)) : null
      const t = ctx.db.criaTarefa({
        workspaceId: ctx.agente.workspaceId,
        titulo: texto(a.titulo),
        descricao: texto(a.descricao),
        agenteId: alvo?.id ?? null,
        conversaId: ctx.execucao.conversaId,
      })
      ctx.avisa({ tipo: 'tarefa', tarefa: t })
      return `Tarefa #${t.numero} criada${alvo ? ` para ${alvo.nome}` : ''}.`
    },
  },
  {
    nome: 'comentar_tarefa',
    grupo: 'tarefas',
    nivel: 'escrever',
    descricao: 'Deixa um comentário numa tarefa do quadro (pelo número), para quem acompanha.',
    parametros: obj(
      { numero: { type: 'number', description: 'número da tarefa' }, texto: str('o comentário') },
      ['numero', 'texto'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Comentar na tarefa #${Number(a.numero)}`,
    async executa(ctx, a) {
      const t = quadroDe(ctx, true).find((x) => x.numero === Number(a.numero))
      if (!t) throw new Error(`não há tarefa #${Number(a.numero)} que você possa ver`)
      const x = ctx.db.comentaTarefa(t.id, {
        autorTipo: 'agente',
        autorId: ctx.agente.id,
        texto: texto(a.texto),
      })
      if (x) ctx.avisa({ tipo: 'tarefa', tarefa: x })
      return `Comentei na tarefa #${t.numero}.`
    },
  },
  {
    nome: 'ver_quadro',
    grupo: 'tarefas',
    nivel: 'ler',
    descricao:
      'Lista as tarefas do quadro do time: número, estado, título, dono, prioridade, prazo e plano. Filtre por estado, por dono ou por palavras. ' +
      'Use antes de dizer quem cuida de quê, de distribuir trabalho ou de começar algo que talvez já tenha dono.',
    parametros: obj({
      estado: str('a_fazer, fazendo, revisao ou feita; opcional'),
      dono: str('nome do agente, "eu" ou "ninguém"; opcional'),
      busca: str('palavras no título ou na descrição; opcional'),
      arquivadas: { type: 'boolean', description: 'incluir as arquivadas' },
    }),
    risco: () => 'baixo',
    titulo: () => 'Ver o quadro de tarefas',
    async executa(ctx, a) {
      const fuso = fusoDe(ctx)
      const nomes = new Map(ctx.db.agentes(ctx.agente.workspaceId).map((x) => [x.id, x.nome]))
      const estado = texto(a.estado).trim()
      if (estado && !ESTADOS_TAREFA[estado]) throw new Error('estado é a_fazer, fazendo, revisao ou feita')
      const dono = texto(a.dono).trim().toLowerCase()
      const busca = texto(a.busca).trim().toLowerCase()
      const semDono = ['ninguém', 'ninguem', 'sem dono', 'nenhum'].includes(dono)
      const todas = quadroDe(ctx, a.arquivadas === true)
      const lista = todas
        .filter((t) => !estado || t.estado === estado)
        .filter((t) =>
          !dono
            ? true
            : semDono
              ? !t.agenteId
              : dono === 'eu'
                ? t.agenteId === ctx.agente.id
                : (nomes.get(t.agenteId ?? '') ?? '').toLowerCase() === dono,
        )
        .filter((t) => !busca || `${t.titulo}\n${t.descricao}`.toLowerCase().includes(busca))
        .sort(
          (x, y) =>
            ORDEM_ESTADO.indexOf(x.estado) - ORDEM_ESTADO.indexOf(y.estado) ||
            ORDEM_PRIORIDADE.indexOf(x.prioridade) - ORDEM_PRIORIDADE.indexOf(y.prioridade) ||
            x.numero - y.numero,
        )
      if (!lista.length)
        return todas.length
          ? 'Nenhuma tarefa com esse filtro.'
          : 'O quadro não tem tarefas que você possa ver.'
      const MAX = 60
      const linhas = lista
        .slice(0, MAX)
        .map((t) => `- ${linhaDoQuadro(t, t.agenteId ? (nomes.get(t.agenteId) ?? '?') : 'ninguém', fuso)}`)
      return [
        `${lista.length} tarefa${lista.length === 1 ? '' : 's'}${lista.length > MAX ? ` (mostrando ${MAX}; filtre para ver o resto)` : ''}:`,
        ...linhas,
        'Detalhes de uma tarefa (descrição, plano, diário e comentários): ler_tarefa com o número.',
      ].join('\n')
    },
  },
  {
    nome: 'ler_tarefa',
    grupo: 'tarefas',
    nivel: 'ler',
    descricao:
      'Lê uma tarefa do quadro pelo número: descrição, dono, quem criou, plano, diário, provas e os últimos comentários.',
    parametros: obj({ numero: { type: 'number', description: 'número da tarefa' } }, ['numero']),
    risco: () => 'baixo',
    titulo: (a) => `Ler a tarefa #${Number(a.numero)}`,
    async executa(ctx, a) {
      const t = quadroDe(ctx, true).find((x) => x.numero === Number(a.numero))
      if (!t) throw new Error(`não há tarefa #${Number(a.numero)} que você possa ver`)
      const fuso = fusoDe(ctx)
      const quem = (tipo: string, id: Id | null) =>
        (id && (tipo === 'agente' ? ctx.db.agente(id)?.nome : ctx.db.pessoa(id)?.nome)) || '?'
      const dono = t.agenteId ? quem('agente', t.agenteId) : 'ninguém'
      const criou = t.criadaPor
        ? (ctx.db.pessoa(t.criadaPor)?.nome ?? ctx.db.agente(t.criadaPor)?.nome ?? '?')
        : '?'
      return [
        linhaDoQuadro(t, dono, fuso),
        `Criada por ${criou} em ${dataHoraNoFuso(t.criadoEm, fuso)}; mudou por último em ${dataHoraNoFuso(t.atualizadoEm, fuso)}.`,
        t.descricao.trim() ? `Descrição:\n${t.descricao.trim().slice(0, 3000)}` : 'Sem descrição.',
        t.plano.length
          ? `Plano:\n${t.plano.map((i) => `- [${i.feito ? 'x' : ' '}] ${i.texto}${i.verificacao ? ` (conferido: ${i.verificacao.slice(0, 160)})` : ''}`).join('\n')}`
          : '',
        t.progresso.length
          ? `Diário (os últimos):\n${t.progresso
              .slice(-5)
              .map((p) => `- ${dataHoraNoFuso(p.em, fuso)}: ${p.texto.slice(0, 400)}`)
              .join('\n')}`
          : '',
        t.provas.length
          ? `Provas: ${t.provas
              .map((p) => p.titulo)
              .join('; ')
              .slice(0, 600)}`
          : '',
        t.comentarios.length
          ? `Comentários (os últimos):\n${t.comentarios
              .slice(-10)
              .map(
                (c) =>
                  `- ${dataHoraNoFuso(c.em, fuso)}, ${quem(c.autorTipo, c.autorId)}: ${c.texto.slice(0, 500)}`,
              )
              .join('\n')}`
          : 'Sem comentários.',
      ]
        .filter(Boolean)
        .join('\n\n')
    },
  },
  {
    nome: 'mover_tarefa',
    grupo: 'tarefas',
    nivel: 'escrever',
    categoria: 'tarefas',
    descricao:
      'Muda uma tarefa do quadro pelo número: o estado (a_fazer, fazendo, revisao, feita), o dono (nome do agente, ou "ninguém"), a prioridade (baixa, normal, alta) ' +
      'ou arquiva (tira do quadro; nada se apaga). Diga o motivo: ele vira comentário na tarefa. Não começa o trabalho de ninguém: para isso, chame o dono.',
    parametros: obj(
      {
        numero: { type: 'number', description: 'número da tarefa' },
        estado: str('a_fazer, fazendo, revisao ou feita; opcional'),
        dono: str('nome do agente, ou "ninguém"; opcional'),
        prioridade: str('baixa, normal ou alta; opcional'),
        arquivar: { type: 'boolean', description: 'tirar do quadro (fica nas arquivadas)' },
        motivo: str('por que muda, em uma frase'),
      },
      ['numero', 'motivo'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Mudar a tarefa #${Number(a.numero)}`,
    async executa(ctx, a) {
      const t = quadroDe(ctx, true).find((x) => x.numero === Number(a.numero))
      if (!t) throw new Error(`não há tarefa #${Number(a.numero)} que você possa ver`)
      const motivo = texto(a.motivo).trim()
      if (!motivo) throw new Error('diga o motivo da mudança')
      const muda: Partial<Pick<Tarefa, 'estado' | 'agenteId' | 'prioridade' | 'arquivada'>> = {}
      const feito: string[] = []
      const estado = texto(a.estado).trim()
      if (estado) {
        if (!ESTADOS_TAREFA[estado]) throw new Error('estado é a_fazer, fazendo, revisao ou feita')
        if (estado !== t.estado) {
          muda.estado = estado as Tarefa['estado']
          feito.push(`estado: ${ESTADOS_TAREFA[t.estado]} → ${ESTADOS_TAREFA[estado]}`)
        }
      }
      const dono = texto(a.dono).trim()
      if (dono) {
        const ninguem = ['ninguém', 'ninguem', 'sem dono', 'nenhum'].includes(dono.toLowerCase())
        const alvo = ninguem ? null : ctx.db.agentePorNome(ctx.agente.workspaceId, dono)
        if (!ninguem && (!alvo || alvo.arquivado)) throw new Error(`não há agente chamado ${dono}`)
        const novo = alvo?.id ?? null
        if (novo !== t.agenteId) {
          muda.agenteId = novo
          const antes = t.agenteId ? (ctx.db.agente(t.agenteId)?.nome ?? '?') : 'ninguém'
          feito.push(`dono: ${antes} → ${alvo?.nome ?? 'ninguém'}`)
        }
      }
      const prioridade = texto(a.prioridade).trim()
      if (prioridade) {
        if (!ORDEM_PRIORIDADE.includes(prioridade)) throw new Error('prioridade é baixa, normal ou alta')
        if (prioridade !== t.prioridade) {
          muda.prioridade = prioridade as Tarefa['prioridade']
          feito.push(`prioridade: ${t.prioridade} → ${prioridade}`)
        }
      }
      if (a.arquivar === true && !t.arquivada) {
        muda.arquivada = true
        feito.push('arquivada')
      }
      if (!feito.length) return `A tarefa #${t.numero} já estava assim; nada mudou.`
      ctx.db.atualizaTarefa(t.id, muda)
      const x = ctx.db.comentaTarefa(t.id, {
        autorTipo: 'agente',
        autorId: ctx.agente.id,
        texto: `${feito.join('; ')}. Motivo: ${motivo.slice(0, 300)}`,
      })
      if (x) ctx.avisa({ tipo: 'tarefa', tarefa: x })
      return `Tarefa #${t.numero}: ${feito.join('; ')}.`
    },
  },
  {
    nome: 'planejar',
    grupo: 'tarefas',
    nivel: 'escrever',
    categoria: 'tarefas',
    descricao:
      'Numa tarefa longa, escreve o plano: itens pequenos e verificáveis, na ordem. Fica salvo na tarefa, e a próxima sessão retoma dele. ' +
      'Um plano já começado não é trocado: use substituir=true só se a pessoa mudou o pedido.',
    parametros: obj(
      {
        itens: { type: 'array', items: { type: 'string' }, description: 'os itens, do primeiro ao último' },
        substituir: { type: 'boolean', description: 'trocar um plano que já existe' },
        ...TAREFA_PELO_NUMERO,
      },
      ['itens'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Planejar ${Array.isArray(a.itens) ? a.itens.length : 0} itens`,
    async executa(ctx, a) {
      const t = tarefaDa(ctx, a)
      const itens = (Array.isArray(a.itens) ? a.itens : [])
        .map((x) => texto(x).trim())
        .filter(Boolean)
        .slice(0, 40)
      if (!itens.length) throw new Error('mande ao menos um item')
      if (t.plano.length && a.substituir !== true)
        throw new Error(
          'esta tarefa já tem plano; siga com marcar_item, ou use substituir=true se o pedido mudou',
        )
      const x = ctx.db.atualizaTarefa(t.id, {
        plano: itens.map((texto, i) => ({
          id: String(i + 1),
          texto: texto.slice(0, 300),
          feito: false,
          verificacao: '',
        })),
      })
      if (x) ctx.avisa({ tipo: 'tarefa', tarefa: x })
      return `Plano salvo com ${itens.length} itens. Trabalhe num item por vez.`
    },
  },
  {
    nome: 'marcar_item',
    grupo: 'tarefas',
    nivel: 'escrever',
    categoria: 'tarefas',
    descricao:
      'Marca um item do plano como feito. Só marque depois de conferir que funciona de verdade (rodou, abriu, o teste passou), e diga como conferiu.',
    parametros: obj(
      {
        numero: { type: 'number', description: 'número do item no plano' },
        verificacao: str('como você conferiu que ficou pronto'),
        ...TAREFA_PELO_NUMERO,
      },
      ['numero', 'verificacao'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Concluir o item ${Number(a.numero)}`,
    async executa(ctx, a) {
      const t = tarefaDa(ctx, a)
      const id = String(Number(a.numero))
      const item = t.plano.find((i) => i.id === id)
      if (!item) throw new Error(`o plano não tem item ${id}`)
      const verificacao = texto(a.verificacao).trim()
      if (verificacao.length < 8) throw new Error('diga como conferiu que o item ficou pronto')
      const plano = t.plano.map((i) =>
        i.id === id ? { ...i, feito: true, verificacao: verificacao.slice(0, 500) } : i,
      )
      const x = ctx.db.atualizaTarefa(t.id, { plano })
      if (x) ctx.avisa({ tipo: 'tarefa', tarefa: x })
      const falta = plano.filter((i) => !i.feito)
      return falta.length
        ? `Feito. Próximo: ${falta[0]?.id}. ${falta[0]?.texto}`
        : 'Feito. Todos os itens do plano estão prontos.'
    },
  },
  {
    nome: 'anexar_prova',
    grupo: 'tarefas',
    nivel: 'escrever',
    categoria: 'tarefas',
    descricao:
      'Anexa à tarefa uma prova de que funciona, para a revisão olhar antes do código. Mande uma das três: ' +
      'caminho de um print ou vídeo da tela rodando (png, jpg, webp, gif, webm, mp4) na sua pasta; ' +
      'estados, o diagrama do ponto de vista de quem usa, uma transição por linha ("Lista vazia -> Com itens: adicionar"); ' +
      'ou saida, o resultado de um teste ou comando. Diga em funcao qual função do mapa de funções a prova mostra, se o projeto tiver mapa. ' +
      'Antes de pôr a tarefa em revisão, anexe ao menos uma prova.',
    parametros: obj(
      {
        titulo: str('o que a prova mostra, curto'),
        caminho: str('print ou vídeo na sua pasta'),
        estados: str('transições, uma por linha: origem -> destino: ação'),
        saida: str('saída de teste ou comando'),
        funcao: str('id da função no mapa de funções'),
        ...TAREFA_PELO_NUMERO,
      },
      ['titulo'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Anexar a prova ${texto(a.titulo).slice(0, 60)}`,
    async executa(ctx, a) {
      const titulo = texto(a.titulo).trim().slice(0, 120)
      if (!titulo) throw new Error('diga o que a prova mostra')
      const funcao = texto(a.funcao).trim().slice(0, 60) || undefined
      const dadas = ['caminho', 'estados', 'saida'].filter((k) => texto(a[k]).trim())
      if (dadas.length !== 1) throw new Error('mande uma só: caminho, estados ou saida')
      tarefaDa(ctx, a)
      let t: ReturnType<typeof guardaProva>
      if (texto(a.caminho).trim()) {
        const caminho = texto(a.caminho).trim()
        const formato = extname(caminho).slice(1).toLowerCase()
        const video = FORMATOS_DE_VIDEO.has(formato)
        if (!video && !TIPOS_DE_IMAGEM[`.${formato}`])
          throw new Error('a prova em arquivo é um print (png, jpg, webp, gif) ou um vídeo (webm, mp4, mov)')
        const e = await entregaDoArquivo(ctx, caminho, titulo)
        t = guardaProva(
          ctx,
          {
            tipo: video ? 'video' : 'imagem',
            titulo,
            entregaId: e.id,
            ...(funcao ? { funcao } : {}),
          },
          a,
        )
      } else if (texto(a.estados).trim()) {
        const { transicoes, erros } = leEstados(texto(a.estados))
        if (erros.length) throw new Error(erros.slice(0, 3).join('; '))
        if (transicoes.length < 2)
          throw new Error('um diagrama de estados precisa de ao menos duas transições')
        t = guardaProva(
          ctx,
          {
            tipo: 'estados',
            titulo,
            texto: transicoes
              .map((x) => `${x.de} -> ${x.para}${x.acao ? `: ${x.acao}` : ''}`)
              .join('\n')
              .slice(0, 4000),
            ...(funcao ? { funcao } : {}),
          },
          a,
        )
      } else {
        t = guardaProva(
          ctx,
          {
            tipo: 'saida',
            titulo,
            texto: texto(a.saida).slice(-4000),
            ...(funcao ? { funcao } : {}),
          },
          a,
        )
      }
      return `Prova anexada à tarefa #${t.numero}: ${titulo}. A tarefa tem ${t.provas.length} prova(s).`
    },
  },
  {
    nome: 'registrar_progresso',
    grupo: 'tarefas',
    nivel: 'escrever',
    categoria: 'tarefas',
    descricao:
      'Escreve no diário da tarefa o que foi feito e o que vem depois. Faça antes de terminar uma sessão: a próxima começa lendo isto, sem o resto da conversa.',
    parametros: obj(
      {
        texto: str('o que ficou feito, o que falta, o que a próxima sessão precisa saber'),
        ...TAREFA_PELO_NUMERO,
      },
      ['texto'],
    ),
    risco: () => 'baixo',
    titulo: () => 'Registrar progresso',
    async executa(ctx, a) {
      const t = tarefaDa(ctx, a)
      const linha = texto(a.texto).trim().slice(0, 1500)
      if (!linha) throw new Error('nada para registrar')
      const x = ctx.db.atualizaTarefa(t.id, { progresso: [...t.progresso, { em: Date.now(), texto: linha }] })
      if (x) ctx.avisa({ tipo: 'tarefa', tarefa: x })
      return 'Registrado.'
    },
  },
  {
    nome: 'agendar_retorno',
    grupo: 'tarefas',
    nivel: 'escrever',
    descricao:
      'Marca um retorno: você volta a trabalhar neste assunto daqui a alguns minutos, nesta mesma conversa.',
    parametros: obj(
      {
        em_minutos: { type: 'number', description: 'daqui a quantos minutos' },
        motivo: str('o que fazer na volta'),
      },
      ['em_minutos', 'motivo'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Marcar retorno em ${Number(a.em_minutos) || 60} min`,
    async executa(ctx, a) {
      const minutos = Math.max(1, Math.min(60 * 24 * 30, Number(a.em_minutos) || 60))
      const quando = Date.now() + minutos * 60_000
      const r = ctx.db.criaRotina({
        workspaceId: ctx.agente.workspaceId,
        agenteId: ctx.agente.id,
        nome: `Retorno: ${texto(a.motivo).slice(0, 60)}`,
        quando: 'uma vez',
        instrucao: `${texto(a.motivo)}${daTarefa(ctx.db, ctx.execucao.tarefaId)}`,
        conversaId: ctx.execucao.conversaId,
        proximaEm: quando,
      })
      ctx.avisa({ tipo: 'rotina', rotina: r })
      const hora = quandoNoFuso(quando, fusoDe(ctx))
      return `Volto ${hora.includes('às') ? hora : `às ${hora}`} (fuso ${fusoDe(ctx)}).`
    },
  },
  {
    nome: 'voltar_quando',
    grupo: 'tarefas',
    nivel: 'escrever',
    descricao:
      'Marca para você voltar a esta conversa quando algo acontecer, sem ficar conferindo em loop. ' +
      '"pagina": confere uma página de tempos em tempos e volta quando um texto aparecer, sumir ou quando ela ' +
      'mudar (um deploy no ar, um status, um preço). "link": cria um endereço único que, quando alguém ou um ' +
      'sistema chamar (webhook de CI, de pagamento, de formulário), te acorda aqui com o que chegou. Para voltar ' +
      'num horário, use agendar_retorno; para o fim de um processo seu, processo_iniciar já avisa.',
    parametros: obj(
      {
        tipo: { type: 'string', enum: ['pagina', 'link'], description: 'o que vigiar' },
        motivo: str('o que fazer quando acontecer'),
        url: str('pagina: o endereço https'),
        condicao: {
          type: 'string',
          enum: ['aparecer', 'sumir', 'mudar'],
          description: 'pagina: voltar quando o texto aparecer, sumir, ou quando a página mudar',
        },
        texto: str('pagina: o texto procurado (para aparecer ou sumir)'),
        a_cada_minutos: {
          type: 'number',
          description: 'pagina: de quanto em quanto tempo conferir; mínimo 5, padrão 15',
        },
        repetir: {
          type: 'boolean',
          description: 'link: acordar a cada chamada até o prazo, não só na primeira',
        },
        prazo_horas: { type: 'number', description: 'até quando vigiar; padrão 72, máximo 720 (30 dias)' },
      },
      ['tipo', 'motivo'],
    ),
    risco: () => 'baixo',
    titulo: (a) =>
      texto(a.tipo) === 'link'
        ? 'Criar um link de retorno'
        : `Voltar ${descreveCondicao({ condicao: (texto(a.condicao) || 'mudar') as CondicaoPagina, texto: texto(a.texto) })} em ${texto(
            a.url,
          )
            .replace(/^https?:\/\//, '')
            .slice(0, 50)}`,
    async executa(ctx, a) {
      const motivo = texto(a.motivo).trim().slice(0, 500)
      if (!motivo) throw new Error('diga o que fazer quando acontecer')
      if (!ctx.execucao.conversaId) throw new Error('este trabalho não está numa conversa para onde voltar')
      const ativas = ctx.db.vigiasDoAgente(ctx.agente.id, true).filter((v) => v.tipo !== 'processo')
      if (ativas.length >= MAX_VIGIAS)
        throw new Error(`você já tem ${MAX_VIGIAS} vigias ativas; cancele alguma com cancelar_vigia`)
      const horas = Math.max(1, Math.min(720, Number(a.prazo_horas) || 72))
      const base = {
        workspaceId: ctx.agente.workspaceId,
        agenteId: ctx.agente.id,
        conversaId: ctx.execucao.conversaId,
        threadId: ctx.execucao.threadId,
        pessoaId: ctx.execucao.pessoaId,
        motivo,
        expiraEm: Date.now() + horas * 3_600_000,
      }
      const prazo = dataHoraNoFuso(base.expiraEm, fusoDe(ctx))
      if (texto(a.tipo) === 'link') {
        if (!ctx.urlPublica) throw new Error('este servidor não tem endereço público para receber chamadas')
        const g = novoGancho()
        ctx.db.criaVigia({
          ...base,
          tipo: 'gancho',
          alvo: { repetir: a.repetir === true, chamadas: 0 },
          proximaEm: base.expiraEm,
          tokenHash: g.hash,
        })
        return (
          `Link de retorno (vale até ${prazo}${a.repetir === true ? ', acorda a cada chamada' : ', acorda na primeira chamada'}):\n` +
          `${ctx.urlPublica.replace(/\/$/, '')}/api/gancho/${g.token}\n` +
          'Aceita GET ou POST; o corpo (até 16 KB) chega para você. Passe o link para quem vai chamar; ele não aparece de novo.'
        )
      }
      const url = texto(a.url).trim()
      if (!/^https?:\/\//.test(url)) throw new Error('use um endereço http ou https')
      const condicao = (texto(a.condicao) || (texto(a.texto) ? 'aparecer' : 'mudar')) as CondicaoPagina
      if (!['aparecer', 'sumir', 'mudar'].includes(condicao))
        throw new Error('condição: aparecer, sumir ou mudar')
      const procura = texto(a.texto).trim().slice(0, 300)
      if (condicao !== 'mudar' && !procura) throw new Error('diga o texto que deve aparecer ou sumir')
      const aCada = Math.max(MIN_MINUTOS_PAGINA, Math.min(1440, Number(a.a_cada_minutos) || 15))
      const alvo: AlvoPagina = { url, condicao, aCada, ...(procura ? { texto: procura } : {}) }
      // a primeira leitura confere o endereço e a lista de sites agora, não daqui a 15 minutos
      const leitura = await lePagina(url, rede(ctx), ctx.sinal)
      if (condicao === 'mudar') alvo.hash = leitura.hash
      else if (condicaoAtendida(alvo, leitura))
        return `Já ${condicao === 'aparecer' ? 'aparece' : 'não aparece'} "${procura}" na página agora; não criei a vigia.`
      const v = ctx.db.criaVigia({
        ...base,
        tipo: 'pagina',
        alvo: { ...alvo },
        proximaEm: Date.now() + aCada * 60_000,
      })
      return `Vigia ${v.id}: confiro a página a cada ${aCada} min e volto aqui ${descreveCondicao(alvo)}. Vale até ${prazo}.`
    },
  },
  {
    nome: 'ver_vigias',
    grupo: 'tarefas',
    nivel: 'ler',
    descricao: 'Lista as suas vigias ativas (páginas, links de retorno e processos), com o id e o prazo.',
    parametros: obj({}),
    risco: () => 'baixo',
    titulo: () => 'Ver vigias',
    async executa(ctx) {
      const lista = ctx.db.vigiasDoAgente(ctx.agente.id, true)
      if (!lista.length) return 'Você não tem vigias ativas.'
      return lista
        .map((v) => {
          const o =
            v.tipo === 'pagina'
              ? `página ${String(v.alvo.url)} ${descreveCondicao(v.alvo as unknown as AlvoPagina)}`
              : v.tipo === 'gancho'
                ? `link de retorno (${Number(v.alvo.chamadas) || 0} chamadas)`
                : `processo ${String(v.alvo.nome ?? v.alvo.processo)}`
          const ate = dataHoraNoFuso(v.expiraEm, fusoDe(ctx))
          return `${v.id} · ${o} · até ${ate} · ${v.motivo.slice(0, 120)}`
        })
        .join('\n')
    },
  },
  {
    nome: 'cancelar_vigia',
    grupo: 'tarefas',
    nivel: 'escrever',
    descricao:
      'Cancela uma vigia sua pelo id (de ver_vigias). Um link de retorno cancelado deixa de funcionar.',
    parametros: obj({ id: str('o id da vigia') }, ['id']),
    risco: () => 'baixo',
    titulo: (a) => `Cancelar a vigia ${texto(a.id)}`,
    async executa(ctx, a) {
      const v = ctx.db.vigia(texto(a.id).trim())
      if (!v || v.agenteId !== ctx.agente.id) throw new Error('essa vigia não existe')
      if (v.estado !== 'ativa') return `Essa vigia já está ${v.estado}.`
      ctx.db.atualizaVigia(v.id, { estado: 'cancelada' })
      return 'Cancelada.'
    },
  },
  {
    nome: 'trabalhar_em_segundo_plano',
    grupo: 'tarefas',
    nivel: 'escrever',
    descricao:
      'Passa um trabalho longo para você mesmo, em segundo plano: investigar logs, montar ou consertar um projeto, ' +
      'revisar muita coisa, qualquer coisa de mais que alguns passos. A conversa fica livre (você responde ' +
      'outras mensagens enquanto isso) e o relatório do trabalho chega aqui quando ele terminar. Depois de ' +
      'chamar, diga numa linha o que vai fazer e termine a sua vez; não confira o andamento em loop.',
    parametros: obj(
      {
        titulo: str('nome curto do trabalho, como "revisar os erros de ontem"'),
        pedido: str('o que fazer, com o que importa da conversa e o que deve voltar no relatório'),
      },
      ['titulo', 'pedido'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Trabalhar em segundo plano: ${texto(a.titulo).slice(0, 60)}`,
    async executa(ctx, a) {
      if (ctx.execucao.segundoPlano)
        throw new Error('você já está num trabalho em segundo plano: faça aqui mesmo')
      if (!ctx.execucao.conversaId) throw new Error('este trabalho não está numa conversa para onde voltar')
      const titulo = texto(a.titulo).trim().replace(/\s+/g, ' ').slice(0, 80)
      const pedido = texto(a.pedido).trim().slice(0, 8000)
      if (!titulo || !pedido) throw new Error('diga o título e o que fazer')
      const ativos = ctx.db
        .trabalhosDoAgente(ctx.agente.id, 20)
        .filter((x) => ['na_fila', 'rodando', 'esperando'].includes(x.estado))
      if (ativos.length >= MAX_TRABALHOS)
        throw new Error(
          `você já tem ${ativos.length} trabalhos em segundo plano andando; espere um terminar ou pare um com parar_trabalho`,
        )
      const x = ctx.db.criaExecucao({
        workspaceId: ctx.agente.workspaceId,
        agenteId: ctx.agente.id,
        conversaId: ctx.execucao.conversaId,
        threadId: ctx.execucao.threadId,
        pessoaId: ctx.execucao.pessoaId,
        // o trabalho de uma tarefa continua dela: o plano anda e o fim volta para a tarefa
        tarefaId: ctx.execucao.tarefaId,
        titulo: `Segundo plano: ${titulo}`,
        segundoPlano: true,
        pedido:
          `Trabalho em segundo plano: "${titulo}".\n${pedido}\n\n` +
          'Você está em segundo plano: a conversa segue sem você e quem pediu está fazendo outras coisas. ' +
          'Vá até o fim sem pedir confirmação a cada passo. Termine com o relatório, que é a sua resposta na ' +
          'conversa: o que encontrou, o que fez e o que falta.',
      })
      ctx.db.registra({
        workspaceId: ctx.agente.workspaceId,
        tipo: 'trabalho.iniciou',
        atorTipo: 'agente',
        atorId: ctx.agente.id,
        resumo: `${ctx.agente.nome} começou em segundo plano: ${titulo}`,
        dados: { execucaoId: x.id, origem: ctx.execucao.id },
      })
      ctx.enfileira(x)
      return `Trabalho ${x.id} começou em segundo plano. O relatório chega nesta conversa quando terminar; diga em uma linha o que vai fazer e encerre a sua vez.`
    },
  },
  {
    nome: 'ver_trabalhos',
    grupo: 'tarefas',
    nivel: 'ler',
    descricao: 'Lista os seus trabalhos em segundo plano mais recentes, com o id e o estado.',
    parametros: obj({}),
    risco: () => 'baixo',
    titulo: () => 'Ver trabalhos em segundo plano',
    async executa(ctx) {
      const lista = ctx.db.trabalhosDoAgente(ctx.agente.id, 10)
      if (!lista.length) return 'Você não tem trabalhos em segundo plano.'
      return lista
        .map(
          (x) =>
            `${x.id} · ${x.titulo.replace(/^Segundo plano: /, '')} · ${ESTADO_DO_TRABALHO[x.estado] ?? x.estado}`,
        )
        .join('\n')
    },
  },
  {
    nome: 'parar_trabalho',
    grupo: 'tarefas',
    nivel: 'escrever',
    descricao: 'Para um trabalho seu em segundo plano pelo id (de ver_trabalhos).',
    parametros: obj({ id: str('o id do trabalho') }, ['id']),
    risco: () => 'baixo',
    titulo: (a) => `Parar o trabalho ${texto(a.id)}`,
    async executa(ctx, a) {
      const x = ctx.db.execucao(texto(a.id).trim())
      if (!x || x.agenteId !== ctx.agente.id || !x.segundoPlano) throw new Error('esse trabalho não existe')
      if (x.id === ctx.execucao.id)
        throw new Error('para terminar este trabalho, só responda com o relatório')
      if (['pronta', 'falhou', 'parada'].includes(x.estado)) return `Esse trabalho já terminou (${x.estado}).`
      if (!ctx.paraTrabalho) throw new Error('não dá para parar daqui')
      ctx.paraTrabalho(x.id)
      return 'Parado.'
    },
  },
  {
    nome: 'buscar_na_conversa',
    grupo: 'conversas',
    nivel: 'ler',
    categoria: 'conhecimento',
    descricao:
      'Procura nesta conversa mensagens antigas que contêm as palavras dadas: o que alguém disse, decidiu ou pediu antes.',
    parametros: obj({ palavras: str('palavras que a mensagem deve conter') }, ['palavras']),
    risco: () => 'baixo',
    titulo: (a) => `Procurar "${texto(a.palavras)}" na conversa`,
    async executa(ctx, a) {
      if (!ctx.execucao.conversaId) return 'Este trabalho não está numa conversa.'
      const achadas = ctx.db.buscaNaConversa(ctx.execucao.conversaId, texto(a.palavras))
      if (!achadas.length) return 'Nenhuma mensagem com essas palavras nesta conversa.'
      const nome = (tipo: string, id: Id | null) =>
        (id && (tipo === 'agente' ? ctx.db.agente(id)?.nome : ctx.db.pessoa(id)?.nome)) || '?'
      return achadas
        .map(
          (m) =>
            `${dataHoraNoFuso(m.criadoEm, fusoDe(ctx))} — ${nome(m.autorTipo, m.autorId)}: ${m.texto.slice(0, 600)}`,
        )
        .join('\n')
    },
  },
  {
    nome: 'chamar_agente',
    grupo: 'conversas',
    nivel: 'escrever',
    categoria: 'agentes',
    descricao:
      'Pede trabalho a outro agente do time. Por padrão você espera a resposta dele e continua daqui com ela. ' +
      'Ele não vê o que você viu: diga o objetivo, ponha em contexto os dados, decisões e restrições que importam, ' +
      'diga o formato da resposta e o que fica fora do trabalho dele. Dimensione: o que você resolve em poucos passos, ' +
      'faça você; um assunto, um agente; partes independentes, vários agentes chamados na mesma volta. ' +
      'Resultado longo: peça que ele entregue um arquivo e devolva só o resumo e o nome. ' +
      'Use esperar=false só para avisos que não precisam de retorno.',
    parametros: obj(
      {
        agente: str('nome do agente'),
        pedido: str('o que ele deve fazer e o que você espera receber de volta'),
        contexto: str('o que ele precisa saber para fazer sem perguntar'),
        formato: str(
          'como a resposta deve voltar (ex.: lista de 5 itens com link; tabela; sim/não e o porquê)',
        ),
        limites: str('o que ele não deve fazer ou até onde ir (ex.: só ler, não mandar nada para fora)'),
        esperar: { type: 'boolean', description: 'esperar a resposta para continuar (padrão: sim)' },
        onde: str(
          'canal onde ele trabalha e responde, como "#tarefas"; use quando o time combinou que o assunto fica num canal. Sem isto, nesta conversa',
        ),
        prazo_minutos: { type: 'number', description: 'quanto esperar antes de desistir (padrão 30)' },
      },
      ['agente', 'pedido'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Pedir a ${texto(a.agente)}`,
    async executa(ctx, a) {
      if (!ctx.delega) throw new Error('não dá para chamar outro agente daqui')
      return ctx.delega({
        agente: texto(a.agente),
        pedido: texto(a.pedido),
        contexto: texto(a.contexto),
        formato: texto(a.formato),
        limites: texto(a.limites),
        esperar: a.esperar !== false,
        prazoMin: typeof a.prazo_minutos === 'number' ? a.prazo_minutos : 30,
        ...(texto(a.onde).trim() ? { onde: texto(a.onde).trim() } : {}),
      })
    },
  },
]

/**
 * A linha de "já estou indo" (ADR 0065): uma linha só, até 200 caracteres, sem @ que acorde alguém.
 * Linha com cara de chave ou senha é recusada, não mascarada. Devolve null quando não serve.
 */
export function linhaDeAgora(t: string): string | null {
  const linha = t
    .replace(/\s+/g, ' ')
    .replace(/@(?=[\p{L}\d_-])/gu, '')
    .trim()
  if (!linha) return null
  if (redige(linha) !== linha) return null
  return linha.length > 200 ? `${linha.slice(0, 199).trimEnd()}…` : linha
}

/** Execuções que já disseram o que vão fazer: uma linha por execução. */
const disseAgora = new Set<Id>()

/** Quantas mensagens um agente manda para fora da conversa numa execução: avisar, nunca fazer mala direta. */
const MAX_FALAS = 5

FERRAMENTAS.push(
  {
    nome: 'falar',
    grupo: 'conversas',
    nivel: 'escrever',
    categoria: 'agentes',
    descricao:
      'Manda uma mensagem num canal do time (para: "#nome") ou para uma pessoa (para: o nome dela), fora desta conversa. ' +
      'Num canal, marque colegas com @Nome para eles lerem e responderem lá. Use para avisar, combinar ou pedir algo a ' +
      'quem não está aqui; para pedir trabalho e esperar o resultado, use chamar_agente. Nesta conversa, só responda.',
    parametros: obj(
      {
        para: str('"#canal" ou o nome de uma pessoa do time'),
        texto: str('a mensagem, curta e direta; @Nome marca um agente'),
      },
      ['para', 'texto'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Falar com ${texto(a.para)}`,
    async executa(ctx, a) {
      const para = texto(a.para).trim()
      const msg = texto(a.texto).trim().slice(0, 4000)
      if (!para || !msg) throw new Error('diga para quem e o quê')
      const ws = ctx.agente.workspaceId
      const ja = ctx.partes.filter((p) => p.tipo === 'fala').length
      if (ja >= MAX_FALAS)
        throw new Error(`você já mandou ${ja} mensagens fora daqui nesta tarefa; termine com o que tem`)
      let conversaId: Id
      let onde: string
      if (para.startsWith('#')) {
        const nome = para.slice(1).trim().toLowerCase()
        const canal = ctx.db.canais(ws).find((c) => c.nome.toLowerCase() === nome && !c.arquivada)
        if (!canal) {
          const nomes = ctx.db
            .canais(ws)
            .filter((c) => !c.arquivada)
            .map((c) => `#${c.nome}`)
            .slice(0, 12)
          throw new Error(`não existe o canal ${para}. Canais: ${nomes.join(', ') || 'nenhum'}`)
        }
        if (!ctx.db.participantes(canal.id).some((p) => p.tipo === 'agente' && p.id === ctx.agente.id))
          throw new Error(`você não está no ${para}; peça a uma pessoa para te pôr lá`)
        if (canal.id === ctx.execucao.conversaId) return 'É esta conversa: só responda aqui.'
        conversaId = canal.id
        onde = `#${canal.nome}`
      } else {
        const pessoa = ctx.db.membros(ws).find((m) => m.nome.toLowerCase() === para.toLowerCase())
        if (!pessoa) {
          const nomes = ctx.db
            .membros(ws)
            .map((m) => m.nome)
            .slice(0, 12)
          throw new Error(`não há ninguém chamado ${para} no time. Pessoas: ${nomes.join(', ')}`)
        }
        if (!ctx.direta) throw new Error('não dá para falar com pessoas daqui')
        conversaId = ctx.direta(pessoa.id, ctx.agente)
        if (conversaId === ctx.execucao.conversaId) return 'É esta conversa: só responda aqui.'
        onde = pessoa.nome
      }
      const m = ctx.db.criaMensagem({ conversaId, autorTipo: 'agente', autorId: ctx.agente.id, texto: msg })
      ctx.avisa({ tipo: 'mensagem', conversaId, mensagem: m })
      ctx.partes.push({ tipo: 'fala', conversaId, mensagemId: m.id, onde })
      // os colegas marcados leem e respondem lá; a cadeia de agentes acordando agentes tem um
      // limite de passos sem uma pessoa no meio, para não ficarem se chamando sem fim
      const eventos = ctx.db.eventosDaExecucao(ctx.execucao.id)
      const daPessoa = eventos.some((ev) => ev.tipo === 'mensagem' && ev.chave?.startsWith('mensagem:'))
      const passo = (daPessoa ? 0 : Math.max(0, ...eventos.map((ev) => profundidadeDaChave(ev.chave)))) + 1
      const marcados: string[] = []
      if (para.startsWith('#') && ctx.recebe && passo <= MAX_CADEIA)
        for (const id of marcadosNoTexto(
          msg,
          ctx.db.agentes(ws).filter((x) => !x.arquivado),
        )) {
          const alvo = ctx.db.agente(id)
          if (!alvo || alvo.id === ctx.agente.id || marcados.includes(alvo.nome)) continue
          ctx.db.adicionaParticipante(conversaId, { tipo: 'agente', id: alvo.id })
          ctx.recebe({
            workspaceId: ws,
            agenteId: alvo.id,
            tipo: 'mensagem',
            chave: `fala:${m.id}:${alvo.id}:${passo}`,
            conversaId,
            pessoaId: ctx.execucao.pessoaId,
            texto: `${ctx.agente.nome} escreveu em ${onde}: ${msg}`,
            titulo: msg.slice(0, 80),
          })
          marcados.push(alvo.nome)
        }
      return `Mandei em ${onde}.${marcados.length ? ` ${marcados.join(', ')} vai ler e responder lá.` : ''}`
    },
  },
  {
    nome: 'avisar_agora',
    grupo: 'conversas',
    nivel: 'ler',
    categoria: 'agentes',
    descricao:
      'Antes de um trabalho que vai levar mais de um minuto (pesquisa, navegador, vários arquivos, comandos longos), ' +
      'diga numa linha curta, na hora, o que vai fazer ("Vou abrir o painel e conferir os pedidos de hoje."). A pessoa ' +
      'vê a linha na conversa enquanto você trabalha. Uma vez por tarefa. Nunca um resultado, um prazo, uma pergunta ' +
      'ou um pedido de chave: o resultado vai na resposta. Para algo rápido, só responda.',
    parametros: obj({ texto: str('uma linha, até 200 caracteres, no idioma da pessoa') }, ['texto']),
    risco: () => 'baixo',
    titulo: (a) => texto(a.texto).slice(0, 120),
    async executa(ctx, a) {
      const e = ctx.execucao
      if (!e.conversaId || !e.pessoaId || e.rotinaId || e.delegacaoId)
        return 'Aqui ninguém está esperando na conversa: só faça o trabalho.'
      if (disseAgora.has(e.id)) return 'Você já disse o que vai fazer nesta tarefa: siga com o trabalho.'
      const linha = linhaDeAgora(texto(a.texto))
      if (!linha) throw new Error('mande uma linha curta dizendo o que vai fazer, sem chaves nem senhas')
      disseAgora.add(e.id)
      if (disseAgora.size > 5000) disseAgora.delete(disseAgora.values().next().value as Id)
      const m = ctx.db.criaMensagem({
        conversaId: e.conversaId,
        threadId: e.threadId,
        autorTipo: 'agente',
        autorId: ctx.agente.id,
        texto: linha,
        execucaoId: e.id,
      })
      ctx.avisa({ tipo: 'mensagem', conversaId: e.conversaId, mensagem: m })
      return 'A pessoa já viu a linha. Agora faça o trabalho e responda com o resultado, sem repetir o aviso.'
    },
  },
  {
    nome: 'perguntar',
    grupo: 'conversas',
    nivel: 'ler',
    pedePessoa: true,
    categoria: 'agentes',
    descricao:
      'Faz uma pergunta à pessoa com opções para ela tocar (2 a 5), quando você precisa de uma decisão para seguir. ' +
      'Você espera a resposta. Use quando a escolha muda o trabalho; para dúvida pequena, decida e diga o que escolheu.',
    parametros: obj(
      {
        pergunta: str('a pergunta, curta'),
        opcoes: { type: 'array', items: { type: 'string' }, description: 'de 2 a 5 opções curtas' },
        outra: { type: 'boolean', description: 'deixar a pessoa escrever outra resposta (padrão: sim)' },
      },
      ['pergunta', 'opcoes'],
    ),
    risco: () => 'baixo',
    titulo: (a) => texto(a.pergunta).slice(0, 200),
    async executa(ctx) {
      const ap = ctx.chamadaId ? ctx.db.aprovacaoDaChamada(ctx.execucao.id, ctx.chamadaId) : null
      if (!ap?.resposta) throw new Error('a pessoa não respondeu')
      return `A pessoa respondeu: ${ap.resposta}`
    },
  },
  {
    nome: 'reagir',
    grupo: 'conversas',
    nivel: 'ler',
    categoria: 'agentes',
    descricao:
      `Reage com um emoji a uma mensagem da conversa (${EMOJIS_DE_REACAO.join(' ')}). Sem mensagem, reage à ` +
      'última mensagem de uma pessoa aqui. Use para confirmar que viu ou agradecer sem encher a conversa: se a ' +
      `reação já basta, responda apenas [[silencio]] e nada mais é postado. Chamar de novo com o mesmo emoji tira a reação.`,
    parametros: obj(
      {
        emoji: { type: 'string', enum: [...EMOJIS_DE_REACAO], description: 'o emoji' },
        mensagem: str('id da mensagem; padrão: a última mensagem de uma pessoa nesta conversa'),
      },
      ['emoji'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Reagir ${texto(a.emoji)}`,
    async executa(ctx, a) {
      const conversaId = ctx.execucao.conversaId
      if (!conversaId) return 'Reação só numa conversa.'
      const emoji = texto(a.emoji)
      if (!(EMOJIS_DE_REACAO as readonly string[]).includes(emoji))
        throw new Error(`emoji fora da lista: use ${EMOJIS_DE_REACAO.join(' ')}`)
      const id = texto(a.mensagem).trim()
      const alvo = id
        ? ctx.db.mensagem(id)
        : ctx.db
            .mensagens(conversaId, {
              ...(ctx.execucao.threadId ? { threadId: ctx.execucao.threadId } : {}),
              limite: 30,
            })
            .filter((m) => m.autorTipo === 'pessoa')
            .at(-1)
      if (!alvo || alvo.conversaId !== conversaId) throw new Error('não achei essa mensagem nesta conversa')
      const pos = ctx.db.alternaReacao(alvo.id, { tipo: 'agente', id: ctx.agente.id }, emoji)
      const nova = ctx.db.mensagem(alvo.id)
      if (nova) ctx.avisa({ tipo: 'mensagem-alterada', conversaId, mensagem: nova })
      return pos ? `Reagiu ${emoji}.` : `Tirou a reação ${emoji}.`
    },
  },
  {
    nome: 'abrir_enquete',
    grupo: 'conversas',
    nivel: 'ler',
    categoria: 'agentes',
    descricao:
      'Abre uma enquete na sua resposta quando um grupo precisa decidir junto (data, opção, prioridade). Cada ' +
      'pessoa da conversa vota; fecha no prazo (padrão 24 h, até 7 dias) ou quando todos votaram, e o ' +
      'resultado volta para você como mensagem. Uma por resposta. Para a decisão de uma pessoa só, use ' +
      'oferecer_escolhas.',
    parametros: obj(
      {
        pergunta: str('a pergunta, curta'),
        opcoes: { type: 'array', items: { type: 'string' }, description: 'de 2 a 8 opções curtas' },
        multipla: { type: 'boolean', description: 'cada pessoa pode marcar mais de uma; padrão não' },
        horas: { type: 'number', description: 'em quantas horas fecha; padrão 24, máximo 168' },
      },
      ['pergunta', 'opcoes'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Enquete: ${texto(a.pergunta).slice(0, 160)}`,
    async executa(ctx, a) {
      if (!ctx.execucao.conversaId || ctx.execucao.rotinaId)
        return 'Enquete só numa conversa com pessoas; aqui, só faça o trabalho.'
      const pergunta = texto(a.pergunta).trim().slice(0, 300)
      const opcoes = (Array.isArray(a.opcoes) ? a.opcoes : [])
        .map((o) => texto(o).replace(/\s+/g, ' ').trim().slice(0, 120))
        .filter(Boolean)
      if (!pergunta) throw new Error('falta a pergunta')
      if (opcoes.length < 2 || opcoes.length > 8) throw new Error('mande de 2 a 8 opções')
      if (new Set(opcoes.map((o) => o.toLowerCase())).size !== opcoes.length)
        throw new Error('há opções repetidas')
      if (ctx.partes.some((p) => p.tipo === 'enquete')) throw new Error('já há uma enquete nesta resposta')
      const horas = Math.min(Math.max(Number(a.horas) || 24, 1), 168)
      ctx.partes.push({
        tipo: 'enquete',
        pergunta,
        opcoes,
        multipla: a.multipla === true,
        votos: {},
        fechaEm: Date.now() + horas * 3600_000,
        fechada: false,
      })
      return `A enquete vai na sua resposta e fecha em ${horas} h (ou quando todos votarem); o resultado chega como mensagem. Termine com uma linha curta, sem repetir as opções.`
    },
  },
  {
    nome: 'oferecer_escolhas',
    grupo: 'conversas',
    nivel: 'ler',
    categoria: 'agentes',
    descricao:
      'Quando sua resposta termina pedindo que a pessoa escolha entre opções claras, ponha as opções num cartão ' +
      'em vez de uma lista numerada: ela responde com um toque e a escolha chega como mensagem dela. Não espera a ' +
      'resposta: depois, termine com uma linha curta, sem repetir as opções. Uma por resposta. Não use para pergunta ' +
      'aberta, segredo ou aprovação; para uma decisão de que você precisa no meio do trabalho, use perguntar.',
    parametros: obj(
      {
        pergunta: str('a pergunta, curta'),
        opcoes: { type: 'array', items: { type: 'string' }, description: 'de 2 a 6 opções curtas' },
      },
      ['pergunta', 'opcoes'],
    ),
    risco: () => 'baixo',
    titulo: (a) => texto(a.pergunta).slice(0, 200),
    async executa(ctx, a) {
      const pergunta = texto(a.pergunta).trim().slice(0, 300)
      const opcoes = (Array.isArray(a.opcoes) ? a.opcoes : [])
        .map((o) => texto(o).replace(/\s+/g, ' ').trim().slice(0, 120))
        .filter(Boolean)
      if (!pergunta) throw new Error('falta a pergunta')
      if (opcoes.length < 2 || opcoes.length > 6) throw new Error('mande de 2 a 6 opções')
      if (new Set(opcoes.map((o) => o.toLowerCase())).size !== opcoes.length)
        throw new Error('há opções repetidas')
      if (ctx.partes.some((p) => p.tipo === 'escolhas'))
        throw new Error('já há um cartão de opções nesta resposta')
      ctx.partes.push({ tipo: 'escolhas', pergunta, opcoes })
      return 'O cartão com as opções vai junto da sua resposta. Termine com uma linha curta, sem repetir as opções.'
    },
  },
)

/** Endereço de página da wiki: como o nome de habilidade, mas pode ser mais longo. */
export const nomeDeSlug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)

/** Um slug que ainda não existe no workspace: guia, guia-2, guia-3… */
export function slugLivre(db: Banco, ws: string, base: string) {
  let s = base
  for (let i = 2; db.paginaPorSlug(ws, s); i++) s = `${base}-${i}`
  return s
}

/** Nome de habilidade como vai depois da barra: minúsculas, sem acento, com hífens. */
export const nomeDeHabilidade = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/^\/+/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)

FERRAMENTAS.push(
  {
    nome: 'memorizar',
    grupo: 'memoria',
    nivel: 'escrever',
    descricao:
      'Guarda algo para lembrar nas próximas conversas: uma preferência, um fato sobre o trabalho ou um jeito de fazer. Use quando a pessoa pedir para lembrar, ou quando ela corrigir você de um jeito que vale para sempre. Uma frase curta. ' +
      'Correção de código que dá para conferir sempre (num repositório com contrato do projeto) vai para adicionar_regra, não para a memória.',
    parametros: obj({ texto: str('o que lembrar, numa frase') }, ['texto']),
    risco: () => 'baixo',
    titulo: () => 'Guardar na memória',
    async executa(ctx, a) {
      const t = texto(a.texto).trim().slice(0, 500)
      if (!t) throw new Error('nada para guardar')
      // curadoria na escrita: o que já está guardado não vira uma segunda linha
      const ja = ctx.db.memorias(ctx.agente.id).find((m) => mesmaLembranca(m.texto, t))
      if (ja) {
        if (t.length > ja.texto.length) {
          const m = ctx.db.atualizaMemoria(ja.id, { texto: t })
          if (m) ctx.avisa({ tipo: 'memoria', memoria: m })
          return 'Já sabia disso; atualizei com o texto novo.'
        }
        return 'Já estava guardado.'
      }
      const m = ctx.db.criaMemoria({
        workspaceId: ctx.agente.workspaceId,
        agenteId: ctx.agente.id,
        texto: t,
        origem: 'agente',
      })
      ctx.avisa({ tipo: 'memoria', memoria: m })
      ctx.partes.push({ tipo: 'memoria', memoriaId: m.id, texto: m.texto })
      return 'Guardado.'
    },
  },
  {
    nome: 'buscar_memoria',
    grupo: 'memoria',
    nivel: 'ler',
    descricao:
      'Procura na sua memória lembranças que não estão no topo (as mais antigas). Use antes de agir num assunto em que você pode ter uma regra guardada.',
    parametros: obj({ busca: str('palavras do assunto') }, ['busca']),
    risco: () => 'baixo',
    titulo: (a) => `Buscar na memória: ${texto(a.busca)}`,
    async executa(ctx, a) {
      const termos = normaliza(texto(a.busca))
        .split(' ')
        .filter((x) => x.length > 2)
      if (!termos.length) throw new Error('diga o que buscar')
      const todas = ctx.db.memorias(ctx.agente.id, 'ativa')
      // similaridade local primeiro; sem modelo local (ou com erro), cai na busca por palavras
      const ids = (await ctx.buscaSimilar?.(todas, texto(a.busca))) ?? null
      if (ids?.length) {
        const porId = new Map(todas.map((m) => [m.id, m]))
        return ids.map((id) => `- ${porId.get(id)?.texto}`).join('\n')
      }
      const achadas = todas
        .map((m) => ({ m, n: termos.filter((t) => normaliza(m.texto).includes(t)).length }))
        .filter((x) => x.n > 0)
        .sort((x, y) => y.n - x.n)
        .slice(0, 12)
      if (!achadas.length) return 'Nada na memória sobre isso.'
      return achadas.map((x) => `- ${x.m.texto}`).join('\n')
    },
  },
  {
    nome: 'usar_habilidade',
    grupo: 'memoria',
    nivel: 'ler',
    descricao: 'Lê os passos de uma habilidade salva do time, para seguir à risca.',
    parametros: obj({ nome: str('nome da habilidade, sem a barra') }, ['nome']),
    risco: () => 'baixo',
    titulo: (a) => `Seguir /${nomeDeHabilidade(texto(a.nome))}`,
    async executa(ctx, a) {
      const h = ctx.db.habilidadePorNome(ctx.agente.workspaceId, nomeDeHabilidade(texto(a.nome)))
      if (!h || (h.agenteId && h.agenteId !== ctx.agente.id)) throw new Error('habilidade não encontrada')
      ctx.db.usaHabilidade(h.id)
      return `${h.titulo}\n\n${h.instrucao}`
    },
  },
  {
    nome: 'salvar_habilidade',
    grupo: 'memoria',
    nivel: 'escrever',
    descricao:
      'Salva um jeito de fazer como habilidade do time, para repetir depois com /nome ou numa rotina. Use quando a pessoa ensinar um passo a passo e pedir para guardar.',
    parametros: obj(
      {
        nome: str('nome curto, vira /nome'),
        titulo: str('título legível'),
        instrucao: str('os passos, claros o bastante para outro agente seguir'),
      },
      ['nome', 'titulo', 'instrucao'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Salvar a habilidade /${nomeDeHabilidade(texto(a.nome))}`,
    async executa(ctx, a) {
      const nome = nomeDeHabilidade(texto(a.nome))
      if (!nome) throw new Error('nome inválido')
      const existe = ctx.db.habilidadePorNome(ctx.agente.workspaceId, nome, true)
      const h = existe
        ? ctx.db.atualizaHabilidade(existe.id, { titulo: texto(a.titulo), instrucao: texto(a.instrucao) })
        : ctx.db.criaHabilidade({
            workspaceId: ctx.agente.workspaceId,
            nome,
            titulo: texto(a.titulo, nome),
            instrucao: texto(a.instrucao),
            descricao: `Ensinada a ${ctx.agente.nome}`,
          })
      if (h) ctx.avisa({ tipo: 'habilidade', habilidade: h })
      return `Habilidade /${nome} ${existe ? 'atualizada' : 'salva'}.`
    },
  },
  {
    nome: 'buscar_cerebro',
    grupo: 'wiki',
    nivel: 'ler',
    descricao:
      'Busca no cérebro do time (regras, processos, decisões, como fazer). Devolve as notas mais relevantes com o resumo e um trecho. Busque antes de perguntar algo que o time pode ter registrado.',
    parametros: obj(
      {
        consulta: str('palavras do assunto, como "aprovação de pedido" ou "deploy produção"'),
        tipo: str('opcional: só um tipo de nota (o id que aparece no índice)'),
      },
      ['consulta'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Buscar "${texto(a.consulta)}" no cérebro`,
    async executa(ctx, a) {
      const ws = ctx.db.workspace(ctx.agente.workspaceId)
      if (!ws) throw new Error('workspace sumiu')
      const tipo = texto(a.tipo).trim()
      const achados = ctx.db
        .buscaCerebro(ws.id, texto(a.consulta), { ...(tipo ? { tipo } : {}), limite: 12 })
        .filter((x) => visivel(x.nota, ctx.agente))
        .slice(0, 6)
      if (!achados.length)
        return 'Nada no cérebro sobre isso. Se você descobrir e for algo que vale para o time, registre com escrever_nota.'
      const linhas = achados.map(({ nota: n, trecho }) => {
        const t = tipoDe(ws.ajustes.cerebro, n.tipo)
        return `- ${n.slug} [${t.id}] ${n.titulo}${n.resumo ? ` — ${n.resumo}` : ''}${trecho ? `\n  ${trecho}` : ''}`
      })
      const { texto: saida, cortou } = cortaNoOrcamento(
        linhas.join('\n'),
        Math.min(2400, ws.ajustes.cerebro.orcamento),
      )
      return `${saida}${cortou ? '\n(mais resultados cortados; refine a busca)' : ''}\nLeia uma com ler_nota (de preferência só a seção que interessa).`
    },
  },
  {
    nome: 'ler_nota',
    grupo: 'wiki',
    nivel: 'ler',
    descricao:
      'Lê uma nota do cérebro. Com secao, traz só aquela parte (mais barato). Nota longa vem com o sumário das seções para você pedir a que precisa.',
    parametros: obj(
      {
        nota: str('endereço da nota (slug), como aparece na busca ou no índice'),
        secao: str('opcional: o título (ou parte) de uma seção, como "Passo a passo"'),
      },
      ['nota'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Ler ${texto(a.nota)}${texto(a.secao) ? ` › ${texto(a.secao)}` : ''}`,
    async executa(ctx, a) {
      const ws = ctx.db.workspace(ctx.agente.workspaceId)
      if (!ws) throw new Error('workspace sumiu')
      const n = ctx.db.paginaPorSlug(ws.id, nomeDeSlug(texto(a.nota)))
      if (!n || n.estado === 'arquivada' || !visivel(n, ctx.agente))
        throw new Error(`a nota ${texto(a.nota)} não existe`)
      const t = tipoDe(ws.ajustes.cerebro, n.tipo)
      const cab = `# ${n.titulo} [${t.nome}]${n.estado === 'sugerida' ? ' (sugestão, ainda não aprovada)' : ''}${n.resumo ? `\n${n.resumo}` : ''}`
      const orc = ws.ajustes.cerebro.orcamento
      const pedida = texto(a.secao).trim()
      if (pedida) {
        const s = achaSecao(n.corpo, pedida)
        if (!s)
          return `${cab}\nNão há seção "${pedida}". Seções: ${secoesDe(n.corpo)
            .map((x) => x.titulo)
            .join(' · ')}`
        const { texto: c, cortou } = cortaNoOrcamento(s.texto || '(vazia)', orc)
        return `${cab}\n\n## ${s.titulo}\n${c}${cortou ? '\n(cortado no limite)' : ''}`
      }
      const ligacoes = linksDe(n.corpo)
      const { texto: c, cortou } = cortaNoOrcamento(n.corpo, orc)
      const sumario = cortou
        ? `\n(cortado no limite; peça uma seção: ${secoesDe(n.corpo)
            .map((x) => x.titulo)
            .join(' · ')})`
        : ''
      return `${cab}\n\n${c}${sumario}${ligacoes.length ? `\n\nLigações: ${ligacoes.join(', ')}` : ''}`
    },
  },
  {
    nome: 'escrever_nota',
    grupo: 'wiki',
    nivel: 'escrever',
    descricao:
      'Registra no cérebro algo que vale para o time: uma regra, um processo, uma decisão, um problema resolvido. Use o tipo certo e as seções dele; o resumo é uma linha. Para mudar uma nota, leia antes e mande o corpo inteiro novo. Nunca escreva senhas, chaves, documentos ou dados pessoais.',
    parametros: obj(
      {
        tipo: str('id do tipo de nota, como aparece no índice do cérebro'),
        titulo: str('título curto'),
        resumo: str('uma linha: o que a nota diz, para quem só ler a busca'),
        corpo: str(
          'o texto em markdown, com as seções do tipo em títulos ##; ligue outras notas com [[endereço]]',
        ),
        nota: str('opcional: endereço de uma nota que existe, para atualizar'),
        motivo: str('por que registrar (aparece para quem revisa)'),
      },
      ['tipo', 'titulo', 'resumo', 'corpo'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Registrar "${texto(a.titulo)}" no cérebro`,
    async executa(ctx, a) {
      const ws = ctx.db.workspace(ctx.agente.workspaceId)
      if (!ws) throw new Error('workspace sumiu')
      const regras = ws.ajustes.cerebro
      const titulo = texto(a.titulo).trim().slice(0, 120)
      const resumo = texto(a.resumo).trim().replace(/\s+/g, ' ').slice(0, 200)
      if (!titulo || !resumo) throw new Error('falta o título ou o resumo')
      const existe = texto(a.nota) ? ctx.db.paginaPorSlug(ws.id, nomeDeSlug(texto(a.nota))) : null
      if (texto(a.nota) && !existe)
        throw new Error(`a nota ${texto(a.nota)} não existe; deixe nota vazio para criar`)
      const t = regras.tipos.find((x) => x.id === (texto(a.tipo).trim() || existe?.tipo))
      if (!t)
        throw new Error(
          `não existe o tipo ${texto(a.tipo)}; os tipos são: ${regras.tipos.map((x) => x.id).join(', ')}`,
        )
      if (t.escrita === 'pessoas')
        throw new Error(`notas do tipo ${t.nome} só pessoas escrevem; sugira na conversa o que mudar`)
      const corpo = completaSecoes(texto(a.corpo).slice(0, 40_000), t)
      const sensivel = confereSensivel(`${titulo}\n${resumo}\n${corpo}`, regras.nuncaGuardar)
      if (sensivel.length)
        throw new Error(
          `não guardei: ${sensivel.join('; ')}. Tire essa parte e tente de novo, ou não registre.`,
        )
      const motivo = texto(a.motivo).trim().slice(0, 300)
      const revisa = t.escrita === 'revisao'
      let n: PaginaWiki | null
      if (existe) {
        n =
          revisa && existe.estado === 'ativa'
            ? ctx.db.atualizaPagina(existe.id, {
                proposta: { titulo, resumo, corpo, motivo, agenteId: ctx.agente.id, em: Date.now() },
                editorTipo: existe.editorTipo,
                editorId: existe.editorId,
                revisadaEm: existe.revisadaEm,
              })
            : ctx.db.atualizaPagina(existe.id, {
                titulo,
                resumo,
                corpo,
                tipo: t.id,
                editorTipo: 'agente',
                editorId: ctx.agente.id,
              })
      } else {
        n = ctx.db.criaPagina({
          workspaceId: ws.id,
          slug: slugLivre(ctx.db, ws.id, nomeDeSlug(titulo) || 'nota'),
          titulo,
          resumo,
          corpo,
          tipo: t.id,
          setorId: ctx.agente.setorId,
          estado: revisa ? 'sugerida' : 'ativa',
          autorTipo: 'agente',
          autorId: ctx.agente.id,
        })
      }
      if (!n) throw new Error('não deu para salvar')
      ctx.db.registra({
        workspaceId: ws.id,
        tipo: revisa ? 'cerebro.sugerido' : existe ? 'cerebro.alterado' : 'cerebro.criado',
        atorTipo: 'agente',
        atorId: ctx.agente.id,
        resumo: `${revisa ? 'Sugeriu' : existe ? 'Atualizou' : 'Registrou'} "${titulo}" no cérebro`,
        dados: { paginaId: n.id, motivo },
      })
      ctx.avisa({ tipo: 'pagina', pagina: n })
      ctx.partes.push({ tipo: 'pagina', paginaId: n.id, titulo: n.titulo, nova: !existe })
      return revisa
        ? `Sugestão registrada em ${n.slug}; uma pessoa do time revisa antes de valer.`
        : `Nota ${n.slug} ${existe ? 'atualizada' : 'criada'}.`
    },
  },
)

/** As notas de um setor só aparecem para os agentes dele. */
const visivel = (n: PaginaWiki, a: Agente) => !n.setorId || n.setorId === a.setorId

export const ferramenta = (nome: string) => FERRAMENTAS.find((f) => f.nome === nome)

/** Ferramentas que o agente pode usar, pelo acesso de cada grupo. */
// ---- computador: a tela, o mouse, o teclado e o navegador da máquina do agente

/** A conversa que manda a ação de tela, para a máquina anotar quem usou (só aviso). */
const conv = (ctx: Contexto) => (ctx.execucao.conversaId ? { conversa: ctx.execucao.conversaId } : {})

/** A máquina do agente, ligada e livre (ninguém assumiu a tela). */
function maquinaLivre(ctx: Contexto) {
  const m = ctx.maquina
  if (!m) throw new Error('você não tem uma máquina; peça para ligarem uma no seu perfil')
  if (!m.central.ligada(m.id)) throw new Error('a sua máquina está desligada agora')
  const quem = m.central.assumidaPor(m.id, ctx.agente.id)
  if (quem) {
    const nome = ctx.db.pessoa(quem)?.nome ?? 'uma pessoa'
    throw new Error(`${nome} assumiu a sua tela agora. Espere ${nome} devolver, ou siga só com comandos.`)
  }
  return m
}

/** Uma foto da tela, para o modelo ver o resultado do que fez. */
async function foto(ctx: Contexto, texto: string): Promise<Saida> {
  const m = maquinaLivre(ctx)
  const e = SEGREDOS_USADOS.get(ctx.agente.id)
  if (e) {
    // a página pode estar mostrando uma senha do cofre (ex.: "mostrar senha"): confere antes de tirar a foto
    try {
      await naPagina(ctx, { acao: 'ler' })
    } catch {
      e.vistoNaPagina = false
    }
    if (e.vistoNaPagina)
      return `${texto} Não tirei a foto: a página mostra um valor do cofre. Esconda o valor (feche o "mostrar senha") e peça de novo.`.trim()
  }
  await Bun.sleep(400)
  const t = await m.central.pede<RespostaTela>(
    m.id,
    { tipo: 'tela', agente: ctx.agente.id, ...conv(ctx) },
    30_000,
  )
  return { texto: `${texto} Tela de ${t.largura}×${t.altura}.`, imagem: t.png }
}

const num = (descricao: string) => ({ type: 'number', description: descricao })

/** As ferramentas que só existem para quem tem máquina. */
/**
 * O git entra no github.com com o token (helper que só responde ao "get", lendo a variável: o token
 * não vai em argumento nem em arquivo), endereços git@github.com viram https, e o gh usa o mesmo
 * token. Uma chave que o agente trouxe do cofre (GH_TOKEN, GITHUB_TOKEN) vence.
 */
export function ambienteGitHub(token: string, ja: Record<string, string> = {}): Record<string, string> {
  return {
    BROTO_GITHUB_TOKEN: token,
    GIT_TERMINAL_PROMPT: '0',
    GIT_CONFIG_COUNT: '3',
    GIT_CONFIG_KEY_0: 'credential.https://github.com.helper',
    GIT_CONFIG_VALUE_0: '',
    GIT_CONFIG_KEY_1: 'credential.https://github.com.helper',
    GIT_CONFIG_VALUE_1:
      '!f() { test "$1" = get && echo username=x-access-token && echo "password=$BROTO_GITHUB_TOKEN"; }; f',
    GIT_CONFIG_KEY_2: 'url.https://github.com/.insteadOf',
    GIT_CONFIG_VALUE_2: 'git@github.com:',
    ...(ja.GH_TOKEN ? {} : { GH_TOKEN: token }),
    ...(ja.GITHUB_TOKEN ? {} : { GITHUB_TOKEN: token }),
  }
}

/**
 * Página HTML quase sem texto: o site monta o conteúdo no navegador (React, Vue…). Diz ao agente
 * que a leitura simples não basta e o que fazer (ADR 0059).
 */
export function dicaDePaginaVazia(texto: string, temMaquina: boolean) {
  if (texto.replace(/\s+/g, ' ').trim().length >= 400) return ''
  return temMaquina
    ? '\n\n[Esta página monta o conteúdo no navegador e chegou quase vazia. Abra com navegador_abrir e leia com navegador_ler.]'
    : '\n\n[Esta página monta o conteúdo no navegador e chegou quase vazia. Para ler de verdade, você precisa de um computador com navegador: diga isso à pessoa.]'
}

export const DA_MAQUINA = new Set([
  'tela_ver',
  'tela_clicar',
  'tela_digitar',
  'tela_tecla',
  'tela_rolar',
  'navegador_abrir',
  'cofre_digitar',
  'navegador_ler',
  'navegador_clicar',
  'navegador_preencher',
  'pedir_ajuda_na_tela',
  'navegador_baixados',
  'navegador_reiniciar',
  'entregar_baixado',
])

FERRAMENTAS.push(
  {
    nome: 'tela_ver',
    grupo: 'computador',
    nivel: 'ler',
    descricao:
      'Tira uma foto da tela do seu computador (1280×800). Use antes de clicar, para saber onde estão as coisas.',
    parametros: obj({}),
    risco: () => 'baixo',
    titulo: () => 'Olhar a tela',
    executa: (ctx) => foto(ctx, 'Esta é a sua tela agora.'),
  },
  {
    nome: 'tela_clicar',
    grupo: 'computador',
    nivel: 'escrever',
    descricao:
      'Clica num ponto da tela (em pixels, a partir do canto de cima à esquerda) e devolve a tela depois.',
    parametros: obj(
      {
        x: num('posição horizontal, de 0 a 1279'),
        y: num('posição vertical, de 0 a 799'),
        botao: { type: 'string', enum: ['esquerdo', 'direito'], description: 'padrão: esquerdo' },
        duplo: { type: 'boolean', description: 'clique duplo' },
      },
      ['x', 'y'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Clicar em ${Math.round(Number(a.x))}, ${Math.round(Number(a.y))}`,
    async executa(ctx, a) {
      const m = maquinaLivre(ctx)
      const acao = a.duplo ? 'duplo' : a.botao === 'direito' ? 'direito' : 'clicar'
      await m.central.pede(m.id, {
        tipo: 'mouse',
        agente: ctx.agente.id,
        ...conv(ctx),
        acao,
        x: Number(a.x),
        y: Number(a.y),
      })
      return foto(ctx, 'Cliquei.')
    },
  },
  {
    nome: 'tela_digitar',
    grupo: 'computador',
    nivel: 'escrever',
    descricao: 'Digita um texto onde o cursor está. Para senhas e chaves, use cofre_digitar.',
    parametros: obj({ texto: str('o texto') }, ['texto']),
    risco: () => 'baixo',
    titulo: (a) => `Digitar "${texto(a.texto).slice(0, 40)}"`,
    async executa(ctx, a) {
      const m = maquinaLivre(ctx)
      await m.central.pede(m.id, {
        tipo: 'teclado',
        agente: ctx.agente.id,
        ...conv(ctx),
        texto: texto(a.texto),
      })
      return foto(ctx, 'Digitei.')
    },
  },
  {
    nome: 'tela_tecla',
    grupo: 'computador',
    nivel: 'escrever',
    descricao:
      'Aperta teclas ou atalhos, separados por espaço, no formato do xdotool: Return, Tab, Escape, BackSpace, ctrl+l, ctrl+a, alt+F4.',
    parametros: obj({ teclas: str('as teclas, como "ctrl+l" ou "Return"') }, ['teclas']),
    risco: () => 'baixo',
    titulo: (a) => `Apertar ${texto(a.teclas)}`,
    async executa(ctx, a) {
      const m = maquinaLivre(ctx)
      await m.central.pede(m.id, {
        tipo: 'teclado',
        agente: ctx.agente.id,
        ...conv(ctx),
        teclas: texto(a.teclas),
      })
      return foto(ctx, 'Apertei.')
    },
  },
  {
    nome: 'tela_rolar',
    grupo: 'computador',
    nivel: 'escrever',
    descricao: 'Rola a tela (ou o que estiver sob o ponto x, y) para cima ou para baixo.',
    parametros: obj(
      {
        direcao: { type: 'string', enum: ['cima', 'baixo'] },
        quantidade: num('quanto rolar, de 1 a 30 (padrão 5)'),
        x: num('opcional: onde rolar'),
        y: num('opcional: onde rolar'),
      },
      ['direcao'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Rolar para ${texto(a.direcao, 'baixo')}`,
    async executa(ctx, a) {
      const m = maquinaLivre(ctx)
      await m.central.pede(m.id, {
        tipo: 'mouse',
        agente: ctx.agente.id,
        ...conv(ctx),
        acao: 'rolar',
        direcao: a.direcao === 'cima' ? 'cima' : 'baixo',
        quantidade: Number(a.quantidade ?? 5),
        ...(a.x !== undefined && a.y !== undefined ? { x: Number(a.x), y: Number(a.y) } : {}),
      })
      return foto(ctx, 'Rolei.')
    },
  },
  {
    nome: 'navegador_abrir',
    grupo: 'computador',
    nivel: 'escrever',
    descricao:
      'Abre um endereço no seu navegador (na sua tela, com os logins que você já fez nele) e devolve a tela. Use para sites que precisam de login ou de cliques; para só ler uma página pública, abrir_pagina é mais rápido.',
    parametros: obj({ url: str('endereço completo, com https://') }, ['url']),
    risco: () => 'baixo',
    titulo: (a) =>
      `Abrir ${texto(a.url)
        .replace(/^https?:\/\//, '')
        .slice(0, 60)} no navegador`,
    async executa(ctx, a) {
      const m = maquinaLivre(ctx)
      const url = texto(a.url)
      if (!/^https?:\/\//.test(url)) throw new Error('o endereço precisa começar com http:// ou https://')
      confereSite(ctx.agente, url)
      // o navegador é da pessoa e enxerga a rede dela: mesma regra do abrir_pagina (#994)
      const o = rede(ctx)
      const d = await conferirDestino(url, o.resolver ?? resolverDoSistema, o.excecoes, o.proibidos)
      if (!d.ok) throw new Error(d.motivo)
      await m.central.pede(m.id, { tipo: 'navegador', agente: ctx.agente.id, ...conv(ctx), url }, 60_000)
      return foto(ctx, `Abri ${url}.`)
    },
  },
  {
    nome: 'navegador_ler',
    grupo: 'computador',
    nivel: 'ler',
    descricao:
      'Lê a página aberta no seu navegador por dentro: endereço, título, texto, links e campos (com os nomes que servem para navegador_clicar e navegador_preencher). Mais preciso que a foto para ler.',
    parametros: obj({}),
    risco: () => 'baixo',
    titulo: () => 'Ler a página aberta',
    deFora: () => 'página aberta no navegador',
    async executa(ctx) {
      const r = await naPagina(ctx, { acao: 'ler' })
      return descrevePagina(r.pagina, 12_000)
    },
  },
  {
    nome: 'navegador_clicar',
    grupo: 'computador',
    nivel: 'escrever',
    descricao:
      'Clica num link ou botão da página aberta pelo texto dele ("Entrar", "Próxima página") ou por um seletor CSS. Devolve a tela e o texto da página depois.',
    parametros: obj({ alvo: str('o texto do botão ou link, ou um seletor CSS') }, ['alvo']),
    risco: () => 'baixo',
    titulo: (a) => `Clicar em "${texto(a.alvo).slice(0, 40)}"`,
    deFora: () => 'página aberta no navegador',
    async executa(ctx, a) {
      const r = await naPagina(ctx, { acao: 'clicar', alvo: texto(a.alvo) })
      return comFoto(ctx, `${r.feito}\n\n${descrevePagina(r.pagina, 3000)}`)
    },
  },
  {
    nome: 'navegador_preencher',
    grupo: 'computador',
    nivel: 'escrever',
    descricao:
      'Preenche um campo da página aberta, achado pelo rótulo, pelo placeholder, pelo nome ou por um seletor CSS. Com enviar, envia o formulário. Nunca use para senhas: para isso há cofre_digitar.',
    parametros: obj(
      {
        alvo: str('rótulo, placeholder, nome do campo ou seletor CSS'),
        texto: str('o que escrever'),
        enviar: { type: 'boolean', description: 'enviar o formulário depois' },
      },
      ['alvo', 'texto'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Preencher "${texto(a.alvo).slice(0, 30)}"${a.enviar ? ' e enviar' : ''}`,
    deFora: () => 'página aberta no navegador',
    async executa(ctx, a) {
      const r = await naPagina(ctx, {
        acao: 'preencher',
        alvo: texto(a.alvo),
        texto: texto(a.texto),
        enviar: Boolean(a.enviar),
      })
      return comFoto(ctx, `${r.feito}\n\n${descrevePagina(r.pagina, 3000)}`)
    },
  },
)

type AcaoPagina =
  | { acao: 'ler' }
  | { acao: 'clicar'; alvo: string }
  | { acao: 'preencher'; alvo: string; texto: string; enviar?: boolean; campo?: 'senha' | 'usuario' }

async function naPagina(ctx: Contexto, a: AcaoPagina) {
  const m = maquinaLivre(ctx)
  try {
    const r = await m.central.pede<RespostaPagina>(
      m.id,
      { tipo: 'pagina', agente: ctx.agente.id, ...conv(ctx), ...a },
      30_000,
    )
    return escondePagina(ctx.agente.id, r)
  } catch (e) {
    throw new Error(escondeSegredos(ctx.agente.id, (e as Error).message))
  }
}

// ---- valores do cofre que o agente usou: nunca voltam a ele, nem na página, nem na foto

const SEGREDOS_USADOS = new Map<Id, { valores: Set<string>; vistoNaPagina: boolean }>()
const MAX_AGENTES_COM_SEGREDOS = 500

/** Guarda, só na memória do servidor, o valor que o agente acabou de usar, para escondê-lo depois. */
function lembraSegredo(agenteId: Id, valor: string) {
  if (valor.length < 3) return
  let e = SEGREDOS_USADOS.get(agenteId)
  if (!e) {
    if (SEGREDOS_USADOS.size >= MAX_AGENTES_COM_SEGREDOS) {
      const primeiro = SEGREDOS_USADOS.keys().next().value
      if (primeiro) SEGREDOS_USADOS.delete(primeiro)
    }
    e = { valores: new Set(), vistoNaPagina: false }
    SEGREDOS_USADOS.set(agenteId, e)
  }
  e.valores.add(valor)
}

/** Troca por •••• cada valor do cofre que este agente já usou. */
export function escondeSegredos(agenteId: Id, t: string) {
  const e = SEGREDOS_USADOS.get(agenteId)
  if (!e) return t
  let r = t
  for (const v of [...e.valores].sort((a, b) => b.length - a.length)) r = r.split(v).join('••••')
  return r
}

/** Esconde os valores do cofre em tudo que a página devolve; se a página os mostrava, a foto fica retida. */
function escondePagina(agenteId: Id, r: RespostaPagina): RespostaPagina {
  const e = SEGREDOS_USADOS.get(agenteId)
  if (!e) return r
  const es = (t: string) => escondeSegredos(agenteId, t)
  const p = r.pagina
  const visto = es(JSON.stringify([r.feito, p])) !== JSON.stringify([r.feito, p])
  e.vistoNaPagina = visto
  return {
    ...r,
    feito: es(r.feito ?? ''),
    pagina: {
      ...p,
      url: es(p.url),
      titulo: es(p.titulo),
      texto: es(p.texto),
      links: p.links.map((l) => ({ texto: es(l.texto), href: es(l.href) })),
      campos: p.campos.map((c) => ({
        ...c,
        nome: es(c.nome),
        rotulo: es(c.rotulo),
        ...(c.valor === undefined ? {} : { valor: es(c.valor) }),
      })),
    },
  }
}

/** O endereço (sem esquema, caminho nem porta) a que um item do cofre está preso. */
export function hostDoSite(site: string) {
  return site
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/[/?#].*$/, '')
    .replace(/:\d+$/, '')
    .replace(/^\*\./, '')
}

/** A página em texto para o modelo: o essencial primeiro, o texto cortado no limite. */
export function descrevePagina(p: RespostaPagina['pagina'], limite: number) {
  const links = p.links
    .filter((l) => l.texto)
    .slice(0, 40)
    .map((l) => `- ${l.texto} → ${l.href}`)
    .join('\n')
  const campos = p.campos
    .slice(0, 40)
    .map((c) => `- ${c.tipo}${c.nome ? ` (${c.nome})` : ''}: ${c.rotulo || 'sem rótulo'}`)
    .join('\n')
  return [
    `${p.titulo || 'Sem título'} · ${p.url}`,
    p.texto.length > limite ? `${p.texto.slice(0, limite)}\n[… cortado]` : p.texto,
    links && `Links:\n${links}`,
    campos && `Campos e botões:\n${campos}`,
  ]
    .filter(Boolean)
    .join('\n\n')
}

/** Texto e uma foto da tela; se a foto falhar, só o texto. */
async function comFoto(ctx: Contexto, t: string): Promise<Saida> {
  try {
    const f = await foto(ctx, '')
    return typeof f === 'string' ? t : { texto: t, ...(f.imagem ? { imagem: f.imagem } : {}) }
  } catch {
    return t
  }
}

// ---- sites: o agente só abre os domínios liberados (se a pessoa restringiu)

/** O domínio está na lista do agente (o próprio ou um subdomínio dele)? */
export function siteLiberado(sites: string[] | null, url: string) {
  if (!sites) return true
  let host = ''
  try {
    host = new URL(url).hostname.toLowerCase()
  } catch {
    return false
  }
  return sites.some((d) => {
    const x = d
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '')
      .replace(/:\d+$/, '')
      .replace(/^\*\./, '')
    return x !== '' && (host === x || host.endsWith(`.${x}`))
  })
}

/**
 * Rede do agente (#527): cada salto passa pela lista de sites e pela conferência de destino.
 * Um host interno escrito na lista de sites do agente (ex.: localhost:11434) vale como exceção
 * explícita; a lista vazia ou nula nunca libera a rede interna.
 */
function rede(ctx: Contexto): OpcoesRede {
  return redeDoAgente(ctx.agente, ctx.rede)
}

/** As regras de rede de um agente fora de uma execução (a vigia de página confere sozinha). */
export function redeDoAgente(agente: Agente, base?: Omit<OpcoesRede, 'confere'>): OpcoesRede {
  const doAgente = (agente.sitesLiberados ?? []).map((d) =>
    d
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, ''),
  )
  return {
    ...base,
    excecoes: [...(base?.excecoes ?? []), ...doAgente.filter(Boolean)],
    confere: (u) => confereSite(agente, u),
  }
}

function confereSite(agente: Pick<Agente, 'sitesLiberados'>, url: string) {
  if (!siteLiberado(agente.sitesLiberados, url))
    throw new Error(
      `este site não está na sua lista de sites liberados (${(agente.sitesLiberados ?? []).join(', ') || 'nenhum'}); peça a uma pessoa para liberar`,
    )
}

// ---- cofre: logins e chaves que o agente usa sem nunca ver

/** O item do cofre que este agente pode usar, pelo nome. */
function itemDoCofre(ctx: Contexto, nome: string) {
  const it = ctx.db.itemCofrePorNome(ctx.agente.workspaceId, nome)
  if (!it) throw new Error(`não há "${nome}" no cofre`)
  if (it.agentes && !it.agentes.includes(ctx.agente.id))
    throw new Error(`você não tem permissão para usar "${nome}"`)
  if (it.expiraEm && it.expiraEm < Date.now())
    throw new Error(`"${nome}" venceu; peça a uma pessoa para trocar o valor no cofre`)
  return it
}

async function valorDoCofre(ctx: Contexto, id: Id) {
  const v = await ctx.cofre?.(id)
  if (!v) throw new Error('o cofre não está disponível neste servidor')
  // o histórico do item guarda quem usou (uma linha por hora, para não encher a auditoria)
  const it = ctx.db.itemCofre(id)
  if (it && (!it.usadoEm || it.usadoEm < Date.now() - 3_600_000))
    ctx.db.registra({
      workspaceId: ctx.agente.workspaceId,
      tipo: 'cofre.usado',
      atorTipo: 'agente',
      atorId: ctx.agente.id,
      resumo: `Usou ${it.nome}`,
      dados: { itemId: id },
    })
  ctx.db.marcaUsoCofre(id)
  lembraSegredo(ctx.agente.id, v)
  return v
}

/** O login só vale na página do site dele: confere o endereço aberto antes de pôr qualquer valor. */
async function confereSiteDoItem(ctx: Contexto, nome: string, site: string) {
  let url = ''
  try {
    url = (await naPagina(ctx, { acao: 'ler' })).pagina.url
  } catch {
    throw new Error(`não consegui conferir o site da página aberta; "${nome}" só vale em ${site}`)
  }
  if (!siteLiberado([site], url)) throw new Error(`"${nome}" só vale em ${site}; a página aberta é outra`)
}

FERRAMENTAS.push(
  {
    nome: 'cofre_listar',
    grupo: 'cofre',
    nivel: 'ler',
    descricao:
      'Lista os logins e chaves do cofre que você pode usar (só os nomes; os valores você nunca vê).',
    parametros: obj({}),
    risco: () => 'baixo',
    titulo: () => 'Ver o que há no cofre',
    async executa(ctx) {
      const itens = ctx.db
        .cofre(ctx.agente.workspaceId)
        .filter((i) => !i.agentes || i.agentes.includes(ctx.agente.id))
        .filter((i) => !i.expiraEm || i.expiraEm > Date.now())
      if (!itens.length) return 'O cofre está vazio para você.'
      return itens
        .map((i) =>
          i.tipo === 'login'
            ? `- login "${i.nome}": ${i.site}, usuário ${i.usuario}`
            : `- chave ${i.nome}${i.descricao ? `: ${i.descricao}` : ''} (use em rodar_comando com segredos: ["${i.nome}"])`,
        )
        .join('\n')
    },
  },
  {
    nome: 'cofre_digitar',
    grupo: 'cofre',
    // o item do cofre já é liberado agente por agente: quem pode pedir e recebeu o login pode usá-lo
    nivel: 'ler',
    descricao:
      'Põe o usuário ou a senha de um login do cofre (ou o valor de uma chave) num campo, sem você ver o valor. ' +
      'Com campo_da_pagina (o rótulo, o placeholder ou um seletor CSS, como "Senha" ou "#password"), preenche direto no navegador, e só na página do site do login. Senha e chave exigem campo_da_pagina; só o usuário pode ser digitado onde o cursor está. ' +
      'Use sempre isto para senha: navegador_preencher e tela_digitar nunca recebem senha.',
    parametros: obj(
      {
        nome: str('nome do item no cofre'),
        campo: { type: 'string', enum: ['usuario', 'senha'], description: 'o que pôr (chaves: senha)' },
        campo_da_pagina: str(
          'rótulo, placeholder ou seletor do campo no navegador (obrigatório para senha e chave)',
        ),
        enviar: { type: 'boolean', description: 'com campo_da_pagina, enviar o formulário depois' },
      },
      ['nome', 'campo'],
    ),
    risco: () => 'medio',
    titulo: (a) =>
      `Pôr ${a.campo === 'usuario' ? 'o usuário' : 'a senha'} de "${texto(a.nome)}"${texto(a.campo_da_pagina) ? ` em "${texto(a.campo_da_pagina).slice(0, 30)}"` : ''}${a.enviar ? ' e enviar' : ''}`,
    async executa(ctx, a) {
      const it = itemDoCofre(ctx, texto(a.nome))
      const site = it.tipo === 'login' ? hostDoSite(it.site ?? '') : ''
      if (it.tipo === 'login') {
        if (!site)
          throw new Error(`"${it.nome}" não tem site no cofre; peça a uma pessoa para pôr o site do login`)
        await confereSiteDoItem(ctx, it.nome, site)
      }
      const alvo = texto(a.campo_da_pagina).trim()
      if (!alvo && (a.campo !== 'usuario' || it.tipo !== 'login'))
        throw new Error(
          'senha e chave só entram com campo_da_pagina (o rótulo ou o seletor do campo de senha); não há digitação às cegas',
        )
      const valor = a.campo === 'usuario' && it.tipo === 'login' ? it.usuario : await valorDoCofre(ctx, it.id)
      const qual = a.campo === 'usuario' ? 'o usuário' : 'a senha'
      if (alvo) {
        const tipo = a.campo === 'usuario' ? 'usuario' : 'senha'
        const r = await naPagina(ctx, {
          acao: 'preencher',
          alvo,
          texto: valor,
          enviar: Boolean(a.enviar),
          campo: tipo,
          ...(site ? { site } : {}),
        })
        // o valor nunca volta ao agente, nem no texto da página
        const esconde = (t: string) => (valor.length >= 3 ? t.split(valor).join('••••') : t)
        const resposta = `Pus ${qual} de "${it.nome}" no campo "${alvo}"${a.enviar ? ' e enviei' : ''}.\n\n${esconde(descrevePagina(r.pagina, 2000))}`
        // com senha, só texto: uma foto poderia mostrar o valor se a página o exibir
        return tipo === 'senha' ? resposta : comFoto(ctx, resposta)
      }
      const m = maquinaLivre(ctx)
      await m.central.pede(m.id, { tipo: 'teclado', agente: ctx.agente.id, ...conv(ctx), texto: valor })
      return foto(ctx, `Digitei ${qual} de "${it.nome}".`)
    },
  },
)

FERRAMENTAS.push({
  nome: 'banco_consultar',
  grupo: 'cofre',
  nivel: 'escrever',
  descricao:
    'Consulta um banco Postgres cujo endereço (postgres://usuario:senha@host:5432/banco) está no cofre, sem ver o endereço. ' +
    'Só leitura: uma instrução por vez (SELECT, WITH, TABLE, VALUES, EXPLAIN ou SHOW), numa transação READ ONLY com 15 s de limite e até 200 linhas. ' +
    "Para saber as tabelas: SELECT table_schema, table_name FROM information_schema.tables WHERE table_schema NOT IN ('pg_catalog', 'information_schema'). " +
    'Filtre e agregue no SQL em vez de trazer tudo. Sem o banco no cofre, peça com cofre_pedir.',
  parametros: obj(
    {
      nome: str('nome do item no cofre com o endereço do banco'),
      sql: str('a consulta, uma instrução só'),
    },
    ['nome', 'sql'],
  ),
  risco: () => 'baixo',
  titulo: (a) => `Consultar ${texto(a.nome)}: ${texto(a.sql).replace(/\s+/g, ' ').slice(0, 120)}`,
  deFora: (a) => `banco ${texto(a.nome)}`,
  async executa(ctx, a) {
    const conferida = confereConsulta(texto(a.sql))
    if (!conferida.ok) throw new Error(conferida.motivo)
    const it = itemDoCofre(ctx, texto(a.nome))
    if (it.tipo !== 'chave')
      throw new Error(`"${it.nome}" é um login de site; o endereço do banco vai no cofre como chave`)
    const endereco = await valorDoCofre(ctx, it.id)
    const r = await consultaSoLeitura(endereco, texto(a.sql), ctx.sinal ? { sinal: ctx.sinal } : {})
    return formataLinhas(r.linhas, r.cortadas)
  },
})

FERRAMENTAS.push({
  nome: 'cofre_pedir',
  grupo: 'cofre',
  nivel: 'ler',
  pedePessoa: true,
  descricao:
    'Pede a uma pessoa um login ou uma chave que ainda não está no cofre (veja antes com cofre_listar). Ela digita num cartão da conversa, o valor vai direto para o cofre e você nunca o vê. Depois use com cofre_digitar ou nos segredos de rodar_comando.',
  parametros: obj(
    {
      tipo: {
        type: 'string',
        enum: ['login', 'chave'],
        description: 'login (usuário e senha de um site) ou chave',
      },
      nome: str('para chaves, em maiúsculas como GITHUB_TOKEN; para logins, um nome como "Painel da Stripe"'),
      site: str('login: endereço do site'),
      motivo: str('por que você precisa, em uma frase, para a pessoa decidir'),
    },
    ['tipo', 'nome', 'motivo'],
  ),
  risco: () => 'medio',
  titulo: (a) => `Pedir ${a.tipo === 'login' ? 'o login' : 'a chave'} "${texto(a.nome)}"`,
  async executa(ctx, a) {
    const it = ctx.db.itemCofrePorNome(ctx.agente.workspaceId, texto(a.nome))
    if (!it) throw new Error('a pessoa não guardou nada com esse nome')
    return it.tipo === 'login'
      ? `Guardado no cofre: login "${it.nome}" (usuário ${it.usuario || 'sem usuário'}). Para entrar, clique no campo e use cofre_digitar.`
      : `Guardada no cofre: ${it.nome}. Use em rodar_comando com segredos: ["${it.nome}"], ou cofre_digitar.`
  },
})

FERRAMENTAS.push({
  nome: 'navegador_reiniciar',
  grupo: 'computador',
  nivel: 'escrever',
  descricao:
    'Fecha o seu navegador quando ele travar, não responder ou ficar cheio de abas, para abrir de novo com navegador_abrir. Os logins ficam: o perfil é o mesmo.',
  parametros: obj({}),
  risco: () => 'baixo',
  titulo: () => 'Reiniciar o navegador',
  async executa(ctx) {
    const m = maquinaLivre(ctx)
    await m.central.pede(m.id, { tipo: 'navegador-fecha', agente: ctx.agente.id }, 20_000)
    return 'Navegador fechado. Abra de novo com navegador_abrir; os logins continuam.'
  },
})

const tamanhoLegivel = (b: number) =>
  b < 1024 ? `${b} B` : b < 1024 ** 2 ? `${Math.round(b / 1024)} KB` : `${(b / 1024 ** 2).toFixed(1)} MB`

/** Nome seguro para gravar na pasta do agente no servidor (o da máquina pode trazer qualquer coisa). */
const nomeDeArquivo = (n: string) =>
  n
    .replace(/[/\\\0]/g, '_')
    .replace(/^\.+/, '')
    .slice(0, 120) || 'arquivo'

FERRAMENTAS.push(
  {
    nome: 'navegador_baixados',
    grupo: 'computador',
    nivel: 'ler',
    descricao:
      'Lista o que o seu navegador baixou (planilhas, PDFs, relatórios), do mais novo ao mais velho. Depois de clicar em baixar, espere uns segundos e confira aqui.',
    parametros: obj({}),
    risco: () => 'baixo',
    // o nome do arquivo vem do site que o baixou: entra no envelope como dado (#1007)
    deFora: () => 'lista de downloads do navegador',
    titulo: () => 'Ver os downloads',
    async executa(ctx) {
      const m = ctx.maquina
      if (!m) throw new Error('você não tem uma máquina')
      const r = await m.central.pede<RespostaBaixados>(
        m.id,
        { tipo: 'baixados', agente: ctx.agente.id },
        20_000,
      )
      if (!r.arquivos.length)
        return 'Nenhum download terminado ainda. Se acabou de clicar em baixar, espere uns segundos e olhe de novo.'
      const agora = Date.now()
      return r.arquivos
        .map(
          (a) =>
            `- ${a.nome} · ${tamanhoLegivel(a.tamanho)} · há ${Math.max(0, Math.round((agora - a.em) / 60_000))} min`,
        )
        .join('\n')
    },
  },
  {
    nome: 'entregar_baixado',
    grupo: 'computador',
    nivel: 'ler',
    descricao:
      'Entrega na conversa um arquivo que o seu navegador baixou (veja o nome em navegador_baixados). Ele vira um cartão para a pessoa abrir e baixar, e fica também na sua pasta, em baixados/. Até 10 MB.',
    parametros: obj(
      { nome: str('o nome do arquivo, como aparece em navegador_baixados'), titulo: str('título curto') },
      ['nome'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Entregar ${texto(a.titulo, texto(a.nome))}`,
    async executa(ctx, a) {
      const m = ctx.maquina
      if (!m) throw new Error('você não tem uma máquina')
      const r = await m.central.pede<RespostaBaixado>(
        m.id,
        { tipo: 'baixado', agente: ctx.agente.id, nome: texto(a.nome) },
        60_000,
      )
      const caminho = `baixados/${nomeDeArquivo(r.nome)}`
      const alvo = dentro(ctx.pasta, caminho)
      await mkdir(dirname(alvo), { recursive: true })
      const bytes = Buffer.from(r.base64, 'base64')
      await writeFile(alvo, bytes)
      const formato = extname(caminho).slice(1).toLowerCase() || 'bin'
      const e = ctx.db.criaEntrega({
        workspaceId: ctx.agente.workspaceId,
        agenteId: ctx.agente.id,
        execucaoId: ctx.execucao.id,
        titulo: texto(a.titulo, r.nome),
        formato,
        caminho,
        tamanho: bytes.length,
      })
      ctx.partes.push({
        tipo: 'entrega',
        entregaId: e.id,
        titulo: e.titulo,
        formato,
        resumo: resumoDeArquivo(formato, bytes, bytes.length),
      })
      ctx.avisa({ tipo: 'entrega', entrega: e })
      return `Entrega criada: ${e.titulo} (${tamanhoLegivel(bytes.length)}). A pessoa já pode abrir na conversa.`
    },
  },
)

/** Espera a pessoa largar a tela (o cartão responde antes de a sessão fechar), por até `ms`. */
async function esperaTelaLivre(ctx: Contexto, ms = 15_000) {
  const m = ctx.maquina
  if (!m) return false
  const fim = Date.now() + ms
  while (Date.now() < fim) {
    if (!m.central.assumidaPor(m.id, ctx.agente.id)) return true
    await Bun.sleep(500)
  }
  return !m.central.assumidaPor(m.id, ctx.agente.id)
}

FERRAMENTAS.push({
  nome: 'pedir_ajuda_na_tela',
  grupo: 'computador',
  nivel: 'ler',
  pedePessoa: true,
  categoria: 'agentes',
  descricao:
    'Pede a uma pessoa que assuma a sua tela e faça algo que só ela pode: entrar numa conta, um código que chegou no celular dela, uma verificação "não sou um robô", aceitar um termo, escolher entre contas. ' +
    'Ela abre a sua tela pela conversa, faz e devolve; você espera e depois segue do ponto onde ela deixou. ' +
    'Deixe a tela na página certa antes de pedir e diga exatamente o que precisa. Nunca tente resolver verificação de robô sozinho.',
  parametros: obj(
    {
      o_que: str('o que a pessoa precisa fazer, numa frase: "Entrar na conta Google da empresa"'),
      detalhe: str('opcional: onde está, o que já tentou, o que fazer depois'),
    },
    ['o_que'],
  ),
  risco: () => 'baixo',
  titulo: (a) => `Preciso de você na tela: ${texto(a.o_que).slice(0, 160)}`,
  async executa(ctx) {
    const ap = ctx.chamadaId ? ctx.db.aprovacaoDaChamada(ctx.execucao.id, ctx.chamadaId) : null
    const quem = ap?.decididaPor ? (ctx.db.pessoa(ap.decididaPor)?.nome ?? 'A pessoa') : 'A pessoa'
    const nota = ap?.resposta && ap.resposta !== 'feito' ? ` Recado: ${ap.resposta}` : ''
    const base = `${quem} fez o que você pediu na tela e devolveu o controle.${nota} Olhe de novo antes de seguir: a página pode ter mudado.`
    if (!(await esperaTelaLivre(ctx)))
      return `${base} A tela ainda está com ${quem}; espere ou siga só com comandos.`
    try {
      return await foto(ctx, base)
    } catch {
      return base
    }
  },
})

// as do braço direito (gestão do time) ficam num arquivo à parte
FERRAMENTAS.push(...FERRAMENTAS_GESTAO)

/**
 * Ferramenta que pede uma ação de uma pessoa (assumir a tela, entrar numa conta): o pedido não
 * expira com o prazo das aprovações de risco, porque esperar não é recusar.
 */
export const pedeUmaPessoa = (nome: string) => FERRAMENTAS.some((f) => f.nome === nome && f.pedePessoa)

export function disponiveis(acessos: Record<string, Acesso>): Ferramenta[] {
  return FERRAMENTAS.filter((f) => {
    const a = acessos[f.grupo] ?? 'nenhum'
    return a === 'escrever' || (a === 'ler' && f.nivel === 'ler')
  })
}

/** A ação como a política de autonomia enxerga. */
export const acaoDe = (f: Ferramenta, args: Record<string, unknown>): Acao => ({
  ferramenta: f.nome,
  categoria: f.categoria ?? categoriaDe({ nome: f.nome, grupo: f.grupo, doApp: f.grupo.startsWith('app') }),
  risco: f.risco(args),
  nivel: f.nivel,
  ...(f.pedePessoa ? { pedePessoa: true } : {}),
})

/**
 * "Liberar sempre" de ferramenta de app guarda `nome@impressão` (ADR 0047): só vale enquanto a
 * definição atual tem a mesma impressão. Sem impressão (registro antigo) ou com outra, cai.
 */
export function sempreValido(lista: string[], kit: Ferramenta[]): string[] {
  const apps = new Map(kit.filter((f) => f.impressao).map((f) => [f.nome, f.impressao]))
  return lista.flatMap((e) => {
    const i = e.indexOf('@')
    if (i < 0) return apps.has(e) ? [] : [e]
    const nome = e.slice(0, i)
    return apps.get(nome) === e.slice(i + 1) ? [nome] : []
  })
}

/** As camadas de autonomia de um agente: workspace, setor dele e o próprio agente. */
export function camadasDe(
  agente: Agente,
  ws: Workspace,
  setor: Setor | null,
  kit: Ferramenta[] = [],
): CamadasAutonomia {
  return {
    workspace: ws.ajustes.autonomia,
    setor: setor ? { nome: setor.nome, politica: setor.autonomia } : null,
    agente: {
      nome: agente.nome,
      politica: agente.autonomia,
      sempreAprovado: sempreValido(agente.sempreAprovado, kit),
    },
  }
}

export const pastaDoAgente = (dataDir: string, agenteId: string) => join(dataDir, 'agentes', agenteId)
/** Onde o servidor guarda um anexo enviado numa conversa (ADR 0068). */
export const caminhoDoAnexo = (dataDir: string, workspaceId: string, anexoId: string) =>
  join(dataDir, 'anexos', workspaceId, anexoId)

const normaliza = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/**
 * A tarefa: a que o agente mandou pelo número, ou a da execução atual. Antes só valia a da
 * execução, e quem trabalhava numa tarefa pela conversa não conseguia guardar prova nem marcar
 * item.
 */
function tarefaDa(ctx: Contexto, a: Record<string, unknown> = {}) {
  const numero = Number(a.tarefa)
  if (a.tarefa !== undefined && a.tarefa !== null && a.tarefa !== '') {
    const t = Number.isInteger(numero)
      ? ctx.db.tarefas(ctx.agente.workspaceId).find((x) => x.numero === numero)
      : undefined
    if (!t) throw new Error(`não há tarefa #${a.tarefa} no quadro`)
    return t
  }
  const t = ctx.execucao.tarefaId ? ctx.db.tarefa(ctx.execucao.tarefaId) : null
  if (!t) throw new Error('diga de qual tarefa do quadro, pelo número, em tarefa (por exemplo tarefa: 3)')
  return t
}
