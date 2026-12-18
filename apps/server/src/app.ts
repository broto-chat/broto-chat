import { createHash, timingSafeEqual } from 'node:crypto'
import { join } from 'node:path'
import { type Config, VERSAO } from '@broto/config'
import type { Banco } from '@broto/db'
import type { Apps, GanchosGestao, Motor } from '@broto/motor'
import { type Aviso, descreveErro, type Id, type Workspace } from '@broto/tipos'
import { type Context, Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { serveStatic } from 'hono/bun'
import { secureHeaders } from 'hono/secure-headers'
import type { AgendaGoogle } from './agendaGoogle'
import { Atualizador } from './atualizacao'
import { pessoaDoPedido } from './auth'
import type { Cifra } from './cifra'
import { criaEnviador, type Enviador } from './email'
import { Central } from './eventos'
import type { GithubApp } from './githubApp'
import { ErroPedido, type Vars } from './http/pedido'
import { criaPermissoes } from './http/permissoes'
import { registraRotas } from './http/registro'
import { BloqueioTotp, ipDoPedido, Limitador, limitaPorIp } from './limite'
import { LoginsClaude } from './loginClaude'
import { criaAvisosForaDoApp } from './montagem/avisos'
import { ambienteDe, criaChaves, criaContasIa } from './montagem/contasIa'
import { criaGithub } from './montagem/github'
import { criaMaquinaDoTime, criaMaquinas, criaQuemDecideAgente } from './montagem/maquinas'
import { criaApps, criaLiga, criaMotor, preencheGanchosGestao } from './montagem/motor'
import { criaTelegram } from './montagem/telegram'
import { criaTravaDeDisco } from './montagem/travaDeDisco'
import { criaUso } from './montagem/uso'
import { criaVoz } from './montagem/voz'
import { criaNuvens, type ProvedorNuvem } from './nuvem'
import { caminhoSeguro, criaLog, type Log, Metricas, observa, RegistroErros } from './observabilidade'
import { PreviasDeLink } from './previaLink'
import { PedidosDeSenha } from './recuperaSenha'
import { criaRelogios, encerraTudo } from './relogios'
import { type lerDisco, registraVersao } from './saude'
import { aleatorio } from './sso'
import { passaTravado, textoDaTrava } from './travaDeDisco'
import type { VozLocal } from './vozLocal'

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
  const log = d.log ?? criaLog(cfg.LOG_NIVEL, cfg.LOG_FORMATO)
  const metricas = new Metricas()
  const erros = d.erros ?? new RegistroErros()
  const { chaves, carregaChaves } = criaChaves(db, cifra)
  const loginsClaude =
    d.loginsClaude ??
    new LoginsClaude({ dataDir: cfg.DATA_DIR, bin: cfg.CLAUDE_BIN, novoId: () => aleatorio(12) })
  const contas = criaContasIa({ db, cfg, chaves, loginsClaude, log, avisa: (ws, a) => avisa(ws, a) })
  const ambiente = ambienteDe(cfg)
  let tokenGithub: ((ws: Id) => Promise<string>) | null = null
  const apps =
    d.apps ??
    criaApps({
      db,
      cfg,
      cifra,
      central,
      tokenGithubApp: (ws) => {
        if (!tokenGithub) throw new Error('o app do GitHub não está ligado neste servidor')
        return tokenGithub(ws)
      },
    })
  const permissoesDoPedido = criaPermissoes({ db, avisa: (ws, a) => avisa(ws, a) })
  const quemDecideAgente = criaQuemDecideAgente(db, permissoesDoPedido.contextoDe)
  const maquinas = criaMaquinas({ db, cfg, central, log, motor: () => motor, quemDecideAgente })
  const ganchosGestao: GanchosGestao = {}
  let avisaDoMotor = (ws: Id, a: Aviso) => central.avisa(ws, a)
  const motor =
    d.motor ??
    criaMotor({
      db,
      cfg,
      cifra,
      apps,
      maquinas,
      chaves,
      ambiente,
      contas,
      ganchos: ganchosGestao,
      avisa: (ws, a) => avisaDoMotor(ws, a),
      registraErro: (wsId, e, onde) => {
        erros.registra('servidor', e, onde, wsId)
      },
      maquinaDoTime: (ws) => maquinaDoTime(ws),
    })
  const enviador = d.enviador ?? criaEnviador(cfg.SMTP_URL, cfg.SMTP_DE)
  preencheGanchosGestao({
    ganchos: ganchosGestao,
    db,
    cfg,
    enviador,
    log,
    apps,
    maquinas,
    avisa: (ws, a) => avisa(ws, a),
  })
  const porEmail = criaAvisosForaDoApp({
    db,
    cfg,
    cifra,
    enviador,
    log,
    permissoes: permissoesDoPedido,
    ...(d.buscaPush ? { buscaPush: d.buscaPush } : {}),
  })
  const telegram = criaTelegram({
    db,
    cfg,
    cifra,
    ...(d.fetchTelegram ? { fetchTelegram: d.fetchTelegram } : {}),
    app: () => app,
  })
  const avisa = (ws: Id, a: Aviso) => {
    central.avisa(ws, a)
    porEmail(ws, a)
    telegram.aviso(ws, a)
  }
  avisaDoMotor = avisa

  const app = new Hono<{ Variables: Vars }>()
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

  const travaDeDisco = criaTravaDeDisco({ db, cfg, central, log, motor, maquinas, relogios, disco: d.disco })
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

  // ---- o app de computador que ligou este servidor (rotas que só ele abre, pelo APP_TOKEN)
  const doApp = (c: Context) => {
    const t = c.req.header('x-broto-app') ?? ''
    const certo = cfg.APP_TOKEN ?? ''
    if (!certo || !timingSafeEqual(hashDe(t), hashDe(certo))) throw new ErroPedido(404, 'Não encontrado.')
  }

  const DIR_MAQUINA = join(import.meta.dir, '..', '..', 'maquina')

  // ---- conta

  const seguro = cfg.PUBLIC_URL.startsWith('https')

  // esqueci a senha (#710): link por e-mail, de uso único, que vence em 30 min
  const pedidosDeSenha = new PedidosDeSenha()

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

  const { precoDe, donoDe, usoDaPessoa, validaOrganizacao } = criaUso(db)
  // prévia de um link nas mensagens: o servidor lê o <head> da página, sem rede interna (ADR 0063)
  const previas =
    d.previas ??
    new PreviasDeLink({
      proibidos: ['localhost', '127.0.0.1', '::1', '0.0.0.0'].map((h) => `${h}:${cfg.PORT}`),
    })

  const voz = criaVoz({
    db,
    cfg,
    log,
    chaves,
    ambiente,
    ...(d.vozLocal ? { vozLocal: d.vozLocal } : {}),
    ...(d.buscaVoz ? { buscaVoz: d.buscaVoz } : {}),
  })

  const nuvens = d.nuvens ?? criaNuvens()

  relogios.aCada(() => db.expiraGravacoes(), 60_000)
  const liga = criaLiga({ db, apps, avisa })

  const { entregaGithub, vigiaGithub, avisoRotinaGithub, ligaFerramentasGithub } = criaGithub({
    db,
    apps,
    motor,
    relogios,
    travaDeDisco,
    avisa,
    liga,
    busca: d.buscaGithub ?? fetch,
  })

  const githubApp: GithubApp = {
    token: (ws) => fundo.githubApp.token(ws),
    estado: (ws) => fundo.githubApp.estado(ws),
  }
  tokenGithub = githubApp.token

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
    voz,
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
    entregaGithub,
    ligaFerramentasGithub,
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

  const { maquinaDoTime, religaMaquinas } = criaMaquinaDoTime({ db, cfg, cifra, log, maquinas, avisa })

  const confereContasIaAntigas = () => {
    for (const w of db.todosWorkspaces()) fundo.confereEnderecosContasIa(w.id)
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
