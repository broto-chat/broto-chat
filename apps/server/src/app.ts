import { createHash, timingSafeEqual } from 'node:crypto'
import { resolveTxt } from 'node:dns/promises'
import { mkdirSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { totalmem } from 'node:os'
import { isAbsolute, join } from 'node:path'
import {
  type Config,
  cadastroAberto,
  conexoesStdio,
  execucoesSimultaneas,
  infoDoBuild,
  VERSAO,
  VERSAO_MINIMA_APP,
} from '@broto/config'
import type { Banco } from '@broto/db'
import {
  Apps,
  aplicaItem,
  type CodigoErroConta,
  caminhoDoAnexo,
  confereDesfazer,
  confereItem,
  dentro,
  descobreRuntimes,
  descreve,
  desfaz,
  type ErroDeConta,
  ErroDecisao,
  ErroHabilidade,
  type EscolhaDeConta,
  escopoDoMotor,
  type GanchosGestao,
  lerLaco,
  linhaDeAnexos,
  Motor,
  nomeDeHabilidade,
  nomeDeSlug,
  pastaDoAgente,
  permissaoParaDesfazer,
  proxima,
  STDIO_DESLIGADO,
  segredosDaConexao,
  slugLivre,
  testaCapacidade,
  valida,
} from '@broto/motor'
import {
  type AcaoCanal,
  type Agente,
  type AjustesSso,
  type Aprovacao,
  type AudioDeReuniao,
  AVISO_REUNIAO_ANTES_MS,
  type Aviso,
  agentesVisiveis,
  aparenciaAutomatica,
  aprovaSoNoApp,
  argsSemSegredo,
  CATALOGO_APPS,
  type CabecalhoConexao,
  type CargoTime,
  type CategoriaAcao,
  CHAPEUS_BROTO,
  CORES_BROTO,
  type Conexao,
  type ContaIa,
  type ContextoPermissao,
  type Conversa,
  cabecalhoInvalido,
  caminhoDoClaudeCode,
  casaComRotina,
  chaveApp,
  confereSensivel,
  contaEnquete,
  conversaEmMarkdown,
  criaCiclo,
  custo,
  DELEGACAO_ABERTA,
  DESFAZER_ESCOPO_MS,
  DIAS_DO_AUDIO_DA_REUNIAO,
  deMarkdown,
  deSkillMd,
  descreveErro,
  descreveQuandoGithub,
  destinoDoPedido,
  EMOJIS_DE_REACAO,
  type Entrega,
  type Evento,
  type EventoAgenda,
  type EventoGithub,
  EXPRESSOES_BROTO,
  type Execucao,
  escopoDe,
  expressaoAutomatica,
  filtraPassos,
  GRUPOS_FERRAMENTAS,
  gerenciaAgente,
  HABILIDADES_PRONTAS,
  horaNoFuso,
  type Id,
  INICIADORES,
  INICIADORES_SEM_OLHAR,
  type IniciadorEvento,
  type Integracao,
  inicioDoMes,
  instrucaoDosPassos,
  LIMITES_PACOTE,
  leEventoGithub,
  lePacote,
  leQuandoGithub,
  limiteDe,
  type Mensagem,
  type MensagemAgendada,
  MODELOS_REUNIAO,
  MODELOS_VOZ_LOCAIS,
  type ModeloReuniao,
  type Mudanca,
  marcadosNoTexto,
  montaCaixa,
  montaLaco,
  montaOperacao,
  PERMISSOES,
  type Permissao,
  type Pessoa,
  PROVEDORES,
  type Preferencias,
  type Proposta,
  type Provedor,
  pacoteDoClaudeCode,
  paraMarkdown,
  paraSkillMd,
  pareceTexto,
  permissoesDe,
  podeAprovar,
  podeFalar,
  podeNoCanal,
  podeReduzir,
  quandoGithub,
  quemRespondeSemMarca,
  type RespostaLaco,
  type RespostaSaude,
  type ResumoAntes,
  type Reuniao,
  type Rotina,
  redige,
  type Setor,
  type SituacaoAgenda,
  type SituacaoVoz,
  SSO_PADRAO,
  saudeDo,
  setoresVisiveis,
  simboloDeWorkspaceValido,
  somaUsoPorPessoa,
  TENTATIVAS_DO_TRECHO,
  TIPOS_DE_PASSO,
  TODAS_PERMISSOES,
  type TrechoReuniao,
  urlSemSegredo,
  VERSAO_PRECOS,
  VERSAO_PROTOCOLO,
  type Workspace,
} from '@broto/tipos'
import { type Context, Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { serveStatic } from 'hono/bun'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { secureHeaders } from 'hono/secure-headers'
import { streamSSE } from 'hono/streaming'
import { z } from 'zod'
import { AgendaDesligada, AgendaGoogle, ehReuniao, type LigacaoGoogle } from './agendaGoogle'
import { Atualizador } from './atualizacao'
import { apagaAudios, guardaAudio, leAudio } from './audiosDeReuniao'
import { emJsonLines, enviaAuditoria, eventoExportado, periodoDaAuditoria } from './auditoria-exporta'
import {
  abreSessao,
  abreSessaoDoApp,
  confereSenha,
  fechaSessao,
  hashDaSessao,
  hashDoToken,
  hashSenha,
  linkTotp,
  nomeDoNavegador,
  novoSegredoTotp,
  novoTokenPessoal,
  passoTotp,
  pessoaDoPedido,
} from './auth'
import {
  aprovacaoPara,
  avisoVisivel,
  entregaVisivel,
  execucaoPara,
  MUDA_VISAO,
  type VisaoDoAviso,
} from './avisoVisivel'
import type { Cifra } from './cifra'
import { apagaCopiasAntigas, nomeDaCopia, ocupacao, pastaDasCopias } from './copiasDoServidor'
import { criaEnviador, type Enviador } from './email'
import {
  ipPrivadoLiberado,
  MOTIVO_ENDERECO_CONTA,
  recusaEnderecoLocal,
  recusaEnderecoNuvem,
} from './enderecoLocal'
import {
  Bilhetes,
  DURACAO_ENTRADA_LOCAL_MS,
  entradaLocalLigada,
  pedidoDoProprioComputador,
  VALIDADE_TICKET_MS,
} from './entradaLocal'
import { Central } from './eventos'
import { exportaTime } from './exportaTime'
import { rotasGithubApp } from './githubApp'
import { aplica, cerebroDosImportados, contagem, planeja } from './importaTime'
import { BloqueioTotp, ipDoPedido, Limitador, limitaPorIp, recusaComEspera } from './limite'
import { LimiteHora, MAX_DISPAROS_HORA } from './limiteGithub'
import { type Entrada, LoginsClaude, pastaDaConta } from './loginClaude'
import { CentralMaquinas, hashToken, novoToken } from './maquinas'
import { catalogoDaPessoa, respondeMcp } from './mcp'
import { notasDaVersao } from './notasVersao'
import { criaNuvens, inicioDaVps, nomeDeHost, type ProvedorNuvem } from './nuvem'
import {
  caminhoSeguro,
  criaLog,
  type Log,
  Metricas,
  observa,
  RegistroErros,
  tokenMetricasCerto,
} from './observabilidade'
import {
  BilhetesDePareamento,
  DURACAO_SESSAO_CELULAR_MS,
  enderecoDoPareamento,
  VALIDADE_PAREAMENTO_MS,
} from './pareamento'
import { PreviasDeLink } from './previaLink'
import { ehDoApp, enviaPushApp, PREFIXO_APP, tokenDoAppValido } from './pushApp'
import { PedidosDeSenha, rotasSenha } from './recuperaSenha'
import {
  corrigeNome,
  cruzam,
  extraiAcoes,
  leResumoAntes,
  marcaAcaoNoResumo,
  materialDaReuniao,
  materialDeVarias,
  notasDoResumoAntes,
  pedidoAntesDaReuniao,
  pedidoDePergunta,
  pedidoDeResumo,
  resumoSemIa,
  SISTEMA_ANTES_DA_REUNIAO,
  SISTEMA_MUDA_NOTAS,
  SISTEMA_PERGUNTA_REUNIAO,
  separaTitulo,
  sistemaDoResumo,
  transcricaoEmTexto,
} from './reunioes'
import { rotasSso, SEGREDO_SSO, workspacesDoDominio } from './rotasSso'
import {
  type EstadoVersao,
  lerDisco,
  montaSaude,
  registraCopia,
  registraVersao,
  type UltimaCopia,
} from './saude'
import { hashTokenScim, novoTokenScim, rotasScim } from './scim'
import { achaSkills, arquivosDoGithub, leLinkDoGithub } from './skillsDoGithub'
import { aleatorio, descobre } from './sso'
import { PonteTelegram } from './telegram'
import { contextoDoLado, limpaTranscricao, tiraEco, valeTrocar } from './transcricaoDaReuniao'
import { emGb, passaTravado, TravaDeDisco, textoDaTrava } from './travaDeDisco'
import { urlInsegura } from './urlSegura'
import { VigiaGithub } from './vigiaGithub'
import { escolheMotorDeVoz, type MotorEscolhido, transcreve } from './voz'
import { lePcm, VozLocal } from './vozLocal'
import { type AvisoPush, chavesVapid, cifraCorpo, endpointValido, enviaPush, type Inscricao } from './webpush'

type Vars = { pessoa: Pessoa; workspace: Workspace; cargo: string }
/** o que as conferências de permissão leem do pedido: dá para montar fora de um pedido (agendadas) */
type ComQuem = Pick<Context<{ Variables: Vars }>, 'get'>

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
  /** troca a leitura do espaço em disco (testes) */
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

const laco = (h: string) => h === 'localhost' || h === '127.0.0.1' || h === '[::1]'

/** o maior corpo que a API aceita (10 MB); mais que isso volta 413 */
const LIMITE_CORPO = 10 * 1024 * 1024

const SEGREDOS = [
  'ANTHROPIC_API_KEY',
  'OPENAI_API_KEY',
  'OPENAI_BASE_URL',
  'OLLAMA_URL',
  // transcrição das mensagens de voz (ADR 0077): sem estes, usa a conta OpenAI ou Groq acima
  'VOZ_URL',
  'VOZ_API_KEY',
  'VOZ_MODELO',
  // busca na web dos agentes (ADR 0074): sem nenhum dos dois, vai pelo DuckDuckGo
  'BRAVE_API_KEY',
  'SEARXNG_URL',
] as const

/** Lê o corpo e valida; em erro devolve 400 com a mensagem do zod. */
async function corpo<T extends z.ZodType>(
  c: { req: { json: () => Promise<unknown> } },
  esquema: T,
): Promise<z.infer<T>> {
  const bruto = await c.req.json().catch(() => ({}))
  const r = esquema.safeParse(bruto)
  if (!r.success) throw new ErroPedido(400, z.prettifyError(r.error))
  return r.data
}

/**
 * Login só com corpo JSON: um formulário de outro site só consegue mandar text/plain,
 * form-urlencoded ou multipart sem pré-voo, e assim logaria a vítima numa conta alheia (login CSRF).
 */
function exigeJson(c: { req: { header: (n: string) => string | undefined } }) {
  const tipo = (c.req.header('content-type') ?? '').split(';')[0]?.trim().toLowerCase()
  if (tipo !== 'application/json') throw new ErroPedido(415, 'Envie o corpo como application/json.')
}

/** Nome de arquivo seguro para guardar e mostrar: sem pasta, sem controle, até 120 caracteres. */
export function nomeDeAnexo(bruto: string) {
  const base = bruto.split(/[\\/]/).pop() ?? ''
  // caracteres de controle (abaixo de espaço, e o DEL) e os que o Windows não aceita saem
  const limpo = [...base]
    .filter((ch) => ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) !== 127 && !'<>:"|?*'.includes(ch))
    .join('')
    .replace(/^\.+/, '')
    .trim()
  if (!limpo) return ''
  if (limpo.length <= 120) return limpo
  const ext = limpo.match(/\.[a-z0-9]{1,8}$/i)?.[0] ?? ''
  return limpo.slice(0, 120 - ext.length) + ext
}

/** O tipo que fica gravado: o do navegador se parecer um tipo, senão pela extensão. */
export function tipoDeAnexo(dito: string, nome: string) {
  const t = dito.trim().toLowerCase()
  if (/^[a-z]+\/[a-z0-9.+-]+$/.test(t)) return t
  const ext = nome.split('.').pop()?.toLowerCase() ?? ''
  const porExt: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif',
    pdf: 'application/pdf',
    txt: 'text/plain',
    md: 'text/markdown',
    csv: 'text/csv',
    json: 'application/json',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  }
  return porExt[ext] ?? 'application/octet-stream'
}

class ErroPedido extends Error {
  constructor(
    readonly status: 400 | 401 | 403 | 404 | 409 | 415 | 502,
    msg: string,
  ) {
    super(msg)
  }
}

const nome = z.string().trim().min(1).max(80)

/** Rotina como a tela vê: sem o segredo do endereço (ele só vai em `url`, uma vez). */
const semSegredo = (r: Rotina) => ({ ...r, token: null })

const comDescricao = <T extends { quando: string; gatilho?: string }>(r: T) => ({
  ...r,
  descricao:
    r.gatilho === 'webhook'
      ? 'quando chamarem o endereço'
      : r.gatilho === 'github'
        ? descreveQuandoGithub(r.quando)
        : r.quando === 'uma vez'
          ? 'uma vez'
          : descreve(r.quando),
})

/** Segredo do endereço de um webhook: 24 bytes aleatórios em base64url. */
const tokenDeGatilho = () => Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString('base64url')
const MODO = z.enum(['tudo', 'escrita', 'arriscado', 'automatico', 'autonomo'])
const esquemaPolitica = z.object({
  modo: MODO.nullable(),
  regras: z
    .array(
      z.object({
        alvo: z
          .string()
          .max(140)
          .regex(/^(cat:[a-z]+|ferramenta:[\w.:-]+)$/) as z.ZodType<
          `cat:${CategoriaAcao}` | `ferramenta:${string}`
        >,
        decisao: z.enum(['permitir', 'perguntar', 'negar']),
      }),
    )
    .max(100),
  temporario: z.object({ modo: MODO, ate: z.number().int().positive() }).nullable(),
})
const esquemaPoliticaWs = esquemaPolitica.extend({
  modo: MODO,
  teto: MODO,
  expiraEm: z
    .number()
    .int()
    .min(5)
    .max(60 * 24 * 30)
    .nullable(),
  verificador: z.enum(['regras', 'modelo']).optional(),
})

const esquemaSso = z.object({
  ativo: z.boolean(),
  emissor: z.union([z.literal(''), z.url().max(300)]),
  clienteId: z.string().trim().max(300),
  dominios: z
    .array(
      z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/),
    )
    .max(20),
  exigir: z.boolean(),
  provisionar: z.boolean(),
  cargoPadrao: z.enum(['admin', 'membro']),
  grupos: z
    .array(
      z.object({
        grupo: z.string().trim().min(1).max(200),
        cargoTimeId: z.string().nullable(),
        setorId: z.string().nullable(),
      }),
    )
    .max(100),
  protocolo: z.enum(['oidc', 'saml']).default('oidc'),
  saml: z
    .object({
      entrada: z.union([z.literal(''), z.url().max(500)]),
      emissor: z.string().trim().max(300),
      certificado: z.string().trim().max(10_000),
    })
    .default({ entrada: '', emissor: '', certificado: '' }),
  scim: z.boolean().default(false),
})

/** O que de SSO aparece no painel: quem não cuida dos ajustes vê só se está ligado. */
function ssoPublico(s: AjustesSso, perms: Set<Permissao>): AjustesSso {
  if (perms.has('workspace.ajustes')) return s
  return { ...SSO_PADRAO, ativo: s.ativo, dominios: s.dominios, exigir: s.exigir, protocolo: s.protocolo }
}

const esquemaAgente = z.object({
  nome,
  funcao: z.string().trim().max(120).default(''),
  cor: z.enum(CORES_BROTO).default('ouro'),
  expressao: z.enum(EXPRESSOES_BROTO).optional(),
  chapeu: z.enum(CHAPEUS_BROTO).optional(),
  instrucoes: z.string().max(40_000).default(''),
  provedor: z.enum(['demo', 'anthropic', 'openai', 'ollama', 'claude-code']).default('demo'),
  modelo: z.string().trim().min(1).max(120).default('demo'),
  esforco: z.enum(['baixo', 'medio', 'alto']).default('medio'),
  acessos: z.record(z.string(), z.enum(['nenhum', 'ler', 'escrever'])).optional(),
  reserva: z
    .object({
      provedor: z.enum(['demo', 'anthropic', 'openai', 'ollama', 'claude-code']),
      modelo: z.string().trim().min(1).max(120),
    })
    .nullable()
    .optional(),
  maquinaId: z.string().nullable().optional(),
  setorId: z.string().nullable().optional(),
  respondeA: z.string().nullable().optional(),
  responsavelId: z.string().nullable().optional(),
  quemFala: z
    .object({
      todos: z.boolean(),
      cargos: z.array(z.string().max(60)).max(100),
      pessoas: z.array(z.string().max(60)).max(500),
    })
    .optional(),
  pausado: z.boolean().optional(),
  modeloReserva: z
    .array(
      z.object({
        provedor: z.enum(['demo', 'anthropic', 'openai', 'ollama', 'claude-code']),
        modelo: z.string().trim().min(1).max(120),
        contaId: z.string().max(80).nullable().optional(),
      }),
    )
    .max(3)
    .optional(),
  politicaTroca: z.enum(['perguntar', 'automatico', 'nunca']).optional(),
  /** conta de IA fixa (ADR 0029); null volta para automática */
  contaIaId: z.string().max(80).nullable().optional(),
  somenteLocal: z.boolean().optional(),
  limiteMensal: z.number().positive().max(1_000_000).nullable().optional(),
  limiteExecucoes: z.number().int().positive().max(10_000_000).nullable().optional(),
  sitesLiberados: z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(253)
        .regex(/^(\*\.)?[a-z0-9.-]+$/i, 'use só o domínio, como github.com'),
    )
    .max(200)
    .nullable()
    .optional(),
})

/**
 * O servidor do broto.chat: API em /api, tempo real em /api/w/:ws/eventos (SSE) e, em
 * produção, o front compilado. Um processo só.
 */
const PROVEDORES_LOCAIS = ['ollama', 'demo']
/** Agente "somente local" nunca usa a nuvem: nem como cérebro nem como reserva. */
function validaSomenteLocal(
  provedor: string,
  reserva: { provedor: string } | null | undefined,
  modeloReserva: { provedor: string }[] = [],
) {
  if (
    !PROVEDORES_LOCAIS.includes(provedor) ||
    (reserva && !PROVEDORES_LOCAIS.includes(reserva.provedor)) ||
    modeloReserva.some((m) => !PROVEDORES_LOCAIS.includes(m.provedor))
  ) {
    throw new ErroPedido(400, 'Agente somente local só pode usar provedor local, também na reserva.')
  }
}

/** Reservas em ordem de tentativa: sem repetir o mesmo modelo na mesma conta. */
function validaModeloReserva(
  lista: { provedor: string; modelo: string; contaId?: string | null }[] | undefined,
) {
  const vistos = new Set<string>()
  for (const m of lista ?? []) {
    const k = `${m.contaId ?? ''}|${m.provedor}|${m.modelo}`
    if (vistos.has(k)) throw new ErroPedido(400, 'Reserva repetida: cada modelo entra uma vez só.')
    vistos.add(k)
  }
}

export function criaApp(d: Dependencias) {
  const { config: cfg, db, cifra } = d
  const central = new Central()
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
    ler: () => (d.disco ?? lerDisco)(cfg.DATA_DIR),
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
  setInterval(() => travaDeDisco.confere(), 30_000).unref()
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

  // ---- MCP: a ponte das ferramentas para o Claude Code dos agentes, e o conector de cada pessoa

  app.all('/api/mcp/ponte', (c) => {
    const token = c.req.header('authorization')?.match(/^Bearer (.+)$/)?.[1] ?? ''
    const p = token ? motor.ponte(token) : null
    return respondeMcp(
      c,
      p
        ? {
            nome: 'broto',
            instrucoes:
              'Ferramentas do broto.chat para esta execução: criar e mudar agentes, tarefas, memória, cofre, mandar trabalho a colegas. Ações sensíveis podem esperar o ok de uma pessoa: a chamada só volta quando ela decidir.',
            ferramentas: p.ferramentas,
            chama: p.chama,
          }
        : null,
    )
  })

  /**
   * O conector de uma pessoa: um token pessoal (brt_…) no cabeçalho ou no fim do endereço (o
   * claude.ai não deixa pôr cabeçalho num conector). Cada ferramenta chama a própria API com o
   * token, então vale exatamente o que a pessoa pode.
   */
  const conectorDaPessoa = (c: Context, token: string) => {
    const pessoa = /^brt_[\w-]+$/.test(token) ? db.pessoaDaSessao(hashDoToken(token), 'token') : null
    const api = async (metodo: string, caminho: string, dados?: unknown) => {
      const r = await app.request(caminho, {
        method: metodo,
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        ...(dados ? { body: JSON.stringify(dados) } : {}),
      })
      const tipo = r.headers.get('content-type') ?? ''
      return { status: r.status, dados: tipo.includes('json') ? await r.json() : await r.text() }
    }
    return respondeMcp(c, pessoa ? catalogoDaPessoa(api, pessoa.nome) : null)
  }
  app.all('/api/mcp/pessoa', (c) =>
    conectorDaPessoa(c, c.req.header('authorization')?.match(/^Bearer (.+)$/)?.[1] ?? ''),
  )
  app.all('/api/mcp/pessoa/:token', (c) => conectorDaPessoa(c, c.req.param('token')))

  // ---- o app de computador que ligou este servidor (rotas que só ele abre, pelo APP_TOKEN)
  const doApp = (c: Context) => {
    const t = c.req.header('x-broto-app') ?? ''
    const certo = cfg.APP_TOKEN ?? ''
    if (!certo || !timingSafeEqual(hashDe(t), hashDe(certo))) throw new ErroPedido(404, 'Não encontrado.')
  }
  app.get('/api/sistema/estado', (c) => {
    doApp(c)
    return c.json({ trabalhando: db.trabalhando() })
  })
  /** Cópia do banco para uma pasta que o app escolheu (backup da noite ou o "copiar agora"). */
  app.post('/api/sistema/copia', async (c) => {
    doApp(c)
    const b = await corpo(c, z.object({ destino: z.string().min(1).max(1000) }))
    if (!isAbsolute(b.destino) || !b.destino.endsWith('.db')) throw new ErroPedido(400, 'Destino inválido.')
    db.copia(b.destino)
    registraCopia(db, b.destino)
    return c.json({ ok: true })
  })

  // ---- instalar uma máquina: o script e o programa, num arquivo só, servidos daqui mesmo

  const DIR_MAQUINA = join(import.meta.dir, '..', '..', 'maquina')
  let programa: Promise<string> | null = null
  app.get('/api/maquina/instalar.sh', async (c) => {
    const sh = await readFile(join(DIR_MAQUINA, 'instalar.sh'), 'utf8')
    c.header('content-type', 'text/x-shellscript; charset=utf-8')
    return c.body(sh.replaceAll('__SERVIDOR__', cfg.PUBLIC_URL.replace(/\/$/, '')))
  })
  const programaPronto = async () => {
    programa ??= Bun.build({
      entrypoints: [join(DIR_MAQUINA, 'src', 'main.ts')],
      target: 'bun',
      minify: true,
    }).then(async (r) => {
      const saida = r.outputs[0]
      if (!r.success || !saida)
        throw new Error(r.logs.map(String).join('\n') || 'não deu para montar o programa')
      return saida.text()
    })
    return programa.catch((e) => {
      programa = null
      throw e
    })
  }
  app.get('/api/maquina/programa.js', async (c) => {
    const js = await programaPronto()
    c.header('content-type', 'text/javascript; charset=utf-8')
    return c.body(js)
  })
  /** Qual é o programa de agora: a máquina compara com o dela e se atualiza sozinha (#466). */
  app.get('/api/maquina/programa.json', async (c) => {
    const js = await programaPronto()
    return c.json({
      protocolo: VERSAO_PROTOCOLO,
      sha256: new Bun.CryptoHasher('sha256').update(js).digest('hex'),
    })
  })

  // ---- conta

  const seguro = cfg.PUBLIC_URL.startsWith('https')

  /** Primeiro workspace: canal #geral e uma agente pronta para conversar. */
  const semeia = async (w: Workspace, p: Pessoa) => {
    db.criaConversa(w.id, 'canal', 'geral', [{ tipo: 'pessoa', id: p.id }], {
      descricao: 'Todo mundo do time',
    })
    let provedor: Provedor = 'demo'
    let modelo = 'demo'
    if (cfg.ANTHROPIC_API_KEY) {
      provedor = 'anthropic'
      modelo = 'claude-sonnet-5-5'
    } else {
      const tags = await fetch(`${cfg.OLLAMA_URL}/api/tags`, { signal: AbortSignal.timeout(600) })
        .then((r) => (r.ok ? (r.json() as Promise<{ models?: { name: string }[] }>) : null))
        .catch(() => null)
      const primeiro = tags?.models?.[0]?.name
      if (primeiro) {
        provedor = 'ollama'
        modelo = primeiro
      }
    }
    const seiva = db.criaAgente(w.id, {
      nome: 'Seiva',
      funcao: 'Braço direito',
      cor: 'ouro',
      instrucoes: 'Ajude no que for preciso. Quando um pedido for de outra área, chame o colega certo.',
      provedor,
      modelo,
      responsavelId: p.id,
    })
    db.atualizaWorkspace(w.id, { ajustes: { principalId: seiva.id } })
    for (const h of HABILIDADES_PRONTAS.slice(0, 3)) db.criaHabilidade({ workspaceId: w.id, ...h })
    const dm = motor.direta(w.id, p.id, seiva)
    db.criaMensagem({
      conversaId: dm.id,
      autorTipo: 'agente',
      autorId: seiva.id,
      texto: `Oi, ${p.nome.split(' ')[0]}! Eu sou a Seiva. Posso escrever documentos, organizar tarefas, marcar retornos e chamar outros agentes. ${provedor === 'demo' ? 'Estou no modo demonstração: ligue um provedor de IA em Configurações › Provedores para eu pensar de verdade.' : 'Por onde começamos?'}`,
    })
  }

  app.post('/api/conta/cadastro', async (c) => {
    const b = await corpo(
      c,
      z.object({
        nome,
        email: z.email(),
        senha: z.string().min(8, 'a senha precisa de pelo menos 8 caracteres').max(200),
        workspace: z.string().trim().min(1).max(80).optional(),
        convite: z.string().optional(),
      }),
    )
    const convite = b.convite ? db.convitePorToken(b.convite) : null
    if (b.convite && !convite) throw new ErroPedido(404, 'Este convite já foi usado ou foi cancelado.')
    // sem convite: só no primeiro acesso ou com o cadastro aberto (endereço local ou CADASTRO_ABERTO)
    if (!convite && db.contaPessoas() > 0 && !cadastroAberto(cfg))
      throw new ErroPedido(403, 'Este servidor só aceita novas contas por convite.')
    if (db.pessoaPorEmail(b.email)) throw new ErroPedido(409, 'Já existe uma conta com esse e-mail.')
    const p = db.criaPessoa(b.email, b.nome, await hashSenha(b.senha))
    if (convite) {
      db.aceitaConvite(convite.token, p.id)
      db.registra({
        workspaceId: convite.workspaceId,
        tipo: 'pessoa.entrou',
        atorTipo: 'pessoa',
        atorId: p.id,
        resumo: `${p.nome} entrou no workspace`,
        dados: { conviteId: convite.id },
      })
      abreSessao(c, db, p, seguro)
      return c.json({ pessoa: p, workspaces: db.workspacesDe(p.id) }, 201)
    }
    const w = db.criaWorkspace(b.workspace ?? `Time de ${b.nome.split(' ')[0]}`, p.id)
    await semeia(w, p)
    db.registra({
      workspaceId: w.id,
      tipo: 'workspace.criado',
      atorTipo: 'pessoa',
      atorId: p.id,
      resumo: `Criou o workspace ${w.nome}`,
      dados: {},
    })
    abreSessao(c, db, p, seguro)
    return c.json({ pessoa: p, workspaces: db.workspacesDe(p.id) }, 201)
  })

  app.post('/api/conta/entrar', async (c) => {
    exigeJson(c)
    const b = await corpo(
      c,
      z.object({ email: z.string(), senha: z.string(), codigo: z.string().optional() }),
    )
    if (workspacesDoDominio(db, b.email).some((w) => w.ajustes.sso.exigir))
      throw new ErroPedido(403, 'Este e-mail entra pelo login da empresa. Use “Entrar com SSO”.')
    const chaveIp = ipDe(c)
    const chaveEmail = b.email.trim().toLowerCase()
    const espera = Math.max(porIp.espera(chaveIp), porConta.espera(chaveEmail), totp.espera(chaveEmail))
    if (espera) return recusaComEspera(c, espera)
    const p = db.pessoaPorEmail(b.email)
    if (!p || !(await confereSenha(b.senha, p.senhaHash))) {
      porIp.falhou(chaveIp)
      porConta.falhou(chaveEmail)
      throw new ErroPedido(401, 'E-mail ou senha não conferem.')
    }
    if (p.totp) {
      if (!b.codigo)
        return c.json({ erro: 'Digite o código do seu app autenticador.', precisaCodigo: true }, 401)
      const segredo = await cifra.decifra(p.totp).catch(() => '')
      const passo = passoTotp(segredo, b.codigo, Date.now(), p.totpUltimoPasso)
      // código já usado (ou outro pedido gastou antes) conta como errado
      if (passo === null || !db.gastaPassoTotp(p.id, passo)) {
        totp.falhou(chaveEmail)
        porIp.falhou(chaveIp)
        return c.json({ erro: 'Esse código não confere. Use o mais recente.', precisaCodigo: true }, 401)
      }
      totp.acertou(chaveEmail)
    }
    porConta.acertou(chaveEmail)
    const { senhaHash: _, totp: __, ...pessoa } = p
    abreSessao(c, db, pessoa, seguro)
    return c.json({ pessoa, workspaces: db.workspacesDe(p.id) })
  })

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

  app.patch('/api/conta', async (c) => {
    const p = eu(c)
    const b = await corpo(
      c,
      z.object({
        nome: nome.optional(),
        foto: z
          .string()
          .max(400_000, 'a foto precisa ter menos de 300 KB')
          .regex(
            /^(data:image\/(png|jpeg|webp);base64,|icone:[a-z]{1,20}:[a-z]{1,20}$)/,
            'use uma imagem PNG, JPEG ou WebP',
          )
          .nullable()
          .optional(),
        idioma: z.enum(['pt-BR', 'en', 'es']).optional(),
      }),
    )
    return c.json(db.atualizaPessoa(p.id, b))
  })

  /**
   * Confere a senha (e o código, quando pedido) de quem já está dentro, com o mesmo limite de
   * tentativas do login: uma sessão roubada não testa senhas sem espera (#577).
   */
  const confereDeNovo = async (
    c: Context,
    p: { id: string; email: string },
    senha: string,
    erro: string,
    codigo?: string,
  ) => {
    const chaveIp = ipDe(c)
    const chaveEmail = p.email.trim().toLowerCase()
    const espera = Math.max(porIp.espera(chaveIp), porConta.espera(chaveEmail), totp.espera(chaveEmail))
    if (espera) return recusaComEspera(c, espera)
    const cred = db.credenciais(p.id)
    if (!cred || !(await confereSenha(senha, cred.senhaHash))) {
      porIp.falhou(chaveIp)
      porConta.falhou(chaveEmail)
      throw new ErroPedido(403, erro)
    }
    if (codigo !== undefined && cred.totp) {
      if (!codigo)
        return c.json({ erro: 'Digite o código do seu app autenticador.', precisaCodigo: true }, 401)
      const segredo = await cifra.decifra(cred.totp).catch(() => '')
      const passo = passoTotp(segredo, codigo, Date.now(), cred.totpUltimoPasso)
      if (passo === null || !db.gastaPassoTotp(p.id, passo)) {
        totp.falhou(chaveEmail)
        porIp.falhou(chaveIp)
        return c.json({ erro: 'Esse código não confere. Use o mais recente.', precisaCodigo: true }, 401)
      }
      totp.acertou(chaveEmail)
    }
    porConta.acertou(chaveEmail)
    return null
  }

  // bilhetes de pareamento do celular (#481): só na memória
  const pareamentos = new BilhetesDePareamento()
  app.post('/api/conta/senha', async (c) => {
    const p = eu(c)
    const b = await corpo(
      c,
      z.object({
        atual: z.string(),
        nova: z.string().min(8, 'a senha precisa de pelo menos 8 caracteres').max(200),
        apagarTokens: z.boolean().optional(),
        codigo: z.string().max(20).optional(),
      }),
    )
    // com 2FA ligado, trocar a senha também pede o código: sessão mais senha não bastam (#577)
    const recusa = await confereDeNovo(c, p, b.atual, 'A senha atual não confere.', b.codigo ?? '')
    if (recusa) return recusa
    db.atualizaPessoa(p.id, { senhaHash: await hashSenha(b.nova) })
    // um link de "esqueci a senha" pedido antes não vale mais (#710)
    pedidosDeSenha.esquece(p.id)
    // QR de celular ainda aberto não vale depois de trocar a senha
    pareamentos.cancelaDe(p.id)
    // quem tinha a senha antiga em outro navegador sai
    db.fechaOutrasSessoes(p.id, hashDaSessao(c))
    // tokens pessoais ficam (scripts seguem rodando), a não ser que a pessoa peça; a tela avisa
    // quantos ficaram (#577)
    const tokensApagados = b.apagarTokens ? db.apagaTokens(p.id) : 0
    return c.json({ ok: true, tokensApagados, tokensMantidos: db.contaTokens(p.id) })
  })

  // apagar a própria conta (#635, LGPD): pede senha (e código, com 2FA) e só vale se nenhum
  // workspace ficar sem dono com gente dentro. Onde a pessoa é o único dono e o único membro,
  // o workspace some junto; nos outros ela só sai.
  app.delete('/api/conta', async (c) => {
    const p = eu(c)
    const b = await corpo(
      c,
      z.object({ senha: z.string(), codigo: z.string().max(20).optional(), confirma: z.literal(true) }),
    )
    const recusa = await confereDeNovo(c, p, b.senha, 'A senha não confere.', b.codigo ?? '')
    if (recusa) return recusa
    // checagem, saídas e a conta apagada numa só transação: um convite aceito no meio não
    // escapa da conferência e uma falha não deixa workspace apagado com a conta viva
    const presos = db.transacao(() => {
      const meus = db.workspacesDe(p.id)
      const presos = meus.filter((w) => {
        if (w.cargo !== 'dono') return false
        const m = db.membros(w.id)
        return m.length > 1 && m.filter((x) => x.cargo === 'dono').length < 2
      })
      if (presos.length > 0) return presos
      for (const w of meus) {
        const m = db.membros(w.id)
        if (m.length <= 1) db.apagaWorkspace(w.id)
        else {
          db.removeMembro(w.id, p.id)
          db.registra({
            workspaceId: w.id,
            tipo: 'pessoa.saiu',
            atorTipo: 'pessoa',
            atorId: p.id,
            resumo: `${p.nome} apagou a própria conta`,
            dados: {},
          })
        }
      }
      db.apagaPessoa(p.id)
      return []
    })
    if (presos.length > 0)
      return c.json(
        {
          erro: 'Passe a posse dos workspaces abaixo antes de apagar a conta.',
          workspaces: presos.map((w) => ({ id: w.id, nome: w.nome })),
        },
        409,
      )
    pedidosDeSenha.esquece(p.id)
    fechaSessao(c, db)
    return c.json({ ok: true })
  })

  app.get('/api/conta/sessoes', (c) => {
    const p = eu(c)
    return c.json(db.sessoesDe(p.id, hashDaSessao(c)))
  })

  app.delete('/api/conta/sessoes/:id', (c) => {
    const p = eu(c)
    if (!db.fechaSessaoPorId(p.id, c.req.param('id'))) throw new ErroPedido(404, 'Sessão não encontrada.')
    return c.json({ ok: true })
  })

  // "O que há de novo": as notas curtas da versão em uso e se esta pessoa já as viu (#480)
  app.get('/api/conta/notas-versao', (c) => {
    const p = eu(c)
    return c.json({ versao: VERSAO, notas: notasDaVersao(VERSAO), visto: db.notaVista(p.id, VERSAO) })
  })

  app.post('/api/conta/notas-versao/visto', (c) => {
    const p = eu(c)
    db.marcaNotaVista(p.id, VERSAO)
    return c.json({ ok: true })
  })

  // ---- Web Push (#478): a chave pública é do servidor; a inscrição é de cada aparelho da pessoa
  app.get('/api/push/chave', async (c) => {
    eu(c)
    return c.json({ chave: (await chavesVapid(db, cifra)).publica })
  })
  app.post('/api/push/inscricoes', async (c) => {
    const p = eu(c)
    const b = await corpo(
      c,
      z.object({
        endpoint: z.string().max(2048),
        keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }),
      }),
    )
    if (!endpointValido(b.endpoint))
      return c.json({ erro: 'Esse endereço de aviso não é de um navegador conhecido.' }, 400)
    try {
      cifraCorpo({ endpoint: b.endpoint, p256dh: b.keys.p256dh, auth: b.keys.auth }, Buffer.from('x'))
    } catch {
      return c.json({ erro: 'As chaves do aparelho não estão certas.' }, 400)
    }
    db.guardaPush(p.id, { endpoint: b.endpoint, p256dh: b.keys.p256dh, auth: b.keys.auth })
    return c.json({ ok: true })
  })
  // o app de celular nativo: o token do Expo do aparelho, guardado com o prefixo expo:
  app.post('/api/push/app', async (c) => {
    const p = eu(c)
    const b = await corpo(c, z.object({ token: z.string().trim().max(300) }))
    if (!tokenDoAppValido(b.token)) return c.json({ erro: 'Esse não é um token de aviso do app.' }, 400)
    db.guardaPush(p.id, { endpoint: `${PREFIXO_APP}${b.token}`, p256dh: '', auth: '' })
    return c.json({ ok: true })
  })
  app.delete('/api/push/app', async (c) => {
    const p = eu(c)
    const b = await corpo(c, z.object({ token: z.string().trim().max(300) }))
    db.apagaPush(`${PREFIXO_APP}${b.token}`, p.id)
    return c.json({ ok: true })
  })
  app.delete('/api/push/inscricoes', async (c) => {
    const p = eu(c)
    const b = await corpo(c, z.object({ endpoint: z.string().max(2048) }))
    db.apagaPush(b.endpoint, p.id)
    return c.json({ ok: true })
  })

  app.post('/api/conta/tokens', async (c) => {
    const p = eu(c)
    const b = await corpo(c, z.object({ nome: z.string().trim().min(1).max(80) }))
    const token = novoTokenPessoal()
    // tokens não vencem sozinhos: valem até a pessoa apagar
    db.criaSessao(hashDoToken(token), p.id, 100 * 365 * 86_400_000, 'token', b.nome)
    // em HTTP fora da máquina e da tailnet o token trafega em claro: a tela avisa e pede HTTPS
    return c.json({ token, urlInsegura: urlInsegura(cfg.PUBLIC_URL) }, 201)
  })

  app.post('/api/conta/dois-fatores/iniciar', (c) => {
    const p = eu(c)
    const segredo = novoSegredoTotp()
    return c.json({ segredo, link: linkTotp(segredo, p.email) })
  })

  app.post('/api/conta/dois-fatores/ligar', async (c) => {
    const p = eu(c)
    const b = await corpo(c, z.object({ segredo: z.string().min(16).max(64), codigo: z.string() }))
    // com 2FA já ligado, trocar o autenticador só depois de desligar (que pede senha e código):
    // sem isso a sessão sozinha trocaria o segredo e desfaria o resto (#577)
    if (db.credenciais(p.id)?.totp)
      throw new ErroPedido(409, 'O 2FA já está ligado. Desligue antes de trocar o autenticador.')
    const chave = p.email.trim().toLowerCase()
    const espera = totp.espera(chave)
    if (espera) return recusaComEspera(c, espera)
    const passo = passoTotp(b.segredo, b.codigo)
    if (passo === null) {
      totp.falhou(chave)
      throw new ErroPedido(400, 'Esse código não confere. Tente o próximo.')
    }
    totp.acertou(chave)
    db.atualizaPessoa(p.id, { totp: await cifra.cifra(b.segredo) })
    // o código que ligou não serve para entrar logo depois
    db.gastaPassoTotp(p.id, passo)
    pareamentos.cancelaDe(p.id)
    return c.json(db.pessoa(p.id))
  })

  // desligar pede a senha e o código atual: sessão roubada mais a senha não bastam (#577)
  app.post('/api/conta/dois-fatores/desligar', async (c) => {
    const p = eu(c)
    const b = await corpo(c, z.object({ senha: z.string(), codigo: z.string().max(20).optional() }))
    const recusa = await confereDeNovo(c, p, b.senha, 'A senha não confere.', b.codigo ?? '')
    if (recusa) return recusa
    pareamentos.cancelaDe(p.id)
    return c.json(db.atualizaPessoa(p.id, { totp: null }))
  })

  /** Outro workspace, para quem já tem conta. */
  app.post('/api/workspaces', async (c) => {
    const p = eu(c)
    const b = await corpo(c, z.object({ nome }))
    const w = db.criaWorkspace(b.nome, p.id)
    await semeia(w, p)
    db.registra({
      workspaceId: w.id,
      tipo: 'workspace.criado',
      atorTipo: 'pessoa',
      atorId: p.id,
      resumo: `Criou o workspace ${w.nome}`,
      dados: {},
    })
    return c.json(w, 201)
  })

  // ---- convites: o link é público (mostra de quem é); aceitar pede conta

  app.get('/api/convite/:token', (c) => {
    const cv = db.convitePorToken(c.req.param('token'))
    if (!cv) throw new ErroPedido(404, 'Este convite já foi usado ou foi cancelado.')
    const ws = db.workspace(cv.workspaceId)
    return c.json({ workspace: ws?.nome ?? '', email: cv.email, cargo: cv.cargo })
  })

  app.post('/api/convite/:token/aceitar', (c) => {
    const p = eu(c)
    const cv = db.aceitaConvite(c.req.param('token'), p.id)
    if (!cv) throw new ErroPedido(404, 'Este convite já foi usado ou foi cancelado.')
    db.registra({
      workspaceId: cv.workspaceId,
      tipo: 'pessoa.entrou',
      atorTipo: 'pessoa',
      atorId: p.id,
      resumo: `${p.nome} entrou no workspace`,
      dados: { conviteId: cv.id },
    })
    return c.json({ workspaceId: cv.workspaceId, workspaces: db.workspacesDe(p.id) })
  })

  // ---- entrar neste computador, sem senha (#356): desligado por padrão, só em loopback, com bilhete do app

  const bilhetes = new Bilhetes()
  const entradaLocalAberta = (c: Context) => entradaLocalLigada(cfg) && pedidoDoProprioComputador(c)
  /** O app de computador pede um bilhete de uso único (60 s) com o APP_TOKEN. */
  app.post('/api/sistema/entrada-local', (c) => {
    doApp(c)
    if (!entradaLocalAberta(c)) throw new ErroPedido(404, 'Não encontrado.')
    return c.json({ bilhete: bilhetes.emite(), validadeS: VALIDADE_TICKET_MS / 1000 })
  })
  app.get('/api/conta/entrar-neste-computador', (c) => c.json({ disponivel: entradaLocalAberta(c) }))
  app.post('/api/conta/entrar-neste-computador', async (c) => {
    if (!entradaLocalAberta(c)) throw new ErroPedido(404, 'Não encontrado.')
    const chaveIp = ipDe(c)
    const espera = porIp.espera(chaveIp)
    if (espera) return recusaComEspera(c, espera)
    const b = await corpo(c, z.object({ bilhete: z.string().min(1).max(200) }))
    const dono = bilhetes.gasta(b.bilhete) ? db.pessoaMaisAntiga() : null
    if (!dono) {
      porIp.falhou(chaveIp)
      throw new ErroPedido(401, 'Bilhete inválido ou vencido.')
    }
    abreSessao(c, db, dono, seguro, { duracaoMs: DURACAO_ENTRADA_LOCAL_MS, nome: 'Este computador' })
    for (const w of db.workspacesDe(dono.id))
      db.registra({
        workspaceId: w.id,
        tipo: 'conta.entrada_local',
        atorTipo: 'pessoa',
        atorId: dono.id,
        resumo: `${dono.nome} entrou neste computador, sem senha`,
        dados: {
          origem: 'loopback',
          validadeH: DURACAO_ENTRADA_LOCAL_MS / 3600_000,
          ...(dono.doisFatores ? { totpPulado: true } : {}),
        },
      })
    return c.json({ pessoa: dono, workspaces: db.workspacesDe(dono.id) })
  })

  // Parear o celular (#481): a sessão aberta pede um bilhete de 2 min e uso único; o celular o gasta.
  app.post('/api/conta/parear-celular', (c) => {
    // só uma sessão de navegador emite (token pessoal de script não abre sessão de celular)
    const p = pessoaDoPedido(c, db)
    if (!p || !hashDaSessao(c)) throw new ErroPedido(401, 'Entre na sua conta.')
    const bilhete = pareamentos.emite(p.id)
    return c.json({
      bilhete,
      url: enderecoDoPareamento(cfg.PUBLIC_URL, bilhete),
      validadeS: VALIDADE_PAREAMENTO_MS / 1000,
    })
  })
  // #1049: o link do QR só mostra quem vai entrar; não gasta o bilhete nem abre sessão
  app.post('/api/conta/parear-celular/ver', async (c) => {
    exigeJson(c)
    const chaveIp = ipDe(c)
    const espera = Math.max(porIp.espera(chaveIp), porVerPareamento.espera(chaveIp))
    if (espera) return recusaComEspera(c, espera)
    porVerPareamento.falhou(chaveIp)
    const b = await corpo(c, z.object({ bilhete: z.string().min(1).max(200) }))
    const v = pareamentos.espia(b.bilhete)
    const pessoa = v ? db.pessoa(v.pessoaId) : null
    if (!v || !pessoa) {
      porIp.falhou(chaveIp)
      throw new ErroPedido(401, 'Bilhete inválido ou vencido.')
    }
    return c.json({
      nome: pessoa.nome,
      dispositivo: nomeDoNavegador(c.req.header('user-agent') ?? ''),
      restaS: v.restaS,
      validadeDias: DURACAO_SESSAO_CELULAR_MS / 86_400_000,
    })
  })
  app.post('/api/conta/parear-celular/entrar', async (c) => {
    // antes de ler o bilhete: pedido de outro site não gasta nem tenta o bilhete
    exigeJson(c)
    const chaveIp = ipDe(c)
    const espera = porIp.espera(chaveIp)
    if (espera) return recusaComEspera(c, espera)
    const b = await corpo(
      c,
      z.object({
        bilhete: z.string().min(1).max(200),
        // o app de celular recebe a sessão na resposta, para guardar no cofre do aparelho
        app: z.boolean().optional(),
        aparelho: z.string().trim().max(60).optional(),
      }),
    )
    const dono = pareamentos.gasta(b.bilhete)
    const pessoa = dono ? db.pessoa(dono) : null
    if (!pessoa) {
      porIp.falhou(chaveIp)
      throw new ErroPedido(401, 'Bilhete inválido ou vencido.')
    }
    const sessao = b.app
      ? abreSessaoDoApp(
          db,
          pessoa,
          DURACAO_SESSAO_CELULAR_MS,
          `App do broto: ${[...(b.aparelho ?? '')].filter((ch) => ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) !== 127).join('') || 'celular'}`,
        )
      : null
    if (!sessao)
      abreSessao(c, db, pessoa, seguro, {
        duracaoMs: DURACAO_SESSAO_CELULAR_MS,
        nome: `Celular: ${nomeDoNavegador(c.req.header('user-agent') ?? '')}`,
      })
    for (const w of db.workspacesDe(pessoa.id))
      db.registra({
        workspaceId: w.id,
        tipo: 'conta.celular_pareado',
        atorTipo: 'pessoa',
        atorId: pessoa.id,
        resumo: `${pessoa.nome} pareou um celular por QR`,
        dados: { validadeDias: DURACAO_SESSAO_CELULAR_MS / 86_400_000, app: !!sessao },
      })
    return c.json({ pessoa, workspaces: db.workspacesDe(pessoa.id), ...(sessao ? { sessao } : {}) })
  })

  app.post('/api/conta/sair', (c) => {
    const quem = pessoaDoPedido(c, db)
    if (quem) pareamentos.cancelaDe(quem.id)
    fechaSessao(c, db)
    return c.json({ ok: true })
  })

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
    setTimeout(tique, 2 * 60_000).unref()
    setInterval(tique, 15 * 60_000).unref()
  }
  const exigeDonoDoServidor = (c: Context) => {
    const p = pessoaDoPedido(c, db)
    if (!p) throw new ErroPedido(401, 'Entre na sua conta.')
    const primeiro = db.todosWorkspaces().sort((a, b) => a.criadoEm - b.criadoEm)[0]
    if (!primeiro || db.cargo(primeiro.id, p.id) !== 'dono')
      throw new ErroPedido(403, 'Só quem é dono deste servidor atualiza.')
    return p
  }
  app.get('/api/servidor/atualizacao', (c) => {
    exigeDonoDoServidor(c)
    return c.json(atualizador.estado())
  })
  app.post('/api/servidor/atualizacao/procurar', async (c) => {
    exigeDonoDoServidor(c)
    return c.json(await atualizador.procura())
  })
  app.patch('/api/servidor/atualizacao', async (c) => {
    exigeDonoDoServidor(c)
    const b = await corpo(c, z.object({ automatica: z.boolean() }))
    return c.json(atualizador.mudaAutomatica(b.automatica))
  })
  // a cópia e o disco do servidor (a saúde aponta para cá): só quem é dono dele
  app.post('/api/servidor/copia', (c) => {
    exigeDonoDoServidor(c)
    const pasta = pastaDasCopias(cfg.DATA_DIR)
    mkdirSync(pasta, { recursive: true, mode: 0o700 })
    const destino = join(pasta, nomeDaCopia())
    db.copia(destino)
    registraCopia(db, destino)
    return c.json({ destino })
  })
  app.get('/api/servidor/disco', (c) => {
    exigeDonoDoServidor(c)
    return c.json({ ...ocupacao(cfg.DATA_DIR), disco: lerDisco(cfg.DATA_DIR) })
  })
  app.post('/api/servidor/disco/copias-antigas', (c) => {
    exigeDonoDoServidor(c)
    return c.json(apagaCopiasAntigas(pastaDasCopias(cfg.DATA_DIR), 2))
  })
  app.post('/api/servidor/atualizacao/aplicar', (c) => {
    const p = exigeDonoDoServidor(c)
    try {
      const e = atualizador.pede()
      log.info('atualização do servidor pedida', { pessoaId: p.id, versao: e.nova?.versao })
      return c.json(e)
    } catch (e) {
      throw new ErroPedido(409, (e as Error).message)
    }
  })

  app.get('/api/conta', (c) => {
    const p = pessoaDoPedido(c, db)
    if (!p) return c.json({ pessoa: null, primeiroAcesso: db.contaPessoas() === 0 })
    const workspaces = db.workspacesDe(p.id)
    // #460: só quem é dono recebe o aviso de servidor sem HTTPS (http e endereço que não é local)
    const semHttps = urlInsegura(cfg.PUBLIC_URL) && workspaces.some((w) => w.cargo === 'dono')
    return c.json({ pessoa: p, workspaces, ...(semHttps ? { semHttps: true } : {}) })
  })

  // ---- gatilho de rotina por webhook: público, protegido pelo segredo do endereço

  // ---- integrações (ADR 0057): apps de fora escrevem nos canais com o próprio token

  /** Até 60 mensagens por minuto por integração: um robô não inunda o canal. */
  const porIntegracao = new Limitador(60, 60_000)
  const integracaoDe = (c: Context) => {
    const cab = c.req.header('authorization') ?? ''
    const token = /^Bearer\s+(brti_[\w-]{20,80})$/.exec(cab.trim())?.[1]
    const i = token ? db.integracaoDoToken(hashDoToken(token)) : null
    // falha conta para o limite por IP (o mesmo de /api/gatilho): tentar tokens não compensa
    if (!i) {
      porTokenIp.falhou(ipDe(c))
      throw new ErroPedido(401, 'Token de integração inválido ou revogado.')
    }
    return i
  }
  const canaisDa = (i: Integracao) =>
    db.canais(i.workspaceId).filter((x) => i.canais.includes(x.id) && !x.arquivada)

  app.get('/api/v1/canais', (c) => {
    const i = integracaoDe(c)
    return c.json(canaisDa(i).map((x) => ({ id: x.id, nome: x.nome })))
  })

  app.post('/api/v1/mensagens', async (c) => {
    const i = integracaoDe(c)
    const espera = porIntegracao.espera(i.id)
    if (espera) return recusaComEspera(c, espera)
    porIntegracao.falhou(i.id)
    const b = await corpo(
      c,
      z.object({
        canal: z.string().trim().min(1).max(120),
        texto: z.string().trim().min(1).max(8000),
        threadId: z.string().max(80).optional(),
      }),
    )
    const alvo = b.canal.replace(/^#/, '').toLowerCase()
    const canal = canaisDa(i).find((x) => x.id === b.canal || x.nome.toLowerCase() === alvo)
    if (!canal) throw new ErroPedido(403, 'Esta integração não escreve nesse canal.')
    if (b.threadId) {
      const raiz = db.mensagem(b.threadId)
      if (!raiz || raiz.conversaId !== canal.id) throw new ErroPedido(400, 'Essa conversa não é deste canal.')
    }
    const m = db.criaMensagem({
      conversaId: canal.id,
      threadId: b.threadId ?? null,
      autorTipo: 'integracao',
      autorId: i.id,
      texto: b.texto,
    })
    db.usouIntegracao(i.id)
    avisa(i.workspaceId, { tipo: 'mensagem', conversaId: canal.id, mensagem: m })
    // quem foi marcado com @ (e quem responde a tudo no canal) lê e responde lá, como numa mensagem de pessoa
    const alvos = new Map<Id, Agente>()
    for (const [, n] of b.texto.matchAll(/@([\p{L}\d_-]+)/gu)) {
      const a = n ? db.agentePorNome(i.workspaceId, n) : null
      if (a && !a.arquivado) {
        alvos.set(a.id, a)
        db.adicionaParticipante(canal.id, { tipo: 'agente', id: a.id })
      }
    }
    for (const [id, modo] of Object.entries(canal.respostas ?? {})) {
      if (modo === 'nunca') alvos.delete(id)
      else if (modo === 'sempre' && !alvos.has(id)) {
        const a = db.agente(id)
        if (a && !a.arquivado && a.workspaceId === i.workspaceId) alvos.set(a.id, a)
      }
    }
    for (const a of alvos.values())
      motor.recebe({
        workspaceId: i.workspaceId,
        agenteId: a.id,
        tipo: 'mensagem',
        chave: `integracao:${m.id}:${a.id}`,
        conversaId: canal.id,
        ...(b.threadId ? { threadId: b.threadId } : {}),
        texto: `${i.nome} (app de fora, não é uma pessoa) escreveu em #${canal.nome}: ${b.texto}`,
        titulo: b.texto.slice(0, 80),
      })
    db.registra({
      workspaceId: i.workspaceId,
      tipo: 'integracao.mensagem',
      atorTipo: 'sistema',
      atorId: null,
      resumo: `${i.nome} escreveu em #${canal.nome}`,
      dados: { integracaoId: i.id, mensagemId: m.id, agentes: [...alvos.keys()] },
    })
    return c.json({ id: m.id, canal: { id: canal.id, nome: canal.nome } }, 201)
  })

  app.post('/api/gatilho/:token', async (c) => {
    const r = db.rotinaPorToken(c.req.param('token'))
    if (!r || !r.ativa) throw new ErroPedido(404, 'Gatilho não encontrado.')
    const texto = (await c.req.text().catch(() => '')).slice(0, 8000)
    // quem reenvia a mesma entrega (GitHub, Stripe, filas) manda o mesmo id: roda uma vez só
    const entrega =
      c.req.header('idempotency-key') ??
      c.req.header('x-idempotency-key') ??
      c.req.header('x-github-delivery') ??
      c.req.header('x-event-id') ??
      c.req.header('webhook-id') ??
      null
    const d = motor.disparaRotina(r, texto, entrega ? entrega.slice(0, 200) : null, true)
    if (!d) throw new ErroPedido(404, 'O agente desta rotina não existe mais.')
    if (!d.novo) return c.json({ ok: true, eventoId: d.evento.id, repetido: true }, 200)
    db.registra({
      workspaceId: r.workspaceId,
      tipo: 'rotina.gatilho',
      atorTipo: 'sistema',
      atorId: null,
      resumo: `Webhook disparou ${r.nome}`,
      dados: { rotinaId: r.id },
    })
    return c.json({ ok: true, eventoId: d.evento.id }, 202)
  })

  // ---- link de retorno de uma vigia (ADR 0081): público, protegido pelo segredo do endereço
  const chamaGancho = async (c: Context) => {
    const v = db.vigiaDoToken(hashDoToken(c.req.param('token') ?? ''))
    if (v?.tipo !== 'gancho' || v.estado !== 'ativa' || v.expiraEm <= Date.now())
      throw new ErroPedido(404, 'Link não encontrado ou vencido.')
    const corpo =
      c.req.method === 'GET' ? new URL(c.req.url).search.slice(1) : await c.req.text().catch(() => '')
    const entrega =
      c.req.header('idempotency-key') ??
      c.req.header('x-github-delivery') ??
      c.req.header('x-event-id') ??
      c.req.header('webhook-id') ??
      null
    if (!motor.chamaGancho(v, corpo.slice(0, 16_000), entrega ? entrega.slice(0, 200) : null))
      throw new ErroPedido(404, 'Link não encontrado ou vencido.')
    db.registra({
      workspaceId: v.workspaceId,
      tipo: 'vigia.gancho',
      atorTipo: 'sistema',
      atorId: null,
      resumo: 'Chamaram um link de retorno',
      dados: { vigiaId: v.id, agenteId: v.agenteId },
    })
    return c.json({ ok: true }, 202)
  }
  app.post('/api/gancho/:token', chamaGancho)
  app.get('/api/gancho/:token', chamaGancho)

  // ---- volta da entrada por OAuth de uma conexão (pública: quem volta é o navegador)

  app.get('/api/oauth/retorno', async (c) => {
    const estado = c.req.query('state') ?? ''
    const codigo = c.req.query('code')
    const antes = db.conexaoPorEstadoOAuth(estado)
    const destino = (ws: string, q: string) => c.redirect(`/w/${ws}/ajustes/apps?${q}`)
    if (!antes) return c.text('Entrada expirada. Volte ao broto.chat e tente conectar de novo.', 400)
    if (!codigo) {
      const msg = c.req.query('error_description') ?? c.req.query('error') ?? 'entrada cancelada'
      db.atualizaConexao(antes.id, { estado: 'precisa-entrar', erro: msg.slice(0, 300), oauthEstado: null })
      return destino(antes.workspaceId, `erro=${encodeURIComponent(msg)}`)
    }
    try {
      const ligada = await apps.terminaEntrada(estado, codigo)
      db.registra({
        workspaceId: ligada.workspaceId,
        tipo: 'conexao.ligada',
        atorTipo: 'sistema',
        atorId: null,
        resumo: `Conectou ${ligada.nome}`,
        dados: { conexaoId: ligada.id },
      })
      return destino(ligada.workspaceId, `conectado=${ligada.id}`)
    } catch (erro) {
      const msg = (erro as Error).message.slice(0, 300)
      db.atualizaConexao(antes.id, { estado: 'erro', erro: msg })
      return destino(antes.workspaceId, `erro=${encodeURIComponent(msg)}`)
    }
  })

  // ---- a agenda do Google de cada pessoa (Reuniões): só leitura, a chave cifrada por pessoa

  const agenda =
    d.agendaGoogle ??
    new AgendaGoogle({
      clienteId: cfg.GOOGLE_CLIENT_ID,
      segredo: cfg.GOOGLE_CLIENT_SECRET,
      publicUrl: cfg.PUBLIC_URL,
    })
  const segredoAgenda = (pessoaId: Id) => `agenda-google:${pessoaId}`
  const cookieAgenda = (state: string) => `broto_agenda_${state.slice(0, 10)}`
  const ligacaoDe = async (wsId: Id, pessoaId: Id): Promise<LigacaoGoogle | null> => {
    const v = db.segredo(wsId, segredoAgenda(pessoaId))
    if (!v) return null
    try {
      return JSON.parse(await cifra.decifra(v)) as LigacaoGoogle
    } catch {
      return null
    }
  }

  // volta do Google (pública: quem volta é o navegador; o state vale uma vez e só neste navegador)
  app.get('/api/agenda/google/volta', async (c) => {
    const state = c.req.query('state') ?? ''
    const preso = state ? (getCookie(c, cookieAgenda(state)) ?? '') : ''
    if (state) deleteCookie(c, cookieAgenda(state), { path: '/api/agenda' })
    const erro = (ws: string | null, m: string) =>
      c.redirect(ws ? `/w/${ws}/reunioes?agenda=erro&motivo=${encodeURIComponent(m)}` : '/')
    if (!state || preso !== state) return erro(null, 'A ligação expirou.')
    const code = c.req.query('code')
    const ondeVolta = agenda.ondeVolta(state)
    try {
      if (!code)
        throw new Error(
          c.req.query('error') === 'access_denied'
            ? 'Você não autorizou a agenda.'
            : 'O Google recusou a ligação.',
        )
      const { workspaceId, pessoaId, ligacao } = await agenda.termina(state, code)
      db.guardaSegredo(workspaceId, segredoAgenda(pessoaId), await cifra.cifra(JSON.stringify(ligacao)))
      db.registra({
        workspaceId,
        tipo: 'agenda.ligada',
        atorTipo: 'pessoa',
        atorId: pessoaId,
        resumo: 'Ligou o Google Agenda às Reuniões',
        dados: {},
      })
      return c.redirect(`/w/${workspaceId}/reunioes?agenda=ligada`)
    } catch (e) {
      log.warn('agenda do Google não ligou', { erro: String(e) })
      return erro(ondeVolta, (e as Error).message)
    }
  })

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

  /** O que a pessoa pode neste workspace: cargo base, cargos do time e o "Todos". */
  const contextoDe = (ws: Workspace, pessoaId: Id): ContextoPermissao => {
    const m = db.membro(ws.id, pessoaId)
    return {
      cargo: m?.cargo ?? 'membro',
      cargos: m?.cargos ?? [],
      todos: ws.ajustes.permissoesTodos,
      cargosTime: db.cargosTime(ws.id),
    }
  }
  const contexto = (c: ComQuem) => contextoDe(c.get('workspace'), c.get('pessoa').id)

  /**
   * Para cortar execuções e pedidos de conversas alheias (#662): participa da conversa? decide os
   * pedidos do agente? A mesma regra no /eventos e nas rotas.
   */
  const leitorDe = (ws: Workspace, pessoaId: Id, perms: Set<Permissao>) => {
    const conversas = new Map<Id, boolean | null>()
    const participa = (id: Id) => {
      if (!conversas.has(id)) {
        const conv = db.conversa(id)
        conversas.set(
          id,
          !conv || conv.workspaceId !== ws.id
            ? null
            : db.participantes(id).some((x) => x.tipo === 'pessoa' && x.id === pessoaId),
        )
      }
      return conversas.get(id) ?? null
    }
    const setores = db.setores(ws.id)
    const decide = (agenteId: Id) => {
      const a = db.agente(agenteId)
      return a ? podeAprovar(pessoaId, a, setores, perms) : perms.has('agentes.aprovar')
    }
    return {
      participa,
      decide,
      execucao: (e: Execucao) => execucaoPara(e, participa),
      /** Pode parar ou ver o trabalho inteiro? De conversa alheia, só quem decide os pedidos (#662, #675). */
      trabalho: (e: Execucao) => !e.conversaId || participa(e.conversaId) === true || decide(e.agenteId),
      aprovacao: (ap: Aprovacao) => aprovacaoPara(ap, participa, decide),
    }
  }
  const leitor = (c: Context<{ Variables: Vars }>) =>
    leitorDe(c.get('workspace'), c.get('pessoa').id, permissoes(c))
  /** undefined quando a execução foi apagada: a entrega fica só para quem decide (#675). */
  const conversaDaExecucao = (id: Id) => {
    const ex = db.execucao(id)
    return ex ? (ex.conversaId ?? null) : undefined
  }
  /** Entregas que esta pessoa vê: agente no escopo e, se vieram de uma conversa, a conversa dela (#675). */
  const entregasPara = (c: Context<{ Variables: Vars }>) => {
    const v = visao(c)
    const l = leitor(c)
    return (e: Entrega) => entregaVisivel(e, { ve: v.ve, decide: l.decide }, l.participa, conversaDaExecucao)
  }

  /** Os pedidos de ok que esta pessoa decide (responsável, setor ou permissão). */
  const pedidosDe = (ws: Workspace, pessoaId: Id) => {
    const perms = permissoesDe(contextoDe(ws, pessoaId))
    const setores = db.setores(ws.id)
    return db.aprovacoes(ws.id, 'pendente').filter((ap) => {
      const a = db.agente(ap.agenteId)
      if (!a) return perms.has('agentes.aprovar')
      // sem ninguém cuidando, quem pode aprovar qualquer agente vê
      if (!destinoDoPedido(a, setores)) return perms.has('agentes.aprovar')
      return podeAprovar(pessoaId, a, setores, new Set())
    })
  }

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
  const permissoes = (c: Context<{ Variables: Vars }>) => permissoesDe(contexto(c))

  /** O que esta pessoa vê: escopo, setores e agentes (os da conversa dela sempre entram). */
  const visaoDe = (ws: Workspace, pessoaId: Id) => {
    const m = db.membro(ws.id, pessoaId)
    const q = {
      pessoaId,
      escopo: m?.escopo ?? null,
      setores: m?.setores ?? [],
      permissoes: permissoesDe(contextoDe(ws, pessoaId)),
    }
    const escopo = escopoDe(q, ws.ajustes.visibilidade)
    const setores = db.setores(ws.id)
    if (escopo === 'tudo') return { escopo, setores, agentes: db.agentes(ws.id), ve: (_id: Id) => true }
    const nasConversas = db.agentesDasConversasDe(ws.id, pessoaId)
    const agentes = agentesVisiveis(q, ws.ajustes.visibilidade, db.agentes(ws.id), setores, {
      principalId: ws.ajustes.principalId,
      nasConversas,
    })
    const ids = new Set(agentes.map((a) => a.id))
    return {
      escopo,
      setores: setoresVisiveis(q, ws.ajustes.visibilidade, setores),
      agentes,
      ve: (id: Id) => ids.has(id),
    }
  }
  const visao = (c: Context<{ Variables: Vars }>) => visaoDe(c.get('workspace'), c.get('pessoa').id)
  /**
   * Corta uma lista pelo escopo da pessoa: fica o que é de um agente que ela vê, ou de nenhum
   * agente (uma tarefa só de pessoas, uma habilidade do time todo).
   */
  const doEscopo = <T>(c: Context<{ Variables: Vars }>, lista: T[], agenteDe: (x: T) => Id | null) => {
    const v = visao(c)
    if (v.escopo === 'tudo') return lista
    return lista.filter((x) => {
      const id = agenteDe(x)
      return id === null || v.ve(id)
    })
  }
  /** Notas do cérebro: as de setor só para quem vê o setor. */
  const notasDoEscopo = <T extends { setorId: Id | null }>(c: Context<{ Variables: Vars }>, lista: T[]) => {
    const v = visao(c)
    if (v.escopo === 'tudo') return lista
    const meus = new Set(v.setores.map((s) => s.id))
    return lista.filter((n) => !n.setorId || meus.has(n.setorId))
  }
  /**
   * Auditoria no escopo: o que a própria pessoa fez e o que envolve um agente que ela vê (quem
   * agiu, o agente citado nos dados, o dono da execução ou da rotina).
   */
  const eventoNoEscopo = (c: Context<{ Variables: Vars }>) => {
    const v = visao(c)
    const eu = c.get('pessoa').id
    if (v.escopo === 'tudo') return (_e: Evento) => true
    return (e: Evento) => {
      if (e.atorTipo === 'pessoa' && e.atorId === eu) return true
      if (e.atorTipo === 'agente' && e.atorId) return v.ve(e.atorId)
      const d = e.dados as Record<string, unknown>
      const ids = [d.agenteId, d.para, d.de].filter((x): x is string => typeof x === 'string')
      if (typeof d.execucaoId === 'string') {
        const x = db.execucao(d.execucaoId)
        if (x) ids.push(x.agenteId)
      }
      if (typeof d.rotinaId === 'string') {
        const r = db.rotina(d.rotinaId)
        if (r) ids.push(r.agenteId)
      }
      return ids.some((id) => v.ve(id))
    }
  }
  /** Uma mudança feita por uma pessoa na tela entra no mesmo histórico que as do braço direito. */
  const registraMudancaDaTela = (
    c: Context<{ Variables: Vars }>,
    d: Pick<Mudanca, 'alvoTipo' | 'alvoId' | 'alvoNome' | 'acao' | 'antes' | 'depois'>,
  ) => {
    const m = db.registraMudanca({
      ...d,
      workspaceId: c.get('workspace').id,
      autorTipo: 'pessoa',
      autorId: c.get('pessoa').id,
      emNomeDe: c.get('pessoa').id,
      execucaoId: null,
      propostaId: null,
      motivo: '',
    })
    avisa(m.workspaceId, { tipo: 'mudanca', mudanca: m })
  }
  const exige = (c: Context<{ Variables: Vars }>, p: Permissao) => {
    if (!permissoes(c).has(p)) {
      const nome = PERMISSOES.find((x) => x.id === p)?.titulo.toLowerCase() ?? p
      throw new ErroPedido(403, `Seu cargo não deixa ${nome}. Peça a quem cuida do time.`)
    }
  }
  /** Mudar um agente: quem cuida dele ou quem pode editar qualquer um. */
  const exigeGerencia = (c: Context<{ Variables: Vars }>, a: Agente | null) => {
    if (!a) return
    if (!gerenciaAgente(c.get('pessoa').id, a, permissoes(c)))
      throw new ErroPedido(403, `Só quem cuida de ${a.nome} (ou pode editar qualquer agente) muda isso.`)
  }
  const exigeNoCanal = (c: ComQuem, conv: Conversa, acao: AcaoCanal) => {
    if (conv.tipo !== 'canal') return
    if (!podeNoCanal(acao, c.get('pessoa').id, contexto(c), conv.permissoes ?? []).pode) {
      const t = { enviar: 'mandar mensagens', chamar: 'chamar agentes', gerenciar: 'mudar este canal' }[acao]
      throw new ErroPedido(403, `Você não pode ${t} em #${conv.nome}.`)
    }
  }
  const exigeFalar = (c: ComQuem, a: Agente) => {
    if (!podeFalar(c.get('pessoa').id, a, contexto(c)))
      throw new ErroPedido(403, `Você não está entre quem pode falar com ${a.nome}. Peça a quem cuida dele.`)
  }
  // prévia de um link nas mensagens: o servidor lê o <head> da página, sem rede interna (ADR 0063)
  const previas =
    d.previas ??
    new PreviasDeLink({
      proibidos: ['localhost', '127.0.0.1', '::1', '0.0.0.0'].map((h) => `${h}:${cfg.PORT}`),
    })
  w.get('/previa', async (c) => {
    const url = c.req.query('url') ?? ''
    if (url.length > 2000) throw new ErroPedido(400, 'Endereço longo demais.')
    const previa = await previas.previa(url)
    c.header('cache-control', 'private, max-age=3600')
    return c.json({ previa })
  })

  const doWs = <T extends { workspaceId: Id }>(x: T | null, ws: Workspace): T => {
    if (!x || x.workspaceId !== ws.id) throw new ErroPedido(404, 'Não encontrado.')
    return x
  }

  w.get('/', (c) => {
    const ws = c.get('workspace')
    const p = c.get('pessoa')
    const v = visao(c)
    const l = leitor(c)
    return c.json({
      workspace: { ...ws, ajustes: { ...ws.ajustes, sso: ssoPublico(ws.ajustes.sso, permissoes(c)) } },
      cargo: c.get('cargo'),
      permissoes: [...permissoes(c)],
      escopo: v.escopo,
      membros: db.membros(ws.id),
      setores: v.setores,
      cargosTime: db.cargosTime(ws.id),
      meuUso: usoDaPessoa(ws, p.id),
      agentes: v.agentes,
      conversas: db.conversasDe(ws.id, p.id),
      aprovacoes: db
        .aprovacoes(ws.id, 'pendente')
        .filter((a) => v.ve(a.agenteId))
        .map(l.aprovacao),
      propostas: db.propostas(ws.id, 'aberta').filter((x) => v.ve(x.agenteId)),
      habilidades: doEscopo(c, db.habilidades(ws.id), (h) => h.agenteId),
      conexoes: db.conexoes(ws.id),
      // só o nome: as mensagens dos apps de fora mostram quem escreveu
      integracoes: db.integracoes(ws.id).map((x) => ({ id: x.id, nome: x.nome })),
      maquinas: db.maquinas(ws.id),
      provedores: PROVEDORES,
      grupos: GRUPOS_FERRAMENTAS,
    })
  })

  w.patch('/', async (c) => {
    exige(c, 'workspace.ajustes')
    const b = await corpo(
      c,
      z.object({
        nome: z.string().trim().min(1).max(80).optional(),
        ajustes: z
          .object({
            autonomia: esquemaPoliticaWs,
            visibilidade: z.enum(['tudo', 'setores', 'proprio']),
            sso: esquemaSso,
            linguagem: z.enum(['simples', 'tecnica']),
            comoFizAberto: z.boolean(),
            cor: z
              .string()
              .regex(/^#[0-9a-fA-F]{6}$/)
              .transform((s) => s.toLowerCase())
              .nullable(),
            simbolo: z
              .string()
              .max(60)
              .refine(
                simboloDeWorkspaceValido,
                'escolha uma forma e uma cor da lista (o Broto é só para pessoas)',
              )
              .nullable(),
            logo: z
              .string()
              .max(200_000, 'a logo precisa ter menos de 150 KB')
              .regex(/^data:image\/(png|jpeg|webp);base64,/, 'use uma imagem PNG, JPEG ou WebP')
              .nullable(),
            principalId: z.string().nullable(),
            maquinaPadraoId: z.string().nullable(),
            cerebroPadrao: z
              .object({
                provedor: z.enum(['anthropic', 'openai', 'ollama', 'claude-code', 'demo']),
                modelo: z.string().min(1).max(120),
              })
              .nullable(),
            tetoMensal: z.number().positive().max(1_000_000).nullable(),
            permissoesTodos: z.array(z.enum(TODAS_PERMISSOES as [Permissao, ...Permissao[]])),
            cerebro: z.object({
              tipos: z
                .array(
                  z.object({
                    id: z
                      .string()
                      .trim()
                      .min(1)
                      .max(40)
                      .regex(/^[a-z0-9-]+$/),
                    nome: z.string().trim().min(1).max(60),
                    descricao: z.string().max(200),
                    icone: z.string().max(30),
                    cor: z.string().max(20),
                    secoes: z
                      .array(
                        z.object({ titulo: z.string().trim().min(1).max(80), dica: z.string().max(200) }),
                      )
                      .max(20),
                    escrita: z.enum(['livre', 'revisao', 'pessoas']),
                    revisarDias: z.number().int().min(1).max(3650).nullable(),
                    modelo: z.string().max(40),
                  }),
                )
                .max(60),
              modelos: z.array(z.string().max(40)).max(20),
              nuncaGuardar: z.array(z.string().trim().min(1).max(80)).max(100),
              lerAntes: z.boolean(),
              escreverDepois: z.boolean(),
              orcamento: z.number().int().min(1000).max(40_000),
            }),
            limites: z.object({
              padrao: z.number().positive().max(1_000_000).nullable(),
              porCargo: z.record(z.string().max(60), z.number().positive().max(1_000_000).nullable()),
              porPessoa: z.record(z.string().max(60), z.number().positive().max(1_000_000).nullable()),
              noLimite: z.enum(['parar', 'avisar']),
              aviso80: z.boolean(),
            }),
            precos: z.record(
              z.string().min(1).max(120),
              z.object({ entrada: z.number().min(0).max(1000), saida: z.number().min(0).max(1000) }),
            ),
            fuso: z.string().refine((f) => {
              try {
                new Intl.DateTimeFormat('pt-BR', { timeZone: f })
                return true
              } catch {
                return false
              }
            }, 'fuso horário inválido'),
          })
          .partial()
          .optional(),
      }),
    )
    if (b.ajustes?.principalId) doWs(db.agente(b.ajustes.principalId), c.get('workspace'))
    if (b.ajustes?.maquinaPadraoId) {
      exige(c, 'maquinas.gerenciar')
      doWs(db.maquina(b.ajustes.maquinaPadraoId), c.get('workspace'))
    }
    if (b.ajustes?.permissoesTodos) exige(c, 'cargos.gerenciar')
    const antes = c.get('workspace')
    const ws = db.atualizaWorkspace(antes.id, b)
    // domínio que saiu do SSO fica livre para outro workspace provar (#688)
    if (b.ajustes?.sso && ws) db.soltaDominiosSso(ws.id, ws.ajustes.sso.dominios)
    // o histórico guarda o que a tela mudou (menos o SSO, que tem segredo e tela própria)
    const mudou = Object.fromEntries(
      Object.entries(b.ajustes ?? {}).filter(
        ([k, v]) =>
          k !== 'sso' && JSON.stringify(v) !== JSON.stringify(antes.ajustes[k as keyof typeof antes.ajustes]),
      ),
    )
    if (Object.keys(mudou).length)
      registraMudancaDaTela(c, {
        alvoTipo: 'workspace',
        alvoId: antes.id,
        alvoNome: antes.nome,
        acao: 'alterar',
        antes: Object.fromEntries(
          Object.keys(mudou).map((k) => [k, antes.ajustes[k as keyof typeof antes.ajustes]]),
        ),
        depois: mudou,
      })
    if (b.ajustes?.limites || b.ajustes?.permissoesTodos)
      db.registra({
        workspaceId: antes.id,
        tipo: b.ajustes.limites ? 'workspace.limites' : 'workspace.permissoes',
        atorTipo: 'pessoa',
        atorId: c.get('pessoa').id,
        resumo: b.ajustes.limites ? 'Mudou os limites de uso por pessoa' : 'Mudou o que todo o time pode',
        dados: {},
      })
    if (b.ajustes?.permissoesTodos) avisa(antes.id, { tipo: 'membros' })
    // a cor nova repinta o app de todo mundo que está com o workspace aberto
    if (b.ajustes && 'cor' in b.ajustes && b.ajustes.cor !== (antes.ajustes.cor ?? null))
      avisa(antes.id, { tipo: 'workspace' })
    return c.json(ws)
  })

  // ---- pessoas do time e convites

  w.get('/pessoas', (c) => {
    const ws = c.get('workspace')
    return c.json({
      membros: db.membros(ws.id),
      convites: permissoes(c).has('pessoas.convidar') ? db.convites(ws.id) : [],
      email: Boolean(enviador),
    })
  })

  w.post('/convites', async (c) => {
    exige(c, 'pessoas.convidar')
    const ws = c.get('workspace')
    const p = c.get('pessoa')
    const b = await corpo(
      c,
      z.object({ email: z.email(), cargo: z.enum(['admin', 'membro']).default('membro') }),
    )
    const ja = db.pessoaPorEmail(b.email)
    if (ja && db.cargo(ws.id, ja.id)) throw new ErroPedido(409, `${ja.nome} já está no time.`)
    const cv = db.criaConvite({ workspaceId: ws.id, email: b.email, cargo: b.cargo, criadoPor: p.id })
    registraMudancaDaTela(c, {
      alvoTipo: 'convite',
      alvoId: cv.id,
      alvoNome: cv.email,
      acao: 'criar',
      antes: null,
      depois: { email: cv.email, cargo: cv.cargo },
    })
    const link = `${cfg.PUBLIC_URL}/convite/${cv.token}`
    let enviado = false
    if (enviador) {
      await enviador({
        para: cv.email,
        assunto: `${p.nome} chamou você para o ${ws.nome} no broto.chat`,
        texto: `${p.nome} chamou você para o time ${ws.nome}, onde pessoas e agentes trabalham juntos.\n\nEntre por aqui:\n${link}`,
      })
        .then(() => {
          enviado = true
        })
        .catch((e) => log.error('convite', { erro: descreveErro(e) }))
    }
    db.registra({
      workspaceId: ws.id,
      tipo: 'pessoa.convidada',
      atorTipo: 'pessoa',
      atorId: p.id,
      resumo: `Convidou ${cv.email}`,
      dados: { conviteId: cv.id },
    })
    return c.json({ convite: cv, link, enviado }, 201)
  })

  w.delete('/convites/:id', (c) => {
    exige(c, 'pessoas.convidar')
    db.apagaConvite(c.get('workspace').id, c.req.param('id'))
    return c.json({ ok: true })
  })

  w.patch('/membros/:id', async (c) => {
    const ws = c.get('workspace')
    const p = c.get('pessoa')
    const b = await corpo(
      c,
      z.object({
        cargo: z.enum(['dono', 'admin', 'membro']).optional(),
        cargos: z.array(z.string().max(60)).max(50).optional(),
        setores: z.array(z.string().max(60)).max(200).optional(),
        escopo: z.enum(['tudo', 'setores', 'proprio']).nullable().optional(),
      }),
    )
    const alvo = c.req.param('id')
    const atual = db.cargo(ws.id, alvo)
    if (!atual) throw new ErroPedido(404, 'Essa pessoa não está no time.')
    if (b.setores !== undefined || b.escopo !== undefined) {
      exige(c, 'pessoas.gerenciar')
      const daqui = new Set(db.setores(ws.id).map((s) => s.id))
      if (b.setores?.some((id) => !daqui.has(id))) throw new ErroPedido(404, 'Setor não encontrado.')
      const antes = db.membro(ws.id, alvo)
      const visao = {
        ...(b.setores !== undefined ? { setores: b.setores } : {}),
        ...(b.escopo !== undefined ? { escopo: b.escopo } : {}),
      }
      db.mudaVisaoDoMembro(ws.id, alvo, visao)
      if (antes)
        registraMudancaDaTela(c, {
          alvoTipo: 'pessoa',
          alvoId: alvo,
          alvoNome: antes.nome,
          acao: 'alterar',
          antes: Object.fromEntries(Object.keys(visao).map((k) => [k, antes[k as keyof typeof visao]])),
          depois: visao,
        })
      db.registra({
        workspaceId: ws.id,
        tipo: 'pessoa.visao',
        atorTipo: 'pessoa',
        atorId: p.id,
        resumo: `Mudou o que ${db.pessoa(alvo)?.nome ?? 'alguém'} vê`,
        dados: { pessoaId: alvo, antes: { setores: antes?.setores, escopo: antes?.escopo } },
      })
      avisa(ws.id, { tipo: 'membros' })
    }
    if (b.cargos) {
      exige(c, 'pessoas.gerenciar')
      const meus = permissoes(c)
      const daqui = db.cargosTime(ws.id)
      const antes = db.membro(ws.id, alvo)?.cargos ?? []
      for (const id of b.cargos) {
        const ct = daqui.find((x) => x.id === id)
        if (!ct) throw new ErroPedido(404, 'Cargo não encontrado.')
        if (!antes.includes(id) && ct.permissoes.some((x) => !meus.has(x)))
          throw new ErroPedido(403, `O cargo ${ct.nome} dá coisas que você não pode dar.`)
      }
      db.mudaCargosDoMembro(ws.id, alvo, b.cargos)
      registraMudancaDaTela(c, {
        alvoTipo: 'pessoa',
        alvoId: alvo,
        alvoNome: db.pessoa(alvo)?.nome ?? '',
        acao: 'alterar',
        antes: { cargos: antes },
        depois: { cargos: b.cargos },
      })
      db.registra({
        workspaceId: ws.id,
        tipo: 'pessoa.cargo',
        atorTipo: 'pessoa',
        atorId: p.id,
        resumo: `Mudou os cargos de ${db.pessoa(alvo)?.nome ?? 'alguém'}`,
        dados: { pessoaId: alvo, antes },
      })
      avisa(ws.id, { tipo: 'membros' })
    }
    if (!b.cargo || b.cargo === atual) return c.json(db.membros(ws.id))
    if (c.get('cargo') !== 'dono') throw new ErroPedido(403, 'Só quem é dono muda o papel das pessoas.')
    if (
      atual === 'dono' &&
      b.cargo !== 'dono' &&
      db.membros(ws.id).filter((m) => m.cargo === 'dono').length < 2
    )
      throw new ErroPedido(409, 'O time precisa de pelo menos um dono.')
    db.mudaCargo(ws.id, alvo, b.cargo)
    registraMudancaDaTela(c, {
      alvoTipo: 'pessoa',
      alvoId: alvo,
      alvoNome: db.pessoa(alvo)?.nome ?? '',
      acao: 'alterar',
      antes: { cargo: atual },
      depois: { cargo: b.cargo },
    })
    avisa(ws.id, { tipo: 'membros' })
    db.registra({
      workspaceId: ws.id,
      tipo: 'pessoa.cargo',
      atorTipo: 'pessoa',
      atorId: p.id,
      resumo: `Mudou ${db.pessoa(alvo)?.nome ?? 'alguém'} para ${b.cargo}`,
      dados: { pessoaId: alvo, antes: atual },
    })
    return c.json(db.membros(ws.id))
  })

  w.delete('/membros/:id', (c) => {
    const ws = c.get('workspace')
    const p = c.get('pessoa')
    const alvo = c.req.param('id')
    // sair do time é sempre possível; tirar outra pessoa é para donos e admins
    if (alvo !== p.id) exige(c, 'pessoas.gerenciar')
    const atual = db.cargo(ws.id, alvo)
    if (!atual) throw new ErroPedido(404, 'Essa pessoa não está no time.')
    if (atual === 'dono' && c.get('cargo') !== 'dono' && alvo !== p.id)
      throw new ErroPedido(403, 'Só um dono tira outro dono.')
    if (atual === 'dono' && db.membros(ws.id).filter((m) => m.cargo === 'dono').length < 2)
      throw new ErroPedido(409, 'O time precisa de pelo menos um dono. Passe a posse antes de sair.')
    const saiu = db.membro(ws.id, alvo)
    db.removeMembro(ws.id, alvo)
    if (saiu)
      registraMudancaDaTela(c, {
        alvoTipo: 'pessoa',
        alvoId: alvo,
        alvoNome: saiu.nome,
        acao: 'apagar',
        antes: { ...saiu },
        depois: { removida: true },
      })
    db.registra({
      workspaceId: ws.id,
      tipo: 'pessoa.saiu',
      atorTipo: 'pessoa',
      atorId: p.id,
      resumo: alvo === p.id ? `${p.nome} saiu do time` : `Tirou ${db.pessoa(alvo)?.nome ?? 'alguém'} do time`,
      dados: { pessoaId: alvo },
    })
    return c.json({ ok: true })
  })

  // ---- preferências desta pessoa (avisos, conversas fixadas e silenciadas)

  w.get('/preferencias', (c) => c.json(db.preferencias(c.get('workspace').id, c.get('pessoa').id)))

  w.put('/preferencias', async (c) => {
    const hora = z.string().regex(/^\d{2}:\d{2}$/)
    const b = await corpo(
      c,
      z.object({
        notificacoes: z.object({
          navegador: z.boolean(),
          email: z.boolean(),
          tipos: z.object({
            aprovacoes: z.boolean(),
            mencoes: z.boolean(),
            falhas: z.boolean(),
            entregas: z.boolean(),
          }),
          silencio: z.object({ de: hora, ate: hora }).nullable(),
        }),
        conversas: z.object({
          fixadas: z.array(z.string()).max(500),
          silenciadas: z.array(z.string()).max(500),
          arquivadas: z.array(z.string()).max(2000),
        }),
      }),
    )
    return c.json(db.definePreferencias(c.get('workspace').id, c.get('pessoa').id, b))
  })

  // ---- exportar tudo (backup) e apagar o workspace

  // ---- trazer e levar o time: o arquivo é lido aqui de novo, nunca só no navegador

  const esquemaTime = z.object({
    arquivo: z.unknown(),
    escolha: z.array(z.string().max(500)).max(20_000).optional(),
    cerebro: z
      .object({
        provedor: z.enum(['demo', 'anthropic', 'openai', 'ollama', 'claude-code']),
        modelo: z.string().trim().min(1).max(120),
      })
      .optional(),
  })
  const leTime = (arquivo: unknown) => {
    const r = lePacote(arquivo)
    if (!r.ok) throw new ErroPedido(400, r.erro)
    const p = r.pacote
    if (
      p.agentes.length > LIMITES_PACOTE.agentes ||
      p.habilidades.length > LIMITES_PACOTE.habilidades ||
      p.canais.length > LIMITES_PACOTE.canais ||
      p.rotinas.length > LIMITES_PACOTE.rotinas ||
      p.memorias.length > LIMITES_PACOTE.memorias
    )
      throw new ErroPedido(400, 'O arquivo passa dos limites de uma importação (200 agentes, 1.000 rotinas).')
    return r
  }
  const depsImporta = {
    db,
    direta: (wsId: string, pessoaId: string, a: Agente) => motor.direta(wsId, pessoaId, a),
    avisa: avisa as never,
  }

  w.post('/time/previa', async (c) => {
    exige(c, 'agentes.criar')
    const ws = c.get('workspace')
    const b = await corpo(c, esquemaTime)
    const r = leTime(b.arquivo)
    const itens = planeja(depsImporta, ws, c.get('pessoa').id, { pacote: r.pacote, escolha: b.escolha })
    return c.json({
      de: r.de,
      origem: r.pacote.origem,
      pacote: r.pacote,
      itens,
      deFora: r.pacote.deFora,
      cerebro: cerebroDosImportados(db, ws),
    })
  })

  // o time do Claude Code de um repositório do GitHub (.claude/agents, skills, commands e o
  // CLAUDE.md): vira um pacote do broto, que a tela manda à prévia como qualquer arquivo de time
  w.post('/time/claude-code/github', async (c) => {
    exige(c, 'agentes.criar')
    const b = await corpo(c, z.object({ url: z.string().trim().min(1).max(500) }))
    const link = leLinkDoGithub(b.url)
    if (!link) throw new ErroPedido(400, 'Cole o link de um repositório do GitHub (github.com/dono/repo).')
    let lido: Awaited<ReturnType<typeof arquivosDoGithub>>
    try {
      lido = await arquivosDoGithub(link, caminhoDoClaudeCode, 100, d.buscaGithub ?? fetch)
    } catch (erro) {
      throw new ErroPedido(502, `Não deu para ler o GitHub: ${(erro as Error).message}.`)
    }
    const pacote = pacoteDoClaudeCode(lido.arquivos, { ref: lido.fonte, nome: `${link.dono}/${link.repo}` })
    if (!pacote.agentes.length && !pacote.habilidades.length)
      throw new ErroPedido(
        404,
        `Nenhum agente ou habilidade do Claude Code em ${lido.fonte} (procurei em .claude/).`,
      )
    return c.json({ pacote, falhas: lido.falhas, cortadas: lido.cortadas })
  })

  w.post('/time/importar', async (c) => {
    exige(c, 'agentes.criar')
    const ws = c.get('workspace')
    const b = await corpo(c, esquemaTime)
    const r = leTime(b.arquivo)
    const itens = aplica(depsImporta, ws, c.get('pessoa').id, {
      pacote: r.pacote,
      escolha: b.escolha,
      cerebro: b.cerebro,
    })
    return c.json({ itens, contagem: contagem(itens) })
  })

  w.get('/time/importados', (c) => {
    exige(c, 'agentes.criar')
    return c.json({ pacotes: db.pacotesImportados(c.get('workspace').id) })
  })

  w.get('/time/exportar', (c) => {
    exige(c, 'workspace.ajustes')
    const ws = c.get('workspace')
    const dia = new Date().toISOString().slice(0, 10)
    db.registra({
      workspaceId: ws.id,
      tipo: 'time.exportado',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: 'Exportou o time',
      dados: {},
    })
    return c.json(exportaTime(db, ws), 200, {
      'content-disposition': `attachment; filename="time-${dia}.broto.json"`,
    })
  })

  w.get('/exportar', (c) => {
    exige(c, 'workspace.ajustes')
    const ws = c.get('workspace')
    const conversas = db.conversasDe(ws.id, c.get('pessoa').id)
    const dados = {
      formato: 'broto.chat/1',
      exportadoEm: new Date().toISOString(),
      workspace: ws,
      membros: db.membros(ws.id),
      agentes: db.agentes(ws.id, true).map((a) => ({ ...a, memorias: db.memorias(a.id) })),
      conversas: conversas.map((cv) => ({ ...cv, mensagens: db.mensagens(cv.id, { limite: 100_000 }) })),
      tarefas: db.tarefas(ws.id),
      rotinas: db.rotinas(ws.id).map(({ token: _, ...r }) => r),
      habilidades: db.habilidades(ws.id),
      wiki: db.paginas(ws.id),
      entregas: db.entregas(ws.id, 100_000),
      // o cofre sai sem os valores: eles só existem cifrados neste servidor
      cofre: db.cofre(ws.id),
      auditoria: db.eventos(ws.id, 100_000),
    }
    c.header('content-disposition', `attachment; filename="broto-${ws.nome.replace(/[^\w-]+/g, '-')}.json"`)
    return c.json(dados)
  })

  w.delete('/', async (c) => {
    const ws = c.get('workspace')
    if (c.get('cargo') !== 'dono') throw new ErroPedido(403, 'Só quem é dono apaga o workspace.')
    const b = await corpo(c, z.object({ confirma: z.string() }))
    if (b.confirma.trim() !== ws.nome) throw new ErroPedido(400, 'Digite o nome do workspace para confirmar.')
    // para o que estiver rodando antes de apagar
    for (const e of db.execucoes(ws.id, { estados: ['na_fila', 'rodando', 'esperando'], limite: 500 }))
      motor.para(e.id)
    db.apagaWorkspace(ws.id)
    return c.json({ ok: true })
  })

  // ---- início: o que precisa de você, quem trabalha, o que saiu

  w.get('/inicio', (c) => {
    const ws = c.get('workspace')
    const inicioDoDia = new Date().setHours(0, 0, 0, 0)
    const l = leitor(c)
    return c.json({
      aprovacoes: pedidosDe(ws, c.get('pessoa').id),
      ativas: doEscopo(
        c,
        db.execucoes(ws.id, { estados: ['rodando', 'na_fila', 'esperando'] }),
        (e) => e.agenteId,
      ).map(l.execucao),
      entregas: db.entregas(ws.id, 100).filter(entregasPara(c)).slice(0, 6),
      rotinas: db
        .rotinas(ws.id)
        .filter(
          (r) =>
            (r.proximaEm && r.proximaEm < inicioDoDia + 86_400_000) ||
            (r.ultimaEm && r.ultimaEm >= inicioDoDia),
        )
        .map(comDescricao),
    })
  })

  // ---- caixa de entrada

  /** As propostas que esta pessoa decide: quem gere agentes ou ajustes, e quem pediu a mudança. */
  const propostasDe = (ws: Workspace, pessoaId: Id) => {
    const perms = permissoesDe(contextoDe(ws, pessoaId))
    const gere = perms.has('agentes.editar') || perms.has('workspace.ajustes')
    return db
      .propostas(ws.id, 'aberta')
      .filter((x) => gere || (x.execucaoId && db.execucao(x.execucaoId)?.pessoaId === pessoaId))
  }

  /** Saúde do servidor: versão, cópia, HTTPS, disco e as máquinas do workspace. */
  const saudeDe = (ws: Workspace) =>
    montaSaude({
      versao: VERSAO,
      canal: cfg.CANAL,
      publicUrl: cfg.PUBLIC_URL,
      versaoRegistrada: db.estadoServidor<EstadoVersao>('versao')?.valor ?? null,
      copia: db.estadoServidor<UltimaCopia>('copia')?.valor ?? null,
      disco: (d.disco ?? lerDisco)(cfg.DATA_DIR),
      maquinas: db.maquinas(ws.id),
      agora: Date.now(),
    })

  /** Caixa da pessoa do pedido: entregas, revisões e wiki só do que ela vê (#677). */
  const caixaDe = (c: Context<{ Variables: Vars }>) => {
    const ws = c.get('workspace')
    const p = c.get('pessoa')
    const estado = db.estadoCaixa(ws.id, p.id)
    const desde = Date.now() - 14 * 86_400_000
    const conversas = db.conversasDe(ws.id, p.id)
    const minhas = new Set(conversas.map((x) => x.id))
    const itens = montaCaixa({
      pessoa: p,
      agentes: db.agentes(ws.id, true),
      conversas,
      pessoas: db.membros(ws.id),
      aprovacoes: pedidosDe(ws, p.id),
      mensagens: db.mensagensComMencao(ws.id, desde).filter((m) => minhas.has(m.conversaId)),
      perguntas: db.mensagensComEscolhaAberta(ws.id, desde).filter((m) => minhas.has(m.conversaId)),
      enquetes: db.mensagensComEnqueteAberta().filter((m) => minhas.has(m.conversaId)),
      threads: db.respostasNasThreadsDa(ws.id, p.id, desde).filter((m) => minhas.has(m.conversaId)),
      // falhas de conversa alheia não entram (#662); sem conversa (rotina, tarefa), só de agente do escopo (#677)
      execucoes: doEscopo(
        c,
        db
          .execucoes(ws.id, { estados: ['falhou'], limite: 30 })
          .filter((e) => !e.conversaId || minhas.has(e.conversaId)),
        (e) => e.agenteId,
      ),
      // entrega de conversa alheia não entra, a mesma regra da Biblioteca (#675)
      entregas: db.entregas(ws.id, 40).filter(entregasPara(c)),
      tarefas: doEscopo(c, db.tarefas(ws.id), (t) => t.agenteId),
      paginas: notasDoEscopo(c, db.paginas(ws.id)),
      propostas: propostasDe(ws, p.id),
      avisosServidor: permissoesDe(contextoDe(ws, p.id)).has('workspace.ajustes')
        ? saudeDe(ws)
            .linhas.filter((l) => l.estado === 'problema')
            .map((l) => ({
              chave: `sv:${l.id}`,
              titulo: `Servidor: ${l.titulo}`,
              texto: `${l.detalhe}${l.acao ? `. ${l.acao.rotulo}.` : ''}`,
              em: Date.now(),
            }))
        : [],
      desde,
    }).filter((i) => i.pendente || !estado.arquivadas.includes(i.chave))
    return { itens, vistaEm: estado.vistaEm }
  }

  w.get('/servidor/saude', (c) => {
    exige(c, 'workspace.ajustes')
    return c.json(saudeDe(c.get('workspace')))
  })

  w.get('/caixa', (c) => c.json(caixaDe(c)))

  // painel de operação: capacidade, quem faz o quê, a fila em ordem e os contratos dos projetos
  w.get('/operacao', (c) => {
    const ws = c.get('workspace')
    const p = c.get('pessoa')
    const minhas = new Set(db.conversasDe(ws.id, p.id).map((x) => x.id))
    const agora = Date.now()
    // trabalho de conversa de que a pessoa não participa aparece sem o título
    const vista = (e: Execucao) =>
      e.conversaId && !minhas.has(e.conversaId) ? { ...e, titulo: 'Conversa de outras pessoas' } : e
    const painel = montaOperacao({
      capacidade: motor.capacidade,
      agentes: db.agentes(ws.id, true),
      ativas: db.execucoes(ws.id, { estados: ['na_fila', 'rodando', 'esperando'], limite: 500 }).map(vista),
      terminadas: db
        .execucoes(ws.id, { estados: ['pronta', 'falhou', 'parada'], limite: 2000 })
        .filter((e) => e.atualizadoEm >= agora - 86_400_000)
        .map(vista),
      verificacoes: db.eventos(ws.id, 1000, { tipo: 'contrato.verificado', desde: agora - 30 * 86_400_000 }),
    })
    return c.json(painel)
  })

  // o laço de um projeto: entregas por semana, reversões, contrato e o que falta para juntar sozinho
  const cacheLaco = new Map<string, { em: number; r: RespostaLaco }>()
  w.get('/operacao/laco', async (c) => {
    const ws = c.get('workspace')
    const repo = c.req.query('repo') ?? ''
    const agora = Date.now()
    const eventos = db.eventos(ws.id, 1000, { tipo: 'contrato.verificado', desde: agora - 30 * 86_400_000 })
    const doRepo = eventos.filter((e) => e.dados.repositorio === repo)
    if (!doRepo.length) return c.json({ erro: 'projeto sem verificações neste time' }, 404)
    const chave = `${ws.id}:${repo}`
    const guardado = cacheLaco.get(chave)
    if (guardado && agora - guardado.em < 5 * 60_000) return c.json(guardado.r)
    const token = await apps.tokenGithubDoTime(ws.id).catch(() => null)
    let r: RespostaLaco
    if (!token) r = { ok: false, motivo: 'ligue o GitHub do time para ver as entregas deste projeto' }
    else {
      const lido = await lerLaco({
        repositorio: repo,
        token,
        agora,
        ...(d.buscaGithub
          ? {
              rede: {
                fetch: (u, i) => (d.buscaGithub as typeof fetch)(u, i),
                resolver: async () => ['140.82.112.6'],
              },
            }
          : {}),
      })
      r = lido.ok
        ? {
            ok: true,
            laco: montaLaco({
              repositorio: repo,
              principal: lido.principal,
              contrato: lido.contrato,
              commits: lido.commits,
              verificacoes: doRepo.slice(0, 20).map((e) => e.dados.ok === true),
              agora,
            }),
          }
        : { ok: false, motivo: lido.motivo }
    }
    cacheLaco.set(chave, { em: agora, r })
    if (cacheLaco.size > 200) cacheLaco.delete(cacheLaco.keys().next().value as string)
    return c.json(r)
  })

  w.post('/caixa/vista', (c) => {
    const ws = c.get('workspace')
    const p = c.get('pessoa')
    db.mudaCaixa(ws.id, p.id, { vistaEm: Date.now() })
    return c.json(caixaDe(c))
  })

  w.post('/caixa/arquiva', async (c) => {
    const ws = c.get('workspace')
    const p = c.get('pessoa')
    const b = await corpo(c, z.object({ chaves: z.array(z.string().max(200)).max(200) }))
    const atual = db.estadoCaixa(ws.id, p.id).arquivadas
    db.mudaCaixa(ws.id, p.id, { arquivadas: [...new Set([...atual, ...b.chaves])] })
    return c.json(caixaDe(c))
  })

  // ---- resumo de volta (#293): só leitura da Caixa; guarda visita e dispensa por dispositivo

  const dispositivoDe = z.string().regex(/^[\w-]{8,64}$/)
  const mascaraEmails = (t: string) =>
    t.replace(/([^\s@<>()]{1})[^\s@<>()]*@([^\s@<>()]+)/g, (_m, a: string, d: string) => `${a}***@${d}`)

  const resumoDe = (c: Context<{ Variables: Vars }>, dispositivo: string) => {
    const ws = c.get('workspace')
    const p = c.get('pessoa')
    const v = db.visita(ws.id, p.id, dispositivo)
    const agora = Date.now()
    const vazio = {
      mostrar: false as const,
      fora: 0,
      grupos: { esperando: [], falhou: [], feito: [] },
      total: 0,
    }
    // primeira vez neste dispositivo: não há "fora" para resumir
    if (!v || v.ultimaVisita === 0 || agora - v.ultimaVisita < 30 * 60_000) return vazio
    const desde = Math.max(v.ultimaVisita, v.dispensadoEm)
    // conversa (diretas e threads) a pessoa lê na conversa; o resumo fica no que aconteceu com o trabalho
    const itens = caixaDe(c).itens.filter((i) => i.em > desde && i.tipo !== 'direta' && i.tipo !== 'thread')
    const corta = (i: (typeof itens)[number]) => ({
      chave: i.chave,
      tipo: i.tipo,
      titulo: mascaraEmails(i.titulo).slice(0, 120),
      autor: mascaraEmails(i.autor).slice(0, 60),
      em: i.em,
    })
    const grupos = {
      esperando: itens.filter((i) => i.pendente).map(corta),
      falhou: itens.filter((i) => !i.pendente && i.tipo === 'falha').map(corta),
      feito: itens.filter((i) => !i.pendente && i.tipo !== 'falha').map(corta),
    }
    const total = itens.length
    return { mostrar: total > 0, fora: agora - v.ultimaVisita, grupos, total }
  }

  w.get('/resumo', (c) => {
    const d = dispositivoDe.safeParse(c.req.query('dispositivo'))
    if (!d.success) throw new ErroPedido(400, 'Dispositivo inválido.')
    return c.json(resumoDe(c, d.data))
  })

  w.post('/resumo/visita', async (c) => {
    const ws = c.get('workspace')
    const p = c.get('pessoa')
    const b = await corpo(c, z.object({ dispositivo: dispositivoDe }))
    db.marcaVisita(ws.id, p.id, b.dispositivo, { ultimaVisita: Date.now() })
    return c.json({ ok: true })
  })

  w.post('/resumo/dispensa', async (c) => {
    const ws = c.get('workspace')
    const p = c.get('pessoa')
    const b = await corpo(c, z.object({ dispositivo: dispositivoDe }))
    const agora = Date.now()
    // repetir a dispensa no mesmo dispositivo em menos de 1 min não gera outro rastro (#377)
    const anterior = db.visita(ws.id, p.id, b.dispositivo)?.dispensadoEm ?? 0
    db.marcaVisita(ws.id, p.id, b.dispositivo, { ultimaVisita: agora, dispensadoEm: agora })
    if (agora - anterior >= 60_000) {
      db.registra({
        workspaceId: ws.id,
        tipo: 'resumo.dispensado',
        atorTipo: 'pessoa',
        atorId: p.id,
        resumo: 'Dispensou o resumo de volta',
        dados: {},
      })
    }
    return c.json({ ok: true })
  })

  // ---- agentes

  w.get('/agentes', (c) =>
    c.json(doEscopo(c, db.agentes(c.get('workspace').id, c.req.query('arquivados') === '1'), (a) => a.id)),
  )

  /** Cada reserva com conta precisa de uma conta deste workspace, do mesmo provedor. */
  const validaContasReserva = (
    ws: Workspace,
    lista: { provedor: string; contaId?: string | null }[] | undefined,
  ) => {
    for (const m of lista ?? []) {
      if (!m.contaId) continue
      const conta = db.contaIa(m.contaId)
      if (!conta || conta.workspaceId !== ws.id)
        throw new ErroPedido(400, 'A conta da reserva não existe neste workspace.')
      if (conta.provedor !== m.provedor)
        throw new ErroPedido(400, 'O provedor da reserva não é o da conta escolhida.')
    }
  }

  w.post('/agentes', async (c) => {
    const ws = c.get('workspace')
    exige(c, 'agentes.criar')
    const b = await corpo(c, esquemaAgente)
    if (db.agentePorNome(ws.id, b.nome)) throw new ErroPedido(409, `Já existe um agente chamado ${b.nome}.`)
    if (b.setorId) doWs(db.setor(b.setorId), ws)
    if (b.somenteLocal) validaSomenteLocal(b.provedor, b.reserva, b.modeloReserva)
    validaModeloReserva(b.modeloReserva)
    validaContasReserva(ws, b.modeloReserva)
    const { somenteLocal, modeloReserva, politicaTroca, ...resto } = b
    // sem chapéu nem cor na criação, o padrão é um par que ninguém usa no workspace (#888, #910)
    const enviado = (await c.req.json().catch(() => ({}))) as Record<string, unknown>
    const auto =
      b.chapeu === undefined && !('cor' in enviado)
        ? aparenciaAutomatica(db.agentes(ws.id).map((x) => ({ chapeu: x.chapeu, cor: x.cor })))
        : null
    // o rosto é automático: um dos menos usados no workspace, sem ninguém escolher
    const expressao = resto.expressao ?? expressaoAutomatica(db.agentes(ws.id).map((x) => x.expressao))
    let a = db.criaAgente(ws.id, {
      ...resto,
      expressao,
      ...(auto ?? {}),
      setorId: b.setorId ?? null,
      responsavelId: c.get('pessoa').id,
      criadoPor: c.get('pessoa').id,
    })
    if (somenteLocal || modeloReserva?.length || politicaTroca)
      a = db.atualizaAgente(a.id, { somenteLocal: !!somenteLocal, modeloReserva, politicaTroca }) as Agente
    db.registra({
      workspaceId: ws.id,
      tipo: 'agente.criado',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Criou o agente ${a.nome}`,
      dados: { agenteId: a.id },
    })
    registraMudancaDaTela(c, {
      alvoTipo: 'agente',
      alvoId: a.id,
      alvoNome: a.nome,
      acao: 'criar',
      antes: null,
      depois: { nome: a.nome, funcao: a.funcao, provedor: a.provedor, modelo: a.modelo },
    })
    avisa(ws.id, { tipo: 'agente', agente: a })
    const dm = motor.direta(ws.id, c.get('pessoa').id, a)
    return c.json({ agente: a, conversaId: dm.id }, 201)
  })

  w.get('/agentes/:id', (c) => {
    const ws = c.get('workspace')
    const a = doWs(db.agente(c.req.param('id')), ws)
    if (!visao(c).ve(a.id)) throw new ErroPedido(404, 'Não encontrado.')
    const semana = Date.now() - 7 * 86_400_000
    return c.json({
      agente: a,
      execucoes: db.execucoes(ws.id, { agenteId: a.id, limite: 20 }).map(leitor(c).execucao),
      rotinas: db.rotinas(ws.id).filter((r) => r.agenteId === a.id),
      uso: db.uso(ws.id, semana).find((u) => u.agenteId === a.id) ?? { execucoes: 0, entrada: 0, saida: 0 },
    })
  })

  w.patch('/agentes/:id', async (c) => {
    const ws = c.get('workspace')
    const antes = doWs(db.agente(c.req.param('id')), ws)
    const b = await corpo(
      c,
      esquemaAgente
        .partial()
        .extend({ sempreAprovado: z.array(z.string()).optional(), autonomia: esquemaPolitica.optional() }),
    )
    // os defaults do esquema completo não podem sobrescrever o que não veio
    const enviado = (await c.req.json().catch(() => ({}))) as Record<string, unknown>
    const mudancas = Object.fromEntries(Object.entries(b).filter(([k]) => k in enviado)) as Partial<Agente>
    // autonomia é governança: quem cuida do agente não basta, precisa da permissão própria
    if (mudancas.autonomia) exige(c, 'autonomia.gerenciar')
    if (
      mudancas.nome &&
      mudancas.nome.toLowerCase() !== antes.nome.toLowerCase() &&
      db.agentePorNome(ws.id, mudancas.nome)
    ) {
      throw new ErroPedido(409, `Já existe um agente chamado ${mudancas.nome}.`)
    }
    if (mudancas.maquinaId) doWs(db.maquina(mudancas.maquinaId), ws)
    validaOrganizacao(ws, antes, mudancas)
    exigeGerencia(c, antes)
    const final = { ...antes, ...mudancas }
    if (final.somenteLocal) validaSomenteLocal(final.provedor, final.reserva, final.modeloReserva)
    validaModeloReserva(mudancas.modeloReserva)
    validaContasReserva(ws, mudancas.modeloReserva)
    // trocou de provedor: a conta fixa era do outro
    if (mudancas.provedor && mudancas.provedor !== antes.provedor && mudancas.contaIaId === undefined)
      mudancas.contaIaId = null
    if (mudancas.contaIaId) {
      exige(c, 'chaves.ia')
      const conta = db.contaIa(mudancas.contaIaId)
      if (!conta || conta.workspaceId !== ws.id || conta.removidaEm)
        throw new ErroPedido(400, 'Essa conta de IA não existe neste workspace.')
      if (conta.provedor !== final.provedor)
        throw new ErroPedido(
          400,
          'A conta é de outro provedor. Troque o provedor do agente ou escolha outra conta.',
        )
    }
    const a = db.atualizaAgente(antes.id, mudancas) as Agente
    const campos = Object.keys(mudancas).join(', ')
    const mudou = Object.keys(mudancas).filter(
      (k) => JSON.stringify(mudancas[k as keyof Agente]) !== JSON.stringify(antes[k as keyof Agente]),
    )
    if (mudou.length)
      registraMudancaDaTela(c, {
        alvoTipo: 'agente',
        alvoId: a.id,
        alvoNome: antes.nome,
        acao: 'alterar',
        antes: Object.fromEntries(mudou.map((k) => [k, antes[k as keyof Agente]])),
        depois: Object.fromEntries(mudou.map((k) => [k, mudancas[k as keyof Agente]])),
      })
    db.registra({
      workspaceId: ws.id,
      tipo: 'agente.alterado',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Mudou ${campos} de ${a.nome}`,
      dados: {
        agenteId: a.id,
        antes: Object.fromEntries(Object.keys(mudancas).map((k) => [k, antes[k as keyof Agente]])),
      },
    })
    avisa(ws.id, { tipo: 'agente', agente: a })
    return c.json(a)
  })

  /** Uma cópia do agente: mesmo jeito, instruções, cérebro e acessos; sem memória nem conversas. */
  w.post('/agentes/:id/duplicar', (c) => {
    const ws = c.get('workspace')
    exige(c, 'agentes.criar')
    const a = doWs(db.agente(c.req.param('id')), ws)
    let n = `${a.nome} 2`
    for (let i = 3; db.agentePorNome(ws.id, n); i++) n = `${a.nome} ${i}`
    const novo = db.criaAgente(ws.id, {
      nome: n,
      funcao: a.funcao,
      cor: a.cor,
      expressao: a.expressao,
      instrucoes: a.instrucoes,
      provedor: a.provedor,
      modelo: a.modelo,
      esforco: a.esforco,
      acessos: a.acessos,
      reserva: a.reserva,
      responsavelId: c.get('pessoa').id,
      setorId: a.setorId,
      criadoPor: c.get('pessoa').id,
    })
    db.atualizaAgente(novo.id, {
      respondeA: a.respondeA,
      quemFala: a.quemFala,
      sitesLiberados: a.sitesLiberados,
      limiteMensal: a.limiteMensal,
      limiteExecucoes: a.limiteExecucoes,
      somenteLocal: a.somenteLocal,
      modeloReserva: a.modeloReserva,
      politicaTroca: a.politicaTroca,
      sempreAprovado: a.sempreAprovado,
    })
    const pronto = db.agente(novo.id) as Agente
    db.registra({
      workspaceId: ws.id,
      tipo: 'agente.criado',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Duplicou ${a.nome} como ${n}`,
      dados: { agenteId: novo.id, origem: a.id },
    })
    avisa(ws.id, { tipo: 'agente', agente: pronto })
    const conversa = motor.direta(ws.id, c.get('pessoa').id, pronto)
    return c.json({ agente: pronto, conversaId: conversa.id }, 201)
  })

  /** As versões anteriores das instruções, da mais nova para a mais antiga. */
  w.get('/agentes/:id/versoes', (c) => {
    const ws = c.get('workspace')
    const a = doWs(db.agente(c.req.param('id')), ws)
    const versoes = db
      .eventos(ws.id, 200, { tipo: 'agente.alterado', dado: ['agenteId', a.id] })
      .filter((e) => typeof (e.dados.antes as Record<string, unknown> | undefined)?.instrucoes === 'string')
      .map((e) => ({
        em: e.criadoEm,
        por: e.atorId ? (db.pessoa(e.atorId)?.nome ?? '?') : 'Sistema',
        instrucoes: (e.dados.antes as { instrucoes: string }).instrucoes,
      }))
    return c.json(versoes)
  })

  w.post('/agentes/:id/arquivar', (c) => {
    const ws = c.get('workspace')
    exigeGerencia(c, db.agente(c.req.param('id')))
    const a = doWs(db.agente(c.req.param('id')), ws)
    const novo = db.atualizaAgente(a.id, { arquivado: true, estado: 'dormindo' }) as Agente
    if (ws.ajustes.principalId === a.id) db.atualizaWorkspace(ws.id, { ajustes: { principalId: null } })
    db.registra({
      workspaceId: ws.id,
      tipo: 'agente.arquivado',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Arquivou ${a.nome}`,
      dados: { agenteId: a.id },
    })
    avisa(ws.id, { tipo: 'agente', agente: novo })
    return c.json(novo)
  })

  // ---- Telegram (ADR 0071)

  w.get('/telegram', (c) => {
    const ws = c.get('workspace')
    const p = c.get('pessoa')
    return c.json({
      bot: telegram.estado(ws.id),
      podeConfigurar: permissoes(c).has('workspace.ajustes'),
      chats: db
        .chatsTelegram(ws.id)
        .filter((x) => x.pessoaId === p.id)
        .map(({ tokenCifrado: _, tokenHash: __, ...x }) => x),
    })
  })

  w.put('/telegram', async (c) => {
    const ws = c.get('workspace')
    exige(c, 'workspace.ajustes')
    const b = await corpo(
      c,
      z.object({
        token: z
          .string()
          .trim()
          .regex(/^\d{5,15}:[\w-]{30,60}$/, 'Token do @BotFather inválido.'),
      }),
    )
    try {
      const r = await telegram.configura(ws.id, b.token)
      db.registra({
        workspaceId: ws.id,
        tipo: 'telegram.bot',
        atorTipo: 'pessoa',
        atorId: c.get('pessoa').id,
        resumo: `Ligou o bot @${r.usuario} do Telegram`,
        dados: { usuario: r.usuario },
      })
      return c.json(r)
    } catch {
      // a mensagem bruta pode trazer a URL com o token: não devolve
      throw new ErroPedido(400, 'O Telegram recusou o token. Confira se copiou inteiro do @BotFather.')
    }
  })

  w.delete('/telegram', (c) => {
    const ws = c.get('workspace')
    exige(c, 'workspace.ajustes')
    telegram.remove(ws.id)
    db.registra({
      workspaceId: ws.id,
      tipo: 'telegram.bot',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: 'Tirou o bot do Telegram',
      dados: {},
    })
    return c.json({ ok: true })
  })

  w.post('/telegram/link', async (c) => {
    const ws = c.get('workspace')
    const b = await corpo(c, z.object({ agenteId: z.string().min(1) }))
    const a = doWs(db.agente(b.agenteId), ws)
    exigeFalar(c, a)
    const r = telegram.codigo(ws.id, c.get('pessoa').id, a.id)
    if (!r) throw new ErroPedido(409, 'O workspace ainda não tem um bot do Telegram.')
    return c.json(r)
  })

  w.delete('/telegram/chats/:id', (c) => {
    const ws = c.get('workspace')
    const chat = db.chatsTelegram(ws.id).find((x) => x.id === c.req.param('id'))
    if (!chat || chat.pessoaId !== c.get('pessoa').id) throw new ErroPedido(404, 'Chat não encontrado.')
    telegram.desliga(chat)
    return c.json({ ok: true })
  })

  w.post('/agentes/:id/conversa', (c) => {
    const ws = c.get('workspace')
    const a = doWs(db.agente(c.req.param('id')), ws)
    exigeFalar(c, a)
    return c.json(motor.direta(ws.id, c.get('pessoa').id, a))
  })

  w.get('/agentes/:id/arquivos', async (c) => {
    const ws = c.get('workspace')
    const a = doWs(db.agente(c.req.param('id')), ws)
    const pasta = pastaDoAgente(cfg.DATA_DIR, a.id)
    const { readdir, mkdir, stat } = await import('node:fs/promises')
    const alvo = dentro(pasta, c.req.query('pasta') ?? '.')
    await mkdir(alvo, { recursive: true })
    const itens = await readdir(alvo, { withFileTypes: true })
    const lista = await Promise.all(
      itens.map(async (i) => ({
        nome: i.name,
        pasta: i.isDirectory(),
        tamanho: i.isDirectory() ? 0 : (await stat(`${alvo}/${i.name}`)).size,
      })),
    )
    return c.json(lista.sort((x, y) => Number(y.pasta) - Number(x.pasta) || x.nome.localeCompare(y.nome)))
  })

  w.get('/agentes/:id/arquivo', async (c) => {
    const ws = c.get('workspace')
    const a = doWs(db.agente(c.req.param('id')), ws)
    const alvo = dentro(pastaDoAgente(cfg.DATA_DIR, a.id), c.req.query('caminho') ?? '')
    const conteudo = await readFile(alvo).catch(() => null)
    if (!conteudo) throw new ErroPedido(404, 'Arquivo não encontrado.')
    return new Response(conteudo, { headers: cabecalhosDeArquivo(alvo, conteudo) })
  })

  // ---- conversas e mensagens

  /** Nome de canal como o broto guarda: sem #, minúsculo e com hífen no lugar de espaço. */
  const nomeDeCanal = (s: string) => s.replace(/^#+/, '').trim().toLowerCase().replace(/\s+/g, '-')
  /** Recusa um nome que já é de outro canal do workspace (#703). */
  const exigeNomeLivre = (workspaceId: Id, nome: string, outroQue?: Id) => {
    const alvo = nomeDeCanal(nome)
    if (db.canais(workspaceId).some((x) => x.id !== outroQue && nomeDeCanal(x.nome) === alvo))
      throw new ErroPedido(409, `Já existe um #${alvo}.`)
  }

  w.post('/conversas', async (c) => {
    const ws = c.get('workspace')
    exige(c, 'canais.criar')
    const b = await corpo(
      c,
      z.object({
        nome: z
          .string()
          .trim()
          .min(1)
          .max(60)
          .transform(nomeDeCanal)
          .refine((s) => s.length > 0, 'Dê um nome ao canal.'),
        descricao: z.string().max(300).default(''),
        agentes: z.array(z.string()).default([]),
      }),
    )
    exigeNomeLivre(ws.id, b.nome)
    const todos = db.membros(ws.id).map((m) => ({ tipo: 'pessoa' as const, id: m.id }))
    const agentes = b.agentes
      .filter((id) => db.agente(id)?.workspaceId === ws.id)
      .map((id) => ({ tipo: 'agente' as const, id }))
    const conv = db.criaConversa(ws.id, 'canal', b.nome, [...todos, ...agentes], { descricao: b.descricao })
    avisa(ws.id, { tipo: 'conversa', conversa: conv })
    return c.json(conv, 201)
  })

  /** A "Conversa rápida" do notch (ADR 0049): uma por pessoa e workspace, direta com a Seiva. */
  w.post('/conversa-rapida', (c) => {
    const ws = c.get('workspace')
    const p = c.get('pessoa')
    const existente = db.conversaRapida(ws.id, p.id)
    if (existente) return c.json(existente)
    const seiva = ws.ajustes.principalId ? db.agente(ws.ajustes.principalId) : null
    if (!seiva || seiva.arquivado || seiva.workspaceId !== ws.id)
      throw new ErroPedido(409, 'Este workspace ainda não tem a Seiva.')
    exigeFalar(c, seiva)
    const nova = db.criaConversaRapida(ws.id, p.id, seiva)
    avisa(ws.id, { tipo: 'conversa', conversa: nova })
    return c.json(nova, 201)
  })

  const conversaVisivel = (c: { get: (k: 'workspace' | 'pessoa') => Workspace | Pessoa }, id: Id) => {
    const ws = c.get('workspace') as Workspace
    const p = c.get('pessoa') as Pessoa
    const conv = doWs(db.conversa(id), ws)
    if (!db.participantes(conv.id).some((x) => x.tipo === 'pessoa' && x.id === p.id)) {
      throw new ErroPedido(404, 'Conversa não encontrada.')
    }
    return conv
  }

  // ---- cartões nativos na Conversa (ADR 0032)

  w.get('/cartoes/:id', (c) => {
    const ws = c.get('workspace')
    const k = db.cartao(c.req.param('id'))
    if (!k || k.workspaceId !== ws.id) throw new ErroPedido(404, 'Cartão não encontrado.')
    conversaVisivel(c, k.conversaId)
    return c.json(k)
  })

  // a tela manda só {acaoId}; o servidor executa o que ELE gravou. Repetir não repete o efeito.
  w.post('/cartoes/:id/acao', async (c) => {
    const ws = c.get('workspace')
    const p = c.get('pessoa')
    const b = await corpo(c, z.object({ acaoId: z.string().min(1).max(100) }))
    const k = db.cartao(c.req.param('id'))
    if (!k || k.workspaceId !== ws.id || k.pessoaId !== p.id)
      throw new ErroPedido(404, 'Cartão não encontrado.')
    conversaVisivel(c, k.conversaId)
    const botao = k.cartao.acoes.find((x) => x.acaoId === b.acaoId)
    if (!botao) throw new ErroPedido(404, 'Esse botão não existe neste cartão.')
    const r = db.executaAcaoCartao(
      k.id,
      botao.acaoId,
      p.id,
      () => {
        if (botao.acao === 'abrir') return { acao: 'abrir', abrir: botao.alvo ?? '' }
        if (botao.acao === 'ver_na_tela') return { acao: 'ver_na_tela', rota: botao.alvo ?? '' }
        // aprovar não executa: leva ao cartão de aprovação, com a autonomia da pessoa valendo
        return { acao: 'aprovar', encaminhado: 'aprovacao', alvo: botao.alvo ?? '' }
      },
      botao.acao === 'aprovar',
    )
    if (!r.ok) {
      if (r.motivo === 'fechado') throw new ErroPedido(409, 'Este cartão já foi resolvido ou expirou.')
      throw new ErroPedido(404, 'Cartão não encontrado.')
    }
    if (!r.repetida)
      db.registra({
        workspaceId: ws.id,
        tipo: 'cartao.acao',
        atorTipo: 'pessoa',
        atorId: p.id,
        resumo: `Usou o botão ${botao.acao} de um cartão`,
        dados: { cartaoId: k.id, acao: botao.acao },
      })
    return c.json({ ...r.resultado, repetida: r.repetida })
  })

  w.get('/conversas/:id', (c) => {
    const conv = conversaVisivel(c, c.req.param('id'))
    return c.json({ conversa: conv, participantes: db.participantes(conv.id) })
  })

  // ---- escopo visível da Conversa (#294): só reduz aqui; ampliar passa pelo cartão (#166)

  /** O agente precisa ser deste workspace e estar nesta conversa. */
  const agenteDaConversa = (conv: Conversa, agenteId: Id): Agente => {
    const a = db.agente(agenteId)
    const esta =
      conv.agenteId === agenteId ||
      db.participantes(conv.id).some((x) => x.tipo === 'agente' && x.id === agenteId)
    if (!a || a.workspaceId !== conv.workspaceId || !esta)
      throw new ErroPedido(404, 'Agente não está nesta conversa.')
    return a
  }
  const escopoAgora = (conv: Conversa, a: Agente) => {
    const ws = db.workspace(conv.workspaceId) as Workspace
    return escopoDoMotor(a, ws.ajustes.principalId ?? null, db.reducoesConversa(conv.id, a.id))
  }

  w.get('/conversas/:id/escopo', (c) => {
    const conv = conversaVisivel(c, c.req.param('id'))
    const so = c.req.query('agente')
    const ids = so
      ? [so]
      : [
          ...new Set([
            ...(conv.agenteId ? [conv.agenteId] : []),
            ...db
              .participantes(conv.id)
              .filter((x) => x.tipo === 'agente')
              .map((x) => x.id),
          ]),
        ]
    return c.json(
      ids.map((id) => {
        const a = agenteDaConversa(conv, id)
        return { agenteId: a.id, escopo: escopoAgora(conv, a) }
      }),
    )
  })

  w.post('/conversas/:id/escopo/reduzir', async (c) => {
    const conv = conversaVisivel(c, c.req.param('id'))
    const b = await corpo(
      c,
      z.object({
        agenteId: z.string().min(1).max(80),
        grupo: z.string().min(1).max(40),
        acesso: z.enum(['nenhum', 'ler', 'escrever']),
      }),
    )
    exigeNoCanal(c, conv, 'gerenciar')
    const a = agenteDaConversa(conv, b.agenteId)
    const antes = escopoAgora(conv, a)
    if (antes.restrito) throw new ErroPedido(409, 'Não deu para ler o escopo desta conversa. Tente de novo.')
    const item = [...antes.pode, ...antes.naoPode].find((x) => x.grupo === b.grupo)
    if (!item) throw new ErroPedido(400, 'Grupo de ferramentas desconhecido.')
    if (!podeReduzir(item.acesso, b.acesso))
      throw new ErroPedido(400, 'Aqui só dá para reduzir. Para ampliar, peça aprovação.')
    const p = c.get('pessoa')
    db.reduzConversa(conv.id, a.id, b.grupo, b.acesso, p.id)
    db.registra({
      workspaceId: conv.workspaceId,
      tipo: 'conversa.escopo.reduzido',
      atorTipo: 'pessoa',
      atorId: p.id,
      resumo: `Reduziu ${item.nome} de ${a.nome} nesta conversa`,
      dados: { conversaId: conv.id, agenteId: a.id, grupo: b.grupo, de: item.acesso, para: b.acesso },
    })
    avisa(conv.workspaceId, { tipo: 'escopo', conversaId: conv.id, agenteId: a.id })
    return c.json({ escopo: escopoAgora(conv, a), desfazerAte: Date.now() + DESFAZER_ESCOPO_MS })
  })

  w.post('/conversas/:id/escopo/desfazer', async (c) => {
    const conv = conversaVisivel(c, c.req.param('id'))
    const b = await corpo(
      c,
      z.object({ agenteId: z.string().min(1).max(80), grupo: z.string().min(1).max(40) }),
    )
    const a = agenteDaConversa(conv, b.agenteId)
    const r = db.reducaoConversa(conv.id, a.id, b.grupo)
    const p = c.get('pessoa')
    if (!r || r.pessoaId !== p.id || Date.now() - r.criadoEm > DESFAZER_ESCOPO_MS)
      throw new ErroPedido(409, 'Não dá mais para desfazer esta redução.')
    db.voltaReducaoConversa(conv.id, a.id, b.grupo)
    db.registra({
      workspaceId: conv.workspaceId,
      tipo: 'conversa.escopo.desfeito',
      atorTipo: 'pessoa',
      atorId: p.id,
      resumo: `Desfez a redução de ${a.nome} nesta conversa`,
      dados: { conversaId: conv.id, agenteId: a.id, grupo: b.grupo, voltouPara: r.anterior },
    })
    avisa(conv.workspaceId, { tipo: 'escopo', conversaId: conv.id, agenteId: a.id })
    return c.json({ escopo: escopoAgora(conv, a) })
  })

  w.patch('/conversas/:id', async (c) => {
    const conv = conversaVisivel(c, c.req.param('id'))
    const b = await corpo(
      c,
      z.object({
        nome: z.string().trim().min(1).max(60).optional(),
        descricao: z.string().max(300).optional(),
        permissoes: z
          .array(
            z.object({
              alvo: z.string().max(80),
              enviar: z.enum(['permitir', 'negar']).optional(),
              chamar: z.enum(['permitir', 'negar']).optional(),
              gerenciar: z.enum(['permitir', 'negar']).optional(),
            }),
          )
          .max(200)
          .optional(),
        arquivada: z.boolean().optional(),
        respostas: z.record(z.string(), z.enum(['chamado', 'sempre', 'nunca'])).optional(),
      }),
    )
    exigeNoCanal(c, conv, 'gerenciar')
    if (b.nome && conv.tipo === 'canal') exigeNomeLivre(conv.workspaceId, b.nome, conv.id)
    if ((b.arquivada !== undefined || b.respostas) && conv.tipo !== 'canal')
      throw new ErroPedido(400, 'Só canais podem ser arquivados ou ter modo de resposta.')
    if (b.respostas) {
      for (const id of Object.keys(b.respostas))
        if (db.agente(id)?.workspaceId !== conv.workspaceId)
          throw new ErroPedido(400, 'Agente que não é desta equipe.')
      // só guarda o que foge do padrão
      b.respostas = Object.fromEntries(Object.entries(b.respostas).filter(([, m]) => m !== 'chamado'))
      db.registra({
        workspaceId: conv.workspaceId,
        tipo: 'conversa.respostas',
        atorTipo: 'pessoa',
        atorId: c.get('pessoa').id,
        resumo: `Mudou como os agentes respondem em #${conv.nome}`,
        dados: { conversaId: conv.id, antes: conv.respostas ?? {} },
      })
    }
    if (b.arquivada !== undefined && b.arquivada !== Boolean(conv.arquivada)) {
      db.registra({
        workspaceId: conv.workspaceId,
        tipo: b.arquivada ? 'conversa.arquivada' : 'conversa.desarquivada',
        atorTipo: 'pessoa',
        atorId: c.get('pessoa').id,
        resumo: `${b.arquivada ? 'Arquivou' : 'Desarquivou'} o canal #${conv.nome}`,
        dados: { conversaId: conv.id },
      })
    }
    if (b.permissoes) {
      // ninguém mexe em quem está acima: só o dono muda exceções de admins e donos
      if (c.get('cargo') !== 'dono') {
        const membros = db.membros(conv.workspaceId)
        const acima = (alvo: string) =>
          alvo === 'cargo:admin' ||
          alvo === 'cargo:dono' ||
          membros.some(
            (m) =>
              alvo === `pessoa:${m.id}` &&
              (m.cargo === 'dono' || (m.cargo === 'admin' && c.get('cargo') !== 'admin')),
          )
        const antes = conv.permissoes ?? []
        const mexeu = [...b.permissoes, ...antes].filter(
          (e) =>
            JSON.stringify(antes.find((x) => x.alvo === e.alvo)) !==
            JSON.stringify(b.permissoes?.find((x) => x.alvo === e.alvo)),
        )
        if (mexeu.some((e) => acima(e.alvo)))
          throw new ErroPedido(403, 'Você só muda permissões de cargos e pessoas abaixo de você.')
      }
      db.registra({
        workspaceId: conv.workspaceId,
        tipo: 'conversa.permissoes',
        atorTipo: 'pessoa',
        atorId: c.get('pessoa').id,
        resumo: `Mudou as permissões de #${conv.nome}`,
        dados: { conversaId: conv.id, antes: conv.permissoes ?? [] },
      })
    }
    const nova = db.atualizaConversa(conv.id, b)
    if (nova) avisa(conv.workspaceId, { tipo: 'conversa', conversa: nova })
    return c.json(nova)
  })

  w.delete('/conversas/:id', (c) => {
    const ws = c.get('workspace')
    const conv = conversaVisivel(c, c.req.param('id'))
    if (conv.tipo !== 'canal') throw new ErroPedido(400, 'Só canais podem ser apagados.')
    exigeNoCanal(c, conv, 'gerenciar')
    db.apagaConversa(conv.id)
    db.registra({
      workspaceId: ws.id,
      tipo: 'conversa.apagada',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Apagou o canal #${conv.nome}`,
      dados: { conversaId: conv.id },
    })
    return c.json({ ok: true })
  })

  /** Editar uma mensagem sua; se o agente ainda não respondeu, ele lê a versão nova. */
  // busca nas mensagens que a pessoa vê, com filtro de autor e de conversa (ADR 0067)
  w.get('/mensagens/busca', (c) => {
    const ws = c.get('workspace')
    const p = c.get('pessoa')
    const q = (c.req.query('q') ?? '').slice(0, 200)
    const de = c.req.query('de') || undefined
    const em = c.req.query('em') || undefined
    const achados = db.buscaMensagens(ws.id, p.id, q, {
      ...(de ? { autorId: de } : {}),
      ...(em ? { conversaId: em } : {}),
    })
    return c.json(
      achados.map(({ mensagem: m, trecho }) => ({
        id: m.id,
        conversaId: m.conversaId,
        threadId: m.threadId,
        autorTipo: m.autorTipo,
        autorId: m.autorId,
        criadoEm: m.criadoEm,
        trecho,
      })),
    )
  })

  w.patch('/mensagens/:id', async (c) => {
    const ws = c.get('workspace')
    const m = db.mensagem(c.req.param('id'))
    if (!m) throw new ErroPedido(404, 'Mensagem não encontrada.')
    conversaVisivel(c, m.conversaId)
    if (m.autorTipo !== 'pessoa' || m.autorId !== c.get('pessoa').id)
      throw new ErroPedido(403, 'Só dá para editar as suas mensagens.')
    const b = await corpo(c, z.object({ texto: z.string().trim().min(1).max(20_000) }))
    const nova = db.atualizaMensagem(m.id, { texto: b.texto }) as typeof m
    avisa(ws.id, { tipo: 'mensagem-alterada', conversaId: m.conversaId, mensagem: nova })
    return c.json(nova)
  })

  /**
   * Responder um cartão de opções (ADR 0064): a escolha fica no cartão, uma vez só, e vai ao
   * agente como mensagem da pessoa, pela mesma rota de quem escreve (mesmas permissões).
   */
  // ---- enquetes (ADR 0078): cada pessoa da conversa vota; fecha no prazo ou quando todos votaram

  const fechaEnquete = (m: Mensagem) => {
    const i = m.partes.findIndex((x) => x.tipo === 'enquete')
    const e = m.partes[i]
    if (!e || e.tipo !== 'enquete' || e.fechada) return
    const partes = m.partes.map((x, j) => (j === i ? { ...e, fechada: true } : x))
    const nova = db.atualizaMensagem(m.id, { partes }) as Mensagem
    const conv = db.conversa(m.conversaId)
    if (!conv) return
    avisa(conv.workspaceId, { tipo: 'mensagem-alterada', conversaId: m.conversaId, mensagem: nova })
    const agente = m.autorTipo === 'agente' && m.autorId ? db.agente(m.autorId) : null
    if (!agente || agente.arquivado) return
    // o resultado volta ao agente como mensagem: ele segue o trabalho com a decisão do grupo
    const { porOpcao, votantes } = contaEnquete(e)
    const nomeDe = (id: Id) => db.pessoa(id)?.nome ?? 'alguém'
    const linhas = e.opcoes.map(
      (o, k) =>
        `- ${o}: ${(porOpcao[k] ?? []).length}${(porOpcao[k] ?? []).length ? ` (${(porOpcao[k] ?? []).map(nomeDe).join(', ')})` : ''}`,
    )
    motor.recebe({
      workspaceId: conv.workspaceId,
      agenteId: agente.id,
      tipo: 'mensagem',
      chave: `enquete:${m.id}`,
      conversaId: m.conversaId,
      threadId: m.threadId,
      texto: `A enquete "${e.pergunta}" fechou com ${votantes} ${votantes === 1 ? 'voto' : 'votos'}:\n${linhas.join('\n')}\nSiga com o que o grupo decidiu.`,
      titulo: `Resultado: ${e.pergunta}`.slice(0, 80),
    })
  }
  // no prazo: confere a cada minuto, e uma vez na subida
  const conferePrazosDeEnquete = () => {
    const agora = Date.now()
    for (const m of db.mensagensComEnqueteAberta()) {
      const e = m.partes.find((x) => x.tipo === 'enquete')
      if (e?.tipo === 'enquete' && !e.fechada && e.fechaEm <= agora) fechaEnquete(m)
    }
  }
  conferePrazosDeEnquete()
  const relogioEnquetes = setInterval(conferePrazosDeEnquete, 60_000)
  relogioEnquetes.unref?.()

  w.post('/mensagens/:id/reacao', async (c) => {
    const p = c.get('pessoa')
    const m = db.mensagem(c.req.param('id'))
    if (!m) throw new ErroPedido(404, 'Mensagem não encontrada.')
    const conv = conversaVisivel(c, m.conversaId)
    if (conv.arquivada) throw new ErroPedido(409, 'Este canal está arquivado. Desarquive para reagir.')
    exigeNoCanal(c, conv, 'enviar')
    const b = await corpo(c, z.object({ emoji: z.enum(EMOJIS_DE_REACAO), por: z.boolean().optional() }))
    db.alternaReacao(m.id, { tipo: 'pessoa', id: p.id }, b.emoji, b.por)
    const nova = db.mensagem(m.id) as Mensagem
    avisa(conv.workspaceId, { tipo: 'mensagem-alterada', conversaId: m.conversaId, mensagem: nova })
    return c.json(nova)
  })

  w.post('/mensagens/:id/voto', async (c) => {
    const p = c.get('pessoa')
    const m = db.mensagem(c.req.param('id'))
    if (!m) throw new ErroPedido(404, 'Mensagem não encontrada.')
    const conv = conversaVisivel(c, m.conversaId)
    const i = m.partes.findIndex((x) => x.tipo === 'enquete')
    const e = m.partes[i]
    if (!e || e.tipo !== 'enquete') throw new ErroPedido(404, 'Esta mensagem não tem enquete.')
    if (e.fechada || e.fechaEm <= Date.now()) throw new ErroPedido(409, 'A enquete já fechou.')
    if (!db.participantes(conv.id).some((x) => x.tipo === 'pessoa' && x.id === p.id))
      throw new ErroPedido(403, 'Só quem está na conversa vota.')
    const b = await corpo(c, z.object({ opcoes: z.array(z.number().int().min(0)).max(8) }))
    const escolhas = [...new Set(b.opcoes)].filter((k) => k < e.opcoes.length).sort((x, y) => x - y)
    if (!e.multipla && escolhas.length > 1) throw new ErroPedido(400, 'Esta enquete aceita uma opção só.')
    // lista vazia tira o voto
    const votos = { ...e.votos }
    if (escolhas.length) votos[p.id] = escolhas
    else delete votos[p.id]
    const partes = m.partes.map((x, j) => (j === i ? { ...e, votos } : x))
    const nova = db.atualizaMensagem(m.id, { partes }) as Mensagem
    avisa(conv.workspaceId, { tipo: 'mensagem-alterada', conversaId: m.conversaId, mensagem: nova })
    const pessoas = db.participantes(conv.id).filter((x) => x.tipo === 'pessoa').length
    if (pessoas > 0 && Object.keys(votos).length >= pessoas) fechaEnquete(nova)
    return c.json(db.mensagem(m.id))
  })

  w.post('/mensagens/:id/escolha', async (c) => {
    const ws = c.get('workspace')
    const p = c.get('pessoa')
    const m = db.mensagem(c.req.param('id'))
    if (!m) throw new ErroPedido(404, 'Mensagem não encontrada.')
    const conv = conversaVisivel(c, m.conversaId)
    const i = m.partes.findIndex((x) => x.tipo === 'escolhas')
    const cartao = m.partes[i]
    if (m.autorTipo !== 'agente' || !cartao || cartao.tipo !== 'escolhas')
      throw new ErroPedido(404, 'Esta mensagem não tem opções.')
    const b = await corpo(c, z.object({ opcao: z.number().int().min(0) }))
    const opcao = cartao.opcoes[b.opcao]
    if (opcao === undefined) throw new ErroPedido(400, 'Opção inválida.')
    if (cartao.resposta) throw new ErroPedido(409, 'Alguém já respondeu.')
    const antes = m.partes
    const partes = antes.map((x, j) =>
      j === i ? { ...cartao, resposta: { pessoaId: p.id, opcao: b.opcao, em: Date.now() } } : x,
    )
    db.atualizaMensagem(m.id, { partes })
    const agente = m.autorId ? db.agente(m.autorId) : null
    const chama = conv.tipo === 'canal' && agente ? `@${agente.nome} ` : ''
    const texto = `> ${cartao.pergunta.replace(/\n+/g, ' ')}\n${chama}${opcao}`
    const h = new Headers(c.req.raw.headers)
    h.set('content-type', 'application/json')
    h.delete('content-length')
    const r = await app.request(`/api/w/${ws.id}/conversas/${conv.id}/mensagens`, {
      method: 'POST',
      headers: h,
      body: JSON.stringify({ texto, threadId: m.threadId }),
    })
    if (!r.ok) {
      // a mensagem não saiu: o cartão volta a ficar aberto
      db.atualizaMensagem(m.id, { partes: antes })
      return new Response(r.body, { status: r.status, headers: r.headers })
    }
    const nova = db.mensagem(m.id) as typeof m
    avisa(ws.id, { tipo: 'mensagem-alterada', conversaId: m.conversaId, mensagem: nova })
    return c.json({ mensagem: nova, resposta: await r.json() })
  })

  /**
   * Refazer: o agente responde de novo ao último pedido desta conversa (ou thread), com o texto
   * atual dele (editado ou não).
   */
  w.post('/conversas/:id/refazer', async (c) => {
    const ws = c.get('workspace')
    const conv = conversaVisivel(c, c.req.param('id'))
    const b = await corpo(c, z.object({ threadId: z.string().nullable().default(null) }))
    const msgs = db.mensagens(conv.id, b.threadId ? { threadId: b.threadId } : { limite: 50 })
    const pedido = [...msgs].reverse().find((m) => m.autorTipo === 'pessoa')
    if (!pedido) throw new ErroPedido(400, 'Não há pedido para refazer.')
    const agenteId =
      conv.agenteId ??
      [...msgs].reverse().find((m) => m.autorTipo === 'agente' && m.criadoEm > pedido.criadoEm)?.autorId
    const a = agenteId ? db.agente(agenteId) : null
    if (!a || a.arquivado) throw new ErroPedido(400, 'Nenhum agente para refazer.')
    const e = db.criaExecucao({
      workspaceId: ws.id,
      agenteId: a.id,
      conversaId: conv.id,
      threadId: b.threadId,
      pessoaId: c.get('pessoa').id,
      pedido: `${pedido.texto}\n\n(Faça de novo: a resposta anterior não serviu.)`,
      titulo: pedido.texto.slice(0, 80),
    })
    motor.enfileira(e)
    return c.json(e, 201)
  })

  w.post('/conversas/:id/participantes', async (c) => {
    const conv = conversaVisivel(c, c.req.param('id'))
    const b = await corpo(
      c,
      z.object({ tipo: z.enum(['pessoa', 'agente']), id: z.string(), remover: z.boolean().default(false) }),
    )
    if (b.remover) db.removeParticipante(conv.id, b)
    else db.adicionaParticipante(conv.id, b)
    avisa(conv.workspaceId, { tipo: 'conversa', conversa: conv })
    return c.json(db.participantes(conv.id))
  })

  w.get('/conversas/:id/mensagens', (c) => {
    const conv = conversaVisivel(c, c.req.param('id'))
    const thread = c.req.query('thread')
    const antes = c.req.query('antes')
    return c.json(
      db.mensagens(conv.id, {
        ...(thread ? { threadId: thread } : {}),
        ...(antes ? { antes: Number(antes) } : {}),
      }),
    )
  })

  // a conversa (ou uma thread dela) em Markdown, para guardar ou colar em outro lugar
  w.get('/conversas/:id/exportar', (c) => {
    const ws = c.get('workspace')
    const conv = conversaVisivel(c, c.req.param('id'))
    const thread = c.req.query('thread') || null
    let ms: Mensagem[]
    if (thread) {
      const raiz = db.mensagem(thread)
      if (!raiz || raiz.conversaId !== conv.id) throw new ErroPedido(404, 'Thread não encontrada.')
      ms = db.mensagens(conv.id, { threadId: thread })
    } else {
      // da mais antiga para a mais nova, em páginas, até 10 mil
      ms = []
      let antes: number | undefined
      while (ms.length < 10_000) {
        const pagina = db.mensagens(conv.id, { ...(antes ? { antes } : {}), limite: 500 })
        ms = [...pagina, ...ms]
        if (pagina.length < 500) break
        antes = pagina[0]?.criadoEm
      }
    }
    const nomes = new Map<string, string>()
    const autor = (m: Mensagem) => {
      const k = `${m.autorTipo}:${m.autorId}`
      if (!nomes.has(k))
        nomes.set(
          k,
          (m.autorTipo === 'pessoa' && m.autorId && db.pessoa(m.autorId)?.nome) ||
            (m.autorTipo === 'agente' && m.autorId && db.agente(m.autorId)?.nome) ||
            (m.autorTipo === 'integracao' && m.autorId && db.integracao(m.autorId)?.nome) ||
            (m.autorTipo === 'sistema' ? 'broto' : 'alguém'),
        )
      return nomes.get(k) as string
    }
    const agente = conv.agenteId ? db.agente(conv.agenteId) : null
    const nomeConv =
      conv.tipo === 'canal'
        ? `#${conv.nome}`
        : agente
          ? `Conversa com ${agente.nome}`
          : conv.nome || 'Conversa'
    const md = conversaEmMarkdown({
      titulo: thread ? `Thread em ${nomeConv}` : nomeConv,
      onde: ws.nome,
      fuso: ws.ajustes.fuso,
      exportadaEm: Date.now(),
      mensagens: ms.map((m) => ({ autor: autor(m), mensagem: m })),
    })
    db.registra({
      workspaceId: ws.id,
      tipo: 'conversa.exportada',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Exportou ${thread ? 'uma thread de ' : ''}${nomeConv} em Markdown`,
      dados: { conversaId: conv.id, ...(thread ? { threadId: thread } : {}), mensagens: ms.length },
    })
    const arquivo = `${
      nomeConv
        .replace(/^#/, '')
        .replace(/[^\p{L}\p{N}._ -]+/gu, '')
        .trim()
        .slice(0, 60) || 'conversa'
    }.md`
    return new Response(md, {
      headers: {
        'content-type': 'text/markdown; charset=utf-8',
        'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(arquivo)}`,
        'x-content-type-options': 'nosniff',
        'cache-control': 'no-store',
      },
    })
  })

  w.post('/conversas/:id/lida', (c) => {
    const conv = conversaVisivel(c, c.req.param('id'))
    db.marcaLida(conv.id, c.get('pessoa').id)
    return c.json({ ok: true })
  })

  // anexos (ADR 0068): o arquivo sobe antes, cru, e vai na mensagem pelo id
  w.post('/conversas/:id/anexos', async (c) => {
    const ws = c.get('workspace')
    const p = c.get('pessoa')
    const conv = conversaVisivel(c, c.req.param('id'))
    if (conv.arquivada) throw new ErroPedido(409, 'Este canal está arquivado. Desarquive para escrever.')
    exigeNoCanal(c, conv, 'enviar')
    const tipo = (c.req.header('content-type') ?? '').split(';')[0]?.trim().toLowerCase()
    // corpo cru: um formulário de outro site não consegue mandar este tipo sem pré-voo
    if (tipo !== 'application/octet-stream')
      throw new ErroPedido(415, 'Envie o arquivo como application/octet-stream.')
    const nomeArq = nomeDeAnexo(decodeURIComponent(c.req.header('x-nome') ?? ''))
    if (!nomeArq) throw new ErroPedido(400, 'Falta o nome do arquivo.')
    const dados = new Uint8Array(await c.req.arrayBuffer())
    if (!dados.length) throw new ErroPedido(400, 'Arquivo vazio.')
    const mime = tipoDeAnexo(c.req.header('x-tipo') ?? '', nomeArq)
    const a = db.criaAnexo({
      workspaceId: ws.id,
      conversaId: conv.id,
      pessoaId: p.id,
      nome: nomeArq,
      mime,
      tamanho: dados.length,
    })
    const alvo = caminhoDoAnexo(cfg.DATA_DIR, ws.id, a.id)
    await mkdir(join(alvo, '..'), { recursive: true })
    await writeFile(alvo, dados, { mode: 0o600 })
    return c.json(a)
  })

  w.get('/anexos/:id', async (c) => {
    const ws = c.get('workspace')
    const a = db.anexo(c.req.param('id'))
    if (!a || a.workspaceId !== ws.id) throw new ErroPedido(404, 'Anexo não encontrado.')
    conversaVisivel(c, a.conversaId)
    const dados = await readFile(caminhoDoAnexo(cfg.DATA_DIR, ws.id, a.id)).catch(() => null)
    if (!dados) throw new ErroPedido(404, 'Anexo não encontrado.')
    // imagem abre na tela; o resto só baixa, sem o navegador interpretar
    const imagem = /^image\/(png|jpeg|webp|gif)$/.test(a.mime)
    return new Response(dados, {
      headers: {
        'content-type': imagem ? a.mime : 'application/octet-stream',
        'content-disposition': `${imagem ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(a.nome)}`,
        'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'none'; sandbox",
        'cache-control': 'private, max-age=86400',
      },
    })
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
      chaveGuardada: Boolean(chaves.get(`${ws.id}:VOZ_API_KEY`)),
    }
  }

  // se a fala vira texto neste workspace, com que motor, e como andam os modelos locais
  w.get('/voz', (c) => c.json(situacaoVoz(c.get('workspace'))))

  const esquemaMotorVoz = z.discriminatedUnion('tipo', [
    z.object({ tipo: z.literal('local'), modelo: z.enum(['parakeet-tdt-v3', 'whisper-small']) }),
    z.object({
      tipo: z.literal('conta'),
      contaId: z.string().min(1).max(80),
      modelo: z.string().trim().min(1).max(120),
    }),
    z.object({
      tipo: z.literal('chave'),
      provedor: z.enum(['openai', 'groq', 'outro']),
      url: z
        .url({ protocol: /^https?$/ })
        .max(500)
        .optional(),
      modelo: z.string().trim().min(1).max(120),
    }),
  ])

  /** Escolhe o motor de voz; quem pode é quem cuida das chaves de IA, como em VOZ_URL. */
  w.put('/voz', async (c) => {
    exige(c, 'chaves.ia')
    const antes = c.get('workspace')
    const b = await corpo(
      c,
      z.object({
        motor: esquemaMotorVoz.nullable(),
        // só no modo chave: o texto troca a chave guardada; null apaga; sem o campo, fica a que há
        chave: z.string().trim().min(1).max(2000).nullable().optional(),
      }),
    )
    const motor = b.motor
    if (motor?.tipo === 'conta') {
      const conta = doWs(db.contaIa(motor.contaId), antes)
      if (conta.removidaEm || conta.provedor !== 'openai')
        throw new ErroPedido(400, 'Essa conta não transcreve. Use uma conta da OpenAI ou do Groq.')
    }
    if (motor?.tipo === 'chave' && motor.provedor === 'outro' && !motor.url)
      throw new ErroPedido(400, 'Falta o endereço do serviço.')
    if (motor?.tipo === 'local' && !vozLocal.disponivel)
      throw new ErroPedido(409, 'Este servidor não roda modelos de voz locais.')
    if (b.chave) db.guardaSegredo(antes.id, 'VOZ_API_KEY', await cifra.cifra(b.chave))
    else if (b.chave === null) db.apagaSegredo(antes.id, 'VOZ_API_KEY')
    if (b.chave !== undefined) await carregaChaves(antes.id)
    const ws = db.atualizaWorkspace(antes.id, { ajustes: { voz: motor } }) ?? antes
    db.registra({
      workspaceId: antes.id,
      tipo: 'voz.motor',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: motor
        ? `Escolheu o motor de voz: ${motorDoWs(ws)?.descricao ?? motor.tipo}`
        : 'Voltou a voz ao automático',
      dados: {
        tipo: motor?.tipo ?? 'automatico',
        chave: b.chave === undefined ? 'mantida' : b.chave ? 'trocada' : 'apagada',
      },
    })
    avisa(antes.id, { tipo: 'workspace' })
    return c.json(situacaoVoz(ws))
  })

  w.post('/voz/local/:modelo', (c) => {
    exige(c, 'chaves.ia')
    const id = MODELOS_VOZ_LOCAIS.find((x) => x.id === c.req.param('modelo'))?.id
    if (!id) throw new ErroPedido(404, 'Modelo de voz desconhecido.')
    try {
      vozLocal.baixa(id)
    } catch (e) {
      throw new ErroPedido(409, (e as Error).message)
    }
    return c.json(situacaoVoz(c.get('workspace')), 202)
  })

  w.delete('/voz/local/:modelo', async (c) => {
    exige(c, 'chaves.ia')
    const ws = c.get('workspace')
    const id = MODELOS_VOZ_LOCAIS.find((x) => x.id === c.req.param('modelo'))?.id
    if (!id) throw new ErroPedido(404, 'Modelo de voz desconhecido.')
    // o modelo é do servidor inteiro: não apaga o que outro workspace está usando
    const emUso = db
      .todosWorkspaces()
      .filter((x) => x.id !== ws.id && x.ajustes.voz?.tipo === 'local' && x.ajustes.voz.modelo === id)
    if (emUso.length) throw new ErroPedido(409, 'Outro espaço deste servidor usa este modelo.')
    await vozLocal.apaga(id).catch((e) => {
      throw new ErroPedido(409, (e as Error).message)
    })
    return c.json(situacaoVoz(ws))
  })

  /** Ditado: o áudio em WAV vira texto, que volta para o campo. Nada é gravado. */
  w.post('/voz/transcreve', async (c) => {
    const ws = c.get('workspace')
    const tipo = (c.req.header('content-type') ?? '').split(';')[0]?.trim().toLowerCase() ?? ''
    // corpo cru de áudio: um formulário de outro site não consegue mandar este tipo sem pré-voo
    if (!tipo.startsWith('audio/')) throw new ErroPedido(415, 'Envie o áudio como audio/wav.')
    const m = motorDoWs(ws)
    if (!m)
      throw new ErroPedido(
        409,
        'Ninguém transcreve a voz neste espaço. Escolha um motor em Ajustes › IA e uso › Voz.',
      )
    if (m.tipo === 'local' && !vozLocal.pronto(m.modelo))
      throw new ErroPedido(409, 'O modelo de voz ainda está sendo baixado. Tente daqui a pouco.')
    const audio = new Uint8Array(await c.req.arrayBuffer())
    if (!audio.length) throw new ErroPedido(400, 'O áudio veio vazio.')
    try {
      return c.json({ texto: (await transcreveNoWs(ws, audio, tipo)) ?? '' })
    } catch (e) {
      log.warn('ditado falhou', { erro: String(e) })
      throw new ErroPedido(502, 'O motor de voz não respondeu. Tente de novo.')
    }
  })

  // ---- reuniões: gravadas pelo app de computador, transcritas aos trechos e resumidas no fim

  /** A reunião, se é de quem pede: a dos outros nem aparece. */
  /** A transcrição de uma reunião como o modelo lê. */
  const transcricaoDaReuniao = (r: Reuniao) =>
    transcricaoEmTexto(db.trechosDa(r.id), db.pessoa(r.pessoaId)?.nome ?? 'Eu')
  /** O resumo de antes de cada evento, por 1 h: abrir de novo não pede à IA outra vez. */
  const resumosAntes = new Map<string, { ate: number; resumo: ResumoAntes | null }>()

  const minhaReuniao = (c: Context<{ Variables: Vars }>) => {
    const r = db.reuniao(c.req.param('id') ?? '')
    if (!r || r.workspaceId !== c.get('workspace').id || r.pessoaId !== c.get('pessoa').id)
      throw new ErroPedido(404, 'Reunião não encontrada.')
    return r
  }
  /**
   * Uma pergunta avulsa ao agente principal do workspace, sem ferramentas. Null quando não há IA de
   * verdade (o agente da demonstração, ou nenhum principal).
   */
  const pedeAoPrincipal = async (ws: Workspace, sistema: string, texto: string): Promise<string | null> => {
    const agente = ws.ajustes.principalId ? db.agente(ws.ajustes.principalId) : null
    if (!agente || agente.provedor === 'demo') return null
    const r = await motor.provedor(agente).responde({
      sistema,
      turnos: [{ papel: 'usuario', texto }],
      ferramentas: [],
      modelo: agente.modelo,
      esforco: 'baixo',
      pasta: pastaDoAgente(cfg.DATA_DIR, agente.id),
    })
    return r.texto.trim()
  }
  const resumindoReuniao = new Set<Id>()
  /** Escreve o resumo com o agente principal do workspace; sem IA, junta as notas e as falas. */
  const resumeReuniao = async (wsId: Id, id: Id) => {
    if (resumindoReuniao.has(id)) return
    resumindoReuniao.add(id)
    try {
      const r = db.reuniao(id)
      const ws = db.workspace(wsId)
      if (!r || !ws) return
      const nome = db.pessoa(r.pessoaId)?.nome ?? 'Eu'
      // o que o motor de voz ainda não transcreveu tem uma última chance antes das notas
      await tentaPendentes(id).catch(() => {})
      const trechos = db.trechosDa(id)
      const muda = (d: Parameters<typeof db.mudaReuniao>[1]) => {
        const nova = db.mudaReuniao(id, d)
        if (nova) avisa(wsId, { tipo: 'reuniao', reuniao: nova })
      }
      if (!trechos.length && !r.notas.trim())
        return muda({ estado: 'falhou', erro: 'Nada foi dito nem anotado nesta reunião.' })
      try {
        const texto = await pedeAoPrincipal(
          ws,
          sistemaDoResumo(r.modelo),
          pedidoDeResumo(r, trechos, nome, db.dicionarioDaVoz(wsId)),
        )
        if (texto === null)
          return muda({ estado: 'pronta', erro: null, resumo: resumoSemIa(r, trechos, nome) })
        const { resumo, titulo } = separaTitulo(texto)
        if (!resumo) throw new Error('resumo vazio')
        // o título que a IA sugere só entra no lugar do automático, nunca do que a pessoa escreveu
        const automatico = /^Reunião de \d{2}\/\d{2}/.test(r.titulo)
        // cada formato guarda a sua versão; os próximos passos viram ações (e tarefas, se a pessoa quiser)
        db.guardaResumo(id, r.modelo, resumo)
        db.trocaAcoesDaReuniao(r, extraiAcoes(resumo))
        muda({ estado: 'pronta', erro: null, resumo, ...(titulo && automatico ? { titulo } : {}) })
      } catch (e) {
        log.warn('resumo da reunião falhou', { erro: String(e) })
        muda({ estado: 'falhou', erro: 'A IA não conseguiu escrever o resumo. Tente de novo.' })
      }
    } finally {
      resumindoReuniao.delete(id)
    }
  }

  /** Os eventos da agenda da pessoa, ou nenhum: agenda desligada ou fora do ar não trava a reunião. */
  const eventosDaPessoa = async (wsId: Id, pessoaId: Id): Promise<EventoAgenda[]> => {
    const l = await ligacaoDe(wsId, pessoaId)
    if (!l || !agenda.disponivel) return []
    return agenda.eventos(l).catch(() => [])
  }

  w.get('/agenda', async (c) => {
    const ws = c.get('workspace')
    const pessoa = c.get('pessoa')
    const l = await ligacaoDe(ws.id, pessoa.id)
    const base: SituacaoAgenda = {
      disponivel: agenda.disponivel,
      conectada: Boolean(l),
      email: l?.email || null,
      eventos: [],
      erro: null,
    }
    if (!l || !agenda.disponivel) return c.json(base)
    try {
      const gravadas = new Map(
        db
          .reunioesDa(ws.id, pessoa.id, 100)
          .filter((r) => r.evento)
          .map((r) => [r.evento?.id, r.id]),
      )
      const eventos = (await agenda.eventos(l)).map((e) => ({ ...e, reuniaoId: gravadas.get(e.id) ?? null }))
      return c.json({ ...base, eventos })
    } catch (e) {
      return c.json({
        ...base,
        erro: e instanceof AgendaDesligada ? e.message : 'A agenda não respondeu agora.',
      })
    }
  })

  w.post('/agenda/google/ligar', async (c) => {
    if (!agenda.disponivel)
      throw new ErroPedido(409, 'Este servidor ainda não tem o app do Google configurado.')
    const { url, state } = await agenda.comeca(c.get('workspace').id, c.get('pessoa').id)
    setCookie(c, cookieAgenda(state), state, {
      httpOnly: true,
      sameSite: 'Lax',
      secure: seguro,
      path: '/api/agenda',
      maxAge: 600,
    })
    return c.json({ url })
  })

  w.delete('/agenda/google', async (c) => {
    const ws = c.get('workspace')
    const pessoa = c.get('pessoa')
    const l = await ligacaoDe(ws.id, pessoa.id)
    if (l) await agenda.desliga(l)
    db.apagaSegredo(ws.id, segredoAgenda(pessoa.id))
    return c.body(null, 204)
  })

  // na hora da reunião, avisa quem tem a agenda ligada: o app oferece gravar com um toque
  const jaAvisadas = new Map<string, number>()
  const avisaReunioesComecando = async (agora = Date.now()) => {
    if (!agenda.disponivel) return
    for (const [k, ate] of jaAvisadas) if (ate < agora) jaAvisadas.delete(k)
    for (const ws of db.todosWorkspaces()) {
      const pessoas = db
        .nomesDeSegredos(ws.id)
        .filter((n) => n.startsWith('agenda-google:'))
        .map((n) => n.slice('agenda-google:'.length))
      for (const pessoaId of pessoas) {
        const proximas = (await eventosDaPessoa(ws.id, pessoaId)).filter(
          (e) => ehReuniao(e) && e.inicio - AVISO_REUNIAO_ANTES_MS <= agora && agora < e.inicio + 5 * 60_000,
        )
        if (!proximas.length) continue
        const gravadas = new Set(db.reunioesDa(ws.id, pessoaId, 50).map((r) => r.evento?.id))
        for (const evento of proximas) {
          const chave = `${ws.id}:${pessoaId}:${evento.id}:${evento.inicio}`
          if (jaAvisadas.has(chave) || gravadas.has(evento.id)) continue
          jaAvisadas.set(chave, evento.fim + 3_600_000)
          avisa(ws.id, { tipo: 'reuniao-comecando', pessoaId, evento })
        }
      }
    }
  }
  setInterval(
    () =>
      void avisaReunioesComecando().catch((e) => log.warn('aviso de reunião falhou', { erro: String(e) })),
    30_000,
  ).unref()

  w.get('/reunioes', (c) => c.json(db.reunioesDa(c.get('workspace').id, c.get('pessoa').id)))

  /**
   * O resumo de 20 segundos antes de uma reunião da agenda: das reuniões anteriores da pessoa
   * da mesma série, com o mesmo título ou com alguém em comum (últimos 90 dias, até 5). Sem
   * nenhuma, null.
   */
  w.get('/agenda/:id/antes', async (c) => {
    const ws = c.get('workspace')
    const pessoa = c.get('pessoa')
    const id = c.req.param('id')
    const chave = `${ws.id}:${pessoa.id}:${id}`
    const guardado = resumosAntes.get(chave)
    if (guardado && guardado.ate > Date.now()) return c.json(guardado.resumo)
    const ev = (await eventosDaPessoa(ws.id, pessoa.id)).find((e) => e.id === id)
    if (!ev) throw new ErroPedido(404, 'Evento não encontrado na sua agenda.')
    const eu = pessoa.email.toLowerCase()
    const deles = new Set(ev.participantes.map((p) => p.email.toLowerCase()).filter((e) => e !== eu))
    const desde = Date.now() - 90 * 86_400_000
    const anteriores = db
      .reunioesDa(ws.id, pessoa.id, 300)
      .filter((r) => r.inicio >= desde && r.estado === 'pronta' && (r.resumo || r.notas.trim()))
      .filter(
        (r) =>
          (ev.serie && r.serie === ev.serie) ||
          r.titulo.trim().toLowerCase() === ev.titulo.trim().toLowerCase() ||
          (r.evento?.participantes ?? []).some((p) => deles.has(p.email.toLowerCase())),
      )
      .slice(0, 5)
    let resumo: ResumoAntes | null = null
    if (anteriores.length) {
      const texto = await pedeAoPrincipal(
        ws,
        SISTEMA_ANTES_DA_REUNIAO,
        pedidoAntesDaReuniao(ev.titulo, anteriores),
      ).catch((e) => {
        log.warn('resumo de antes da reunião falhou', { erro: String(e) })
        return null
      })
      const lido = texto ? leResumoAntes(texto) : null
      if (lido)
        resumo = { ...lido, de: anteriores.map((r) => ({ id: r.id, titulo: r.titulo, inicio: r.inicio })) }
    }
    resumosAntes.set(chave, { ate: Date.now() + 3_600_000, resumo })
    return c.json(resumo)
  })

  // ---- o dicionário de nomes da voz: o motor ouve e as notas escrevem estes nomes certo

  w.get('/voz/dicionario', (c) => c.json(db.dicionarioDaVoz(c.get('workspace').id)))
  w.post('/voz/dicionario', async (c) => {
    const b = await corpo(c, z.object({ termo: z.string().trim().min(1).max(80) }))
    db.poeNoDicionario(c.get('workspace').id, b.termo)
    return c.json(db.dicionarioDaVoz(c.get('workspace').id))
  })
  w.delete('/voz/dicionario/:termo', (c) => {
    exige(c, 'workspace.ajustes')
    db.tiraDoDicionario(c.get('workspace').id, decodeURIComponent(c.req.param('termo')))
    return c.json(db.dicionarioDaVoz(c.get('workspace').id))
  })

  w.post('/reunioes', async (c) => {
    const b = await corpo(
      c,
      z.object({ titulo: z.string().trim().min(1).max(200), eventoId: z.string().max(1024).optional() }),
    )
    const ws = c.get('workspace')
    const pessoa = c.get('pessoa')
    // gravando um evento da agenda: a reunião leva o nome, o link e os participantes dele
    const ev = b.eventoId
      ? (await eventosDaPessoa(ws.id, pessoa.id)).find((e) => e.id === b.eventoId)
      : undefined
    const serie = ev?.serie ?? null
    // o formato que a pessoa usou da última vez nesta série (a daily de toda manhã) vale de novo
    const modelo = serie ? db.modeloDaSerie(ws.id, pessoa.id, serie) : null
    // o resumo de antes da reunião, se a pessoa abriu: vira o começo das notas
    const antes = ev ? resumosAntes.get(`${ws.id}:${pessoa.id}:${ev.id}`)?.resumo : null
    const r = db.criaReuniao({
      workspaceId: ws.id,
      pessoaId: pessoa.id,
      titulo: ev?.titulo ?? b.titulo,
      inicio: Date.now(),
      evento: ev
        ? { id: ev.id, provedor: 'google', link: ev.link, participantes: ev.participantes, serie }
        : null,
      serie,
      ...(modelo && MODELOS_REUNIAO.some((m) => m.id === modelo) ? { modelo: modelo as ModeloReuniao } : {}),
      ...(antes ? { notas: notasDoResumoAntes(antes) } : {}),
    })
    avisa(ws.id, { tipo: 'reuniao', reuniao: r })
    return c.json(r, 201)
  })

  // ---- os próximos passos das reuniões, como dado (antes de /reunioes/:id)

  w.get('/reunioes/acoes', (c) => c.json(db.acoesAbertas(c.get('workspace').id, c.get('pessoa').id)))

  const minhaAcao = (c: Context<{ Variables: Vars }>) => {
    const a = db.acao(c.req.param('id') ?? '')
    if (!a || a.workspaceId !== c.get('workspace').id || a.pessoaId !== c.get('pessoa').id)
      throw new ErroPedido(404, 'Ação não encontrada.')
    return a
  }

  // marcar feita: também no texto das notas, para as duas coisas dizerem o mesmo
  w.patch('/reunioes/acoes/:id', async (c) => {
    const a = minhaAcao(c)
    const b = await corpo(c, z.object({ feita: z.boolean() }))
    db.mudaAcao(a.id, { feita: b.feita })
    const r = db.reuniao(a.reuniaoId)
    if (r?.resumo) {
      const nova = db.mudaReuniao(r.id, { resumo: marcaAcaoNoResumo(r.resumo, a.texto, b.feita) })
      if (nova) avisa(r.workspaceId, { tipo: 'reuniao', reuniao: nova })
    }
    return c.json({ ...a, feita: b.feita })
  })

  // a ação vira uma tarefa do quadro: aí os agentes veem e podem pegar
  w.post('/reunioes/acoes/:id/tarefa', (c) => {
    const a = minhaAcao(c)
    const ws = c.get('workspace')
    if (a.tarefaId && db.tarefa(a.tarefaId)) return c.json(db.tarefa(a.tarefaId))
    const r = db.reuniao(a.reuniaoId)
    const t = db.criaTarefa({
      workspaceId: ws.id,
      titulo: a.texto.slice(0, 200),
      descricao: [
        `Da reunião "${r?.titulo ?? ''}".`,
        a.dono ? `Responsável: ${a.dono}.` : '',
        a.prazo ? `Prazo: ${a.prazo}.` : '',
      ]
        .filter(Boolean)
        .join(' '),
      criadaPor: c.get('pessoa').id,
    })
    db.mudaAcao(a.id, { tarefaId: t.id })
    avisa(ws.id, { tipo: 'tarefa', tarefa: t })
    return c.json(t, 201)
  })

  w.get('/reunioes/:id', (c) => {
    const r = minhaReuniao(c)
    return c.json({
      reuniao: r,
      trechos: db.trechosDa(r.id),
      acoes: db.acoesDaReuniao(r.id),
      resumos: db.resumosDa(r.id),
    })
  })

  // pedir uma mudança nas notas (encurtar, alongar, outro jeito): volta a proposta, sem salvar;
  // a pessoa vê a diferença e aplica
  w.post('/reunioes/:id/proposta', async (c) => {
    const r = minhaReuniao(c)
    if (!r.resumo) throw new ErroPedido(409, 'Esta reunião ainda não tem notas da IA.')
    const b = await corpo(c, z.object({ pedido: z.string().trim().min(1).max(500) }))
    const material = [
      '## Notas atuais',
      r.resumo,
      '',
      '## Transcrição',
      transcricaoDaReuniao(r).slice(0, 60_000),
      '',
      '## O pedido',
      b.pedido,
    ].join('\n')
    try {
      const texto = await pedeAoPrincipal(c.get('workspace'), SISTEMA_MUDA_NOTAS, material)
      if (!texto?.trim())
        throw new ErroPedido(409, 'Para mudar as notas, ligue um provedor de IA em Ajustes › IA e uso.')
      return c.json({ texto: texto.trim() })
    } catch (e) {
      if (e instanceof ErroPedido) throw e
      log.warn('proposta de notas falhou', { erro: String(e) })
      throw new ErroPedido(502, 'A IA não respondeu agora. Tente de novo.')
    }
  })

  // um nome que a transcrição errou: troca na transcrição e nas notas, e entra no dicionário
  w.post('/reunioes/:id/corrige', async (c) => {
    const r = minhaReuniao(c)
    const b = await corpo(
      c,
      z.object({ de: z.string().trim().min(1).max(80), para: z.string().trim().min(1).max(80) }),
    )
    let trocas = 0
    for (const t of db.trechosDa(r.id)) {
      const novo = corrigeNome(t.texto, b.de, b.para)
      if (novo !== t.texto) {
        db.mudaTextoDoTrecho(t.id, novo)
        trocas++
      }
    }
    const nova = db.mudaReuniao(r.id, {
      notas: corrigeNome(r.notas, b.de, b.para),
      ...(r.resumo ? { resumo: corrigeNome(r.resumo, b.de, b.para) } : {}),
    }) as Reuniao
    db.poeNoDicionario(r.workspaceId, b.para)
    avisa(r.workspaceId, { tipo: 'reuniao', reuniao: nova })
    return c.json({ reuniao: nova, trechos: db.trechosDa(r.id), trocas })
  })

  w.patch('/reunioes/:id', async (c) => {
    const r = minhaReuniao(c)
    const b = await corpo(
      c,
      z.object({
        titulo: z.string().trim().min(1).max(200).optional(),
        notas: z.string().max(100_000).optional(),
        resumo: z.string().max(100_000).optional(),
      }),
    )
    const nova = db.mudaReuniao(r.id, b) as Reuniao
    // notas da IA editadas (à mão ou pela proposta aplicada): os próximos passos acompanham
    if (b.resumo !== undefined) db.trocaAcoesDaReuniao(r, extraiAcoes(b.resumo))
    avisa(r.workspaceId, { tipo: 'reuniao', reuniao: nova })
    return c.json(nova)
  })

  w.delete('/reunioes/:id', (c) => {
    const r = minhaReuniao(c)
    db.apagaReuniao(r.id)
    apagaAudios(cfg.DATA_DIR, r.id)
    avisa(r.workspaceId, { tipo: 'reuniao', reuniao: r, removida: true })
    return c.body(null, 204)
  })

  /**
   * Um trecho que virou texto: entra na transcrição. Sem fone, o microfone repete o que saiu do
   * alto-falante: fica só o lado do sistema.
   */
  const registraTexto = (r: Reuniao, a: AudioDeReuniao, bruto: string) => {
    // o que o motor inventa no silêncio (legendas, "obrigado por assistir") sai antes de tudo
    let texto = limpaTranscricao(bruto)
    if (!texto) {
      db.mudaAudioDeReuniao(a.id, { estado: 'vazio' })
      return null
    }
    const daHora = { inicioMs: a.inicioMs, fimMs: a.fimMs }
    const outros = db.trechosDa(r.id).filter((t) => t.quem !== a.quem && cruzam(daHora, t))
    if (a.quem === 'eu' && outros.length) {
      // sai só o eco, palavra por palavra: a fala da pessoa no meio dele fica
      const semEco = tiraEco(texto, outros.map((t) => t.texto).join(' '))
      if (!semEco) {
        db.mudaAudioDeReuniao(a.id, { estado: 'feito' })
        return null
      }
      texto = semEco
    }
    const trecho = db.criaTrecho({
      reuniaoId: r.id,
      quem: a.quem,
      inicioMs: a.inicioMs,
      fimMs: a.fimMs,
      texto,
    })
    if (a.quem === 'outros') {
      // o som da chamada chegou depois do microfone: tira dele o eco desta fala
      const sistema = [trecho, ...outros.filter((t) => t.quem === 'outros')]
      for (const t of outros) {
        if (t.quem !== 'eu') continue
        const semEco = tiraEco(
          t.texto,
          sistema
            .filter((x) => cruzam(x, t))
            .map((x) => x.texto)
            .join(' '),
        )
        if (semEco === t.texto) continue
        db.apagaTrecho(t.id)
        avisa(r.workspaceId, {
          tipo: 'reuniao-trecho',
          reuniaoId: r.id,
          pessoaId: r.pessoaId,
          trecho: t,
          removido: true,
        })
        if (semEco) {
          const limpo = db.criaTrecho({ ...t, texto: semEco })
          avisa(r.workspaceId, {
            tipo: 'reuniao-trecho',
            reuniaoId: r.id,
            pessoaId: r.pessoaId,
            trecho: limpo,
          })
        }
      }
    }
    db.mudaAudioDeReuniao(a.id, { estado: 'feito' })
    avisa(r.workspaceId, { tipo: 'reuniao-trecho', reuniaoId: r.id, pessoaId: r.pessoaId, trecho })
    return trecho
  }

  /** O motor de voz do workspace pronto para transcrever, ou o motivo de não estar. */
  const motorPronto = (ws: Workspace): string | null => {
    const m = motorDoWs(ws)
    if (!m) return 'Ninguém transcreve a voz neste espaço. Escolha um motor em Ajustes › IA e uso › Voz.'
    if (m.tipo === 'local' && !vozLocal.pronto(m.modelo))
      return 'O modelo de voz ainda está sendo baixado. Tente daqui a pouco.'
    return null
  }

  /**
   * Transcreve um áudio guardado. Falhou: conta a tentativa e deixa pendente (ou desiste depois de
   * TENTATIVAS_DO_TRECHO). Devolve o trecho criado, null (sem fala, eco) ou 'pendente'.
   */
  const emTranscricao = new Set<string>()
  const transcreveAudio = async (r: Reuniao, a: AudioDeReuniao) => {
    const ws = db.workspace(r.workspaceId)
    if (!ws || emTranscricao.has(a.id)) return 'pendente' as const
    const bytes = leAudio(cfg.DATA_DIR, r.id, a.id)
    if (!bytes) {
      db.mudaAudioDeReuniao(a.id, { estado: 'falhou', erro: 'o arquivo sumiu' })
      return null
    }
    emTranscricao.add(a.id)
    try {
      // o fim do que esse lado disse antes: contexto e língua para o motor de voz
      const contexto = contextoDoLado(db.trechosDa(r.id), a.quem, a.inicioMs)
      const texto = ((await transcreveNoWs(ws, bytes, a.tipo, contexto)) ?? '').trim()
      return registraTexto(r, a, texto)
    } catch (e) {
      const tentativas = a.tentativas + 1
      log.warn('trecho de reunião falhou', { erro: String(e), tentativas })
      db.mudaAudioDeReuniao(a.id, {
        tentativas,
        erro: String(e).slice(0, 300),
        ...(tentativas >= TENTATIVAS_DO_TRECHO ? { estado: 'falhou' as const } : {}),
      })
      return 'pendente' as const
    } finally {
      emTranscricao.delete(a.id)
    }
  }

  /** Os trechos que o motor de voz não transcreveu na hora: tenta de novo a cada minuto. */
  const tentaPendentes = async (soDa?: Id) => {
    const pendentes = soDa
      ? db.audiosDaReuniao(soDa).filter((a) => a.estado === 'pendente')
      : db.audiosPendentes()
    for (const a of pendentes) {
      const r = db.reuniao(a.reuniaoId)
      const ws = r && db.workspace(r.workspaceId)
      if (!r || !ws || motorPronto(ws)) continue
      await transcreveAudio(r, a)
    }
  }
  setInterval(
    () => void tentaPendentes().catch((e) => log.warn('trechos pendentes falharam', { erro: String(e) })),
    60_000,
  ).unref()

  // o servidor caiu no meio de um resumo: termina agora
  for (const r of db.reunioesEm('resumindo')) void resumeReuniao(r.workspaceId, r.id)

  // o áudio das reuniões fica DIAS_DO_AUDIO_DA_REUNIAO dias depois que ela termina
  const esqueceAudiosAntigos = () => {
    for (const id of db.reunioesComAudioAntigo(Date.now() - DIAS_DO_AUDIO_DA_REUNIAO * 86_400_000)) {
      apagaAudios(cfg.DATA_DIR, id)
      db.esqueceAudiosDaReuniao(id)
    }
  }
  setInterval(() => {
    try {
      esqueceAudiosAntigos()
    } catch (e) {
      log.warn('limpeza do áudio das reuniões falhou', { erro: String(e) })
    }
  }, 6 * 3_600_000).unref()

  // um trecho do que foi dito: WAV do microfone (eu) ou do som da chamada (outros). O áudio é
  // guardado antes; se o motor de voz falhar agora, o trecho fica pendente e vira texto depois.
  w.post('/reunioes/:id/trechos', async (c) => {
    const r = minhaReuniao(c)
    const ws = c.get('workspace')
    if (r.estado !== 'gravando') throw new ErroPedido(409, 'Esta reunião já terminou.')
    const q = z
      .object({
        quem: z.enum(['eu', 'outros']),
        inicio: z.coerce.number().int().min(0),
        fim: z.coerce.number().int().min(0),
      })
      .safeParse(c.req.query())
    if (!q.success || q.data.fim < q.data.inicio) throw new ErroPedido(400, 'Diga quem falou e quando.')
    const tipo = (c.req.header('content-type') ?? '').split(';')[0]?.trim().toLowerCase() ?? ''
    if (!tipo.startsWith('audio/')) throw new ErroPedido(415, 'Envie o áudio como audio/wav.')
    const semMotor = motorPronto(ws)
    if (semMotor) throw new ErroPedido(409, semMotor)
    const audio = new Uint8Array(await c.req.arrayBuffer())
    if (!audio.length) throw new ErroPedido(400, 'O áudio veio vazio.')
    const a = db.criaAudioDeReuniao({
      reuniaoId: r.id,
      quem: q.data.quem,
      inicioMs: q.data.inicio,
      fimMs: q.data.fim,
      tipo,
    })
    guardaAudio(cfg.DATA_DIR, r.id, a.id, audio)
    const trecho = await transcreveAudio(r, a)
    if (trecho === 'pendente') return c.json({ trecho: null, pendente: true }, 202)
    return c.json({ trecho }, trecho ? 201 : 200)
  })

  /**
   * Refaz a transcrição com o áudio guardado: cada lado em ordem, com o contexto do que veio antes,
   * a limpeza e o eco palavra por palavra. Só troca a antiga se a nova não perder demais. Roda em
   * segundo plano; o resultado chega pelo aviso `reuniao-transcricao`.
   */
  const retranscrevendo = new Set<string>()
  const retranscreve = async (r: Reuniao) => {
    const ws = db.workspace(r.workspaceId)
    if (!ws) return
    const fim = (trechos: TrechoReuniao[] | null, motivo?: string) =>
      avisa(r.workspaceId, {
        tipo: 'reuniao-transcricao',
        reuniaoId: r.id,
        pessoaId: r.pessoaId,
        trechos,
        ...(motivo ? { motivo } : {}),
      })
    try {
      const audios = db.audiosDaReuniao(r.id).filter((a) => a.estado !== 'pendente')
      const novos: Omit<TrechoReuniao, 'id'>[] = []
      for (const a of audios) {
        const bytes = leAudio(cfg.DATA_DIR, r.id, a.id)
        if (!bytes) continue
        const contexto = contextoDoLado(novos, a.quem, a.inicioMs)
        const texto = limpaTranscricao(((await transcreveNoWs(ws, bytes, a.tipo, contexto)) ?? '').trim())
        if (texto) novos.push({ reuniaoId: r.id, quem: a.quem, inicioMs: a.inicioMs, fimMs: a.fimMs, texto })
      }
      // o eco sai do microfone contra o som da chamada da mesma hora
      const limpos = novos.flatMap((t) => {
        if (t.quem !== 'eu') return [t]
        const sistema = novos.filter((x) => x.quem === 'outros' && cruzam(x, t))
        if (!sistema.length) return [t]
        const semEco = tiraEco(t.texto, sistema.map((x) => x.texto).join(' '))
        return semEco ? [{ ...t, texto: semEco }] : []
      })
      const antigos = db.trechosDa(r.id)
      if (!valeTrocar(antigos, limpos))
        return fim(null, 'A transcrição nova saiu bem menor que a antiga: ficou a antiga.')
      for (const t of antigos) db.apagaTrecho(t.id)
      const criados = limpos.map((t) => db.criaTrecho(t))
      fim(criados)
    } catch (e) {
      log.warn('refazer a transcrição falhou', { erro: String(e) })
      fim(null, 'O motor de voz não respondeu. A transcrição antiga ficou.')
    } finally {
      retranscrevendo.delete(r.id)
    }
  }
  w.post('/reunioes/:id/retranscreve', (c) => {
    const r = minhaReuniao(c)
    if (r.estado === 'gravando')
      throw new ErroPedido(409, 'Termine a reunião antes de refazer a transcrição.')
    const semMotor = motorPronto(c.get('workspace'))
    if (semMotor) throw new ErroPedido(409, semMotor)
    if (!db.audiosDaReuniao(r.id).length)
      throw new ErroPedido(409, 'O áudio desta reunião não está mais guardado.')
    if (!retranscrevendo.has(r.id)) {
      retranscrevendo.add(r.id)
      void retranscreve(r)
    }
    return c.json({ ok: true }, 202)
  })

  // acabou: para de aceitar trechos e começa o resumo
  w.post('/reunioes/:id/termina', (c) => {
    const r = minhaReuniao(c)
    if (r.estado !== 'gravando') return c.json(r)
    const nova = db.mudaReuniao(r.id, { estado: 'resumindo', fim: Date.now(), erro: null }) as Reuniao
    avisa(r.workspaceId, { tipo: 'reuniao', reuniao: nova })
    void resumeReuniao(r.workspaceId, r.id)
    return c.json(nova)
  })

  // perguntas sobre as reuniões: uma só (com a transcrição) ou as recentes (pelos resumos)
  const esquemaPergunta = z.object({
    pergunta: z.string().trim().min(1).max(2000),
    historico: z
      .array(z.object({ pergunta: z.string().max(2000), resposta: z.string().max(20_000) }))
      .max(10)
      .default([]),
  })
  const responde = async (c: Context<{ Variables: Vars }>, material: string) => {
    const b = await corpo(c, esquemaPergunta)
    try {
      const resposta = await pedeAoPrincipal(
        c.get('workspace'),
        SISTEMA_PERGUNTA_REUNIAO,
        pedidoDePergunta(material, b.historico, b.pergunta),
      )
      return c.json({
        pergunta: b.pergunta,
        resposta:
          resposta ?? 'Para perguntar sobre as reuniões, ligue um provedor de IA em Ajustes › IA e uso.',
      })
    } catch (e) {
      log.warn('pergunta sobre reunião falhou', { erro: String(e) })
      throw new ErroPedido(502, 'A IA não respondeu agora. Tente de novo.')
    }
  }
  w.post('/reunioes/:id/pergunta', (c) => {
    const r = minhaReuniao(c)
    return responde(c, materialDaReuniao(r, db.trechosDa(r.id), c.get('pessoa').nome))
  })
  w.post('/reunioes/pergunta', (c) =>
    responde(
      c,
      materialDeVarias(
        db.reunioesDa(c.get('workspace').id, c.get('pessoa').id, 30).filter((r) => r.estado !== 'gravando'),
      ),
    ),
  )

  // refaz o resumo (falhou, a pessoa mudou as notas ou escolheu outro modelo)
  w.post('/reunioes/:id/resume', async (c) => {
    const r = minhaReuniao(c)
    if (r.estado === 'gravando') throw new ErroPedido(409, 'Termine a reunião antes do resumo.')
    if (resumindoReuniao.has(r.id)) return c.json(r)
    const b = await corpo(
      c,
      z.object({
        modelo: z.enum(MODELOS_REUNIAO.map((m) => m.id) as [ModeloReuniao, ...ModeloReuniao[]]).optional(),
      }),
    ).catch(() => ({ modelo: undefined }))
    // o formato escolhido vale para as próximas da mesma série
    if (b.modelo && r.serie) db.guardaModeloDaSerie(r.workspaceId, r.pessoaId, r.serie, b.modelo)
    const nova = db.mudaReuniao(r.id, {
      estado: 'resumindo',
      erro: null,
      ...(b.modelo ? { modelo: b.modelo } : {}),
    }) as Reuniao
    avisa(r.workspaceId, { tipo: 'reuniao', reuniao: nova })
    void resumeReuniao(r.workspaceId, r.id)
    return c.json(nova)
  })

  /**
   * Uma mensagem de pessoa na conversa: confere permissões, grava, avisa e acorda quem responde.
   * A rota usa com o pedido; as mensagens agendadas, com a pessoa e o cargo lidos do banco.
   */
  const enviaMensagem = async (
    c: ComQuem,
    conv: Conversa,
    b: {
      texto: string
      threadId: string | null
      onde?: 'conversa' | 'notch' | undefined
      anexos: string[]
      voz?: { anexo: string; duracaoMs: number; transcricao?: string | undefined } | undefined
      /** logo depois de gravar, antes do resto: quem chama guarda o id mesmo que o resto falhe */
      aoGravar?: ((mensagemId: Id) => void) | undefined
    },
  ) => {
    const ws = c.get('workspace')
    const p = c.get('pessoa')
    const anexos = [...new Set(b.anexos)].map((id) => {
      const a = db.anexo(id)
      if (!a || a.conversaId !== conv.id || a.pessoaId !== p.id || a.mensagemId)
        throw new ErroPedido(400, 'Anexo inválido ou já enviado.')
      return a
    })
    if (!b.texto && !anexos.length) throw new ErroPedido(400, 'Escreva algo ou anexe um arquivo.')
    if (b.threadId && db.mensagem(b.threadId)?.conversaId !== conv.id)
      throw new ErroPedido(400, 'Thread de outra conversa.')
    if (conv.arquivada) throw new ErroPedido(409, 'Este canal está arquivado. Desarquive para escrever.')
    exigeNoCanal(c, conv, 'enviar')
    let texto = b.texto
    let voz: { anexo: Id; duracaoMs: number; transcrita: boolean } | null = null
    if (b.voz) {
      const audio = anexos.find((a) => a.id === b.voz?.anexo)
      if (!audio || !audio.mime.startsWith('audio/'))
        throw new ErroPedido(400, 'O áudio da mensagem de voz não veio.')
      // a tela já transcreveu pelo ditado (o modelo local só lê WAV); senão, o servidor tenta
      let dito: string | null = b.voz.transcricao?.trim() || null
      if (!dito) {
        const dados = await readFile(caminhoDoAnexo(cfg.DATA_DIR, ws.id, audio.id)).catch(() => null)
        if (dados)
          dito = await transcreveNoWs(ws, new Uint8Array(dados), audio.mime).catch((e) => {
            log.warn('transcrição falhou', { erro: String(e) })
            return null
          })
      }
      if (dito) texto = texto ? `${texto}\n\n${dito}` : dito
      voz = { anexo: audio.id, duracaoMs: b.voz.duracaoMs, transcrita: Boolean(dito) }
    }
    // quem vai responder: confere antes de gravar a mensagem
    const chamados = [...texto.matchAll(/@([\p{L}\d_-]+)/gu)]
      .map(([, n]) => (n ? db.agentePorNome(ws.id, n) : null))
      .filter((a): a is Agente => !!a && !a.arquivado)
    if (chamados.length) exigeNoCanal(c, conv, 'chamar')
    if (conv.tipo === 'direta' && conv.agenteId) {
      const a = db.agente(conv.agenteId)
      if (a) exigeFalar(c, a)
    }
    for (const a of chamados) exigeFalar(c, a)
    const m = db.criaMensagem({
      conversaId: conv.id,
      threadId: b.threadId,
      autorTipo: 'pessoa',
      autorId: p.id,
      texto,
      ...(anexos.length
        ? {
            partes: anexos.map((a) => ({
              tipo: 'anexo' as const,
              id: a.id,
              nome: a.nome,
              mime: a.mime,
              tamanho: a.tamanho,
              ...(voz?.anexo === a.id
                ? { voz: { duracaoMs: voz.duracaoMs, transcrita: voz.transcrita } }
                : {}),
            })),
          }
        : {}),
    })
    if (anexos.length)
      db.usaAnexos(
        anexos.map((a) => a.id),
        m.id,
      )
    b.aoGravar?.(m.id)
    db.marcaLida(conv.id, p.id)
    avisa(ws.id, { tipo: 'mensagem', conversaId: conv.id, mensagem: m })
    // só o fato e os ids: o texto fica na mensagem, nunca no rastro
    if (b.onde === 'notch')
      db.registra({
        workspaceId: ws.id,
        tipo: 'conversa.mensagem_do_notch',
        atorTipo: 'pessoa',
        atorId: p.id,
        resumo: 'Escreveu pelo notch',
        dados: { conversaId: conv.id, mensagemId: m.id, onde: 'notch' },
      })

    // /habilidade no começo: o pedido leva os passos salvos; os anexos vão numa linha no fim
    let pedido = [texto, linhaDeAnexos(m.partes)].filter(Boolean).join('\n\n')
    const barra = texto.match(/^\/([a-z0-9-]+)\b\s*([\s\S]*)$/)
    if (barra) {
      const h = db.habilidadePorNome(ws.id, barra[1] ?? '')
      if (h) {
        db.usaHabilidade(h.id)
        pedido = `Siga a habilidade /${h.nome} (${h.titulo}):\n${h.instrucao}${barra[2] ? `\n\nDetalhes: ${barra[2]}` : ''}`
      }
    }

    // quem responde: na conversa direta, o agente; no canal, quem foi chamado com @,
    // ajustado pelo modo de cada agente ('sempre' responde a tudo, 'nunca' não responde)
    const alvos = new Map<Id, Agente>()
    if (conv.tipo === 'direta' && conv.agenteId) {
      const a = db.agente(conv.agenteId)
      if (a && !a.arquivado) alvos.set(a.id, a)
    }
    for (const [, n] of texto.matchAll(/@([\p{L}\d_-]+)/gu)) {
      const a = n ? db.agentePorNome(ws.id, n) : null
      if (a) {
        alvos.set(a.id, a)
        db.adicionaParticipante(conv.id, { tipo: 'agente', id: a.id })
      }
    }
    if (conv.tipo === 'canal') {
      const modos = conv.respostas ?? {}
      const doCanal = db
        .participantes(conv.id)
        .filter((x) => x.tipo === 'agente')
        .map((x) => db.agente(x.id))
        .filter((a): a is Agente => !!a && !a.arquivado && a.workspaceId === ws.id && modos[a.id] !== 'nunca')
      // pelo nome também vale: "Max, refina isso" ou "oi rui" chamam quem está no canal
      for (const id of marcadosNoTexto(texto, doCanal)) {
        const a = doCanal.find((x) => x.id === id)
        if (a) alvos.set(a.id, a)
      }
      // a mensagem chamou alguém (@Nome ou pelo nome): só os chamados respondem. "Sempre" vale para
      // a mensagem sem chamado; antes, uma mensagem para dois acordava os 13 do canal (17/12/2026)
      const chamouAlguem = alvos.size > 0
      for (const [id, modo] of Object.entries(modos)) {
        if (modo === 'nunca') alvos.delete(id)
        else if (modo === 'sempre' && !chamouAlguem && !alvos.has(id)) {
          const a = db.agente(id)
          if (a && !a.arquivado && a.workspaceId === ws.id) alvos.set(a.id, a)
        }
      }
      // sem ninguém chamado: responde quem já está na conversa (a thread, ou o canal nas últimas horas)
      if (!alvos.size) {
        const quem = quemRespondeSemMarca({
          agora: Date.now(),
          agentesDoCanal: doCanal.map((a) => a.id),
          thread: b.threadId
            ? db.mensagens(conv.id, { threadId: b.threadId }).filter((x) => x.id !== m.id)
            : [],
          canal: db.mensagens(conv.id, { limite: 40 }).filter((x) => x.id !== m.id),
        })
        const a = quem ? doCanal.find((x) => x.id === quem) : null
        if (a) alvos.set(a.id, a)
      }
    }
    // cada agente recebe na caixa de entrada: mensagens seguidas viram uma execução só
    for (const a of alvos.values()) {
      motor.recebe({
        workspaceId: ws.id,
        agenteId: a.id,
        tipo: 'mensagem',
        chave: `mensagem:${m.id}:${a.id}`,
        conversaId: conv.id,
        threadId: b.threadId,
        pessoaId: p.id,
        texto: pedido,
        titulo: (texto || 'Mensagem de voz').slice(0, 80),
      })
    }
    return m
  }

  w.post('/conversas/:id/mensagens', async (c) => {
    const conv = conversaVisivel(c, c.req.param('id'))
    const b = await corpo(
      c,
      z.object({
        texto: z.string().trim().max(20_000).default(''),
        threadId: z.string().nullable().default(null),
        // de onde a pessoa escreveu (ADR 0049): hoje só o notch, que vai ao rastro
        onde: z.enum(['conversa', 'notch']).optional(),
        // arquivos já enviados por esta pessoa nesta conversa (ADR 0068)
        anexos: z.array(z.string().min(1).max(40)).max(10).default([]),
        // mensagem de voz (ADR 0077): o áudio é um dos anexos; o texto vem da transcrição
        voz: z
          .object({
            anexo: z.string().min(1).max(40),
            duracaoMs: z.number().int().min(0).max(900_000),
            // o que o ditado da tela já ouviu
            transcricao: z.string().trim().max(20_000).optional(),
          })
          .optional(),
      }),
    )
    return c.json(await enviaMensagem(c, conv, b), 201)
  })

  // ---- mensagens agendadas: a pessoa escreve agora e o servidor envia no horário, como ela

  const MAX_AGENDADAS = 100
  const comConversa = (a: MensagemAgendada) => {
    const conv = db.conversa(a.conversaId)
    const agente = conv?.agenteId ? db.agente(conv.agenteId) : null
    return {
      ...a,
      onde: !conv
        ? 'conversa apagada'
        : conv.tipo === 'canal'
          ? `#${conv.nome}`
          : agente
            ? agente.nome
            : conv.nome,
    }
  }

  w.post('/conversas/:id/agendadas', async (c) => {
    const ws = c.get('workspace')
    const p = c.get('pessoa')
    const conv = conversaVisivel(c, c.req.param('id'))
    const b = await corpo(
      c,
      z.object({
        texto: z.string().trim().min(1).max(20_000),
        threadId: z.string().nullable().default(null),
        quando: z.number().int(),
      }),
    )
    const agora = Date.now()
    if (b.quando < agora + 60_000)
      throw new ErroPedido(400, 'Escolha um horário daqui a pelo menos 1 minuto.')
    if (b.quando > agora + 365 * 86_400_000) throw new ErroPedido(400, 'O horário passa de um ano.')
    if (b.threadId && db.mensagem(b.threadId)?.conversaId !== conv.id)
      throw new ErroPedido(400, 'Thread de outra conversa.')
    if (conv.arquivada) throw new ErroPedido(409, 'Este canal está arquivado. Desarquive para escrever.')
    // as mesmas conferências do envio, agora; na hora de enviar, de novo
    exigeNoCanal(c, conv, 'enviar')
    if (db.agendadasDa(ws.id, p.id).filter((x) => x.estado === 'agendada').length >= MAX_AGENDADAS)
      throw new ErroPedido(409, `Você já tem ${MAX_AGENDADAS} mensagens agendadas. Cancele alguma antes.`)
    const a = db.criaAgendada({
      workspaceId: ws.id,
      conversaId: conv.id,
      threadId: b.threadId,
      pessoaId: p.id,
      texto: b.texto,
      quando: b.quando,
    })
    avisa(ws.id, { tipo: 'agendada', agendada: a })
    return c.json(comConversa(a), 201)
  })

  w.get('/agendadas', (c) =>
    c.json(db.agendadasDa(c.get('workspace').id, c.get('pessoa').id).map(comConversa)),
  )

  w.delete('/agendadas/:id', (c) => {
    const ws = c.get('workspace')
    const a = db.agendada(c.req.param('id'))
    if (!a || a.workspaceId !== ws.id || a.pessoaId !== c.get('pessoa').id)
      throw new ErroPedido(404, 'Mensagem agendada não encontrada.')
    if (
      !db.mudaAgendada(a.id, 'agendada', { estado: 'cancelada' }) &&
      !db.mudaAgendada(a.id, 'falhou', { estado: 'cancelada' })
    )
      throw new ErroPedido(409, 'Essa mensagem já saiu ou já foi cancelada.')
    const nova = db.agendada(a.id) as MensagemAgendada
    avisa(ws.id, { tipo: 'agendada', agendada: nova })
    return c.json(comConversa(nova))
  })

  /** Põe de volta na fila a que não saiu: sai daqui a 1 minuto. */
  w.post('/agendadas/:id/tentar-de-novo', (c) => {
    const ws = c.get('workspace')
    const a = db.agendada(c.req.param('id'))
    if (!a || a.workspaceId !== ws.id || a.pessoaId !== c.get('pessoa').id)
      throw new ErroPedido(404, 'Mensagem agendada não encontrada.')
    if (!db.mudaAgendada(a.id, 'falhou', { estado: 'agendada', motivo: null, quando: Date.now() + 60_000 }))
      throw new ErroPedido(409, 'Só dá para tentar de novo a que não saiu.')
    const nova = db.agendada(a.id) as MensagemAgendada
    avisa(ws.id, { tipo: 'agendada', agendada: nova })
    return c.json(comConversa(nova))
  })

  /** Envia as agendadas vencidas, como a pessoa e com as permissões dela de agora. */
  const enviaAgendadas = async () => {
    // disco quase cheio: a mensagem agendada espera, em vez de sair pela metade
    if (travaDeDisco.travado) return
    for (const a of db.agendadasVencidas(Date.now())) {
      // marca antes: com dois servidores, só um envia
      if (!db.mudaAgendada(a.id, 'agendada', { estado: 'enviada', enviadaEm: Date.now() })) continue
      const falha = (motivo: string) => {
        // a mensagem já saiu: continua enviada, mesmo que o resto do envio tenha falhado
        if (!db.agendada(a.id)?.mensagemId)
          db.mudaAgendada(a.id, 'enviada', { estado: 'falhou', motivo: motivo.slice(0, 300) })
        const atual = db.agendada(a.id)
        if (atual) avisa(a.workspaceId, { tipo: 'agendada', agendada: atual })
      }
      const ws = db.workspace(a.workspaceId)
      const pessoa = db.pessoa(a.pessoaId)
      const cargo = ws && pessoa ? db.cargo(ws.id, pessoa.id) : null
      if (!ws || !pessoa || !cargo) {
        falha('Você não está mais neste workspace.')
        continue
      }
      const quem: ComQuem = {
        get: ((k: keyof Vars) => ({ workspace: ws, pessoa, cargo })[k]) as ComQuem['get'],
      }
      try {
        const conv = conversaVisivel(quem, a.conversaId)
        if (conv.arquivada) throw new ErroPedido(409, 'O canal foi arquivado.')
        await enviaMensagem(quem, conv, {
          texto: a.texto,
          threadId: a.threadId,
          anexos: [],
          aoGravar: (mensagemId) => db.mudaAgendada(a.id, 'enviada', { mensagemId }),
        })
        const atual = db.agendada(a.id)
        if (atual) avisa(ws.id, { tipo: 'agendada', agendada: atual })
      } catch (erro) {
        falha(erro instanceof ErroPedido ? erro.message : 'Não deu para enviar.')
      }
    }
  }
  setInterval(() => void enviaAgendadas(), 20_000).unref()

  // ---- execuções e aprovações

  w.get('/execucoes', (c) => {
    const estados = c.req.query('estados')?.split(',').filter(Boolean) as never
    const lista = db.execucoes(c.get('workspace').id, { ...(estados ? { estados } : {}), limite: 100 })
    return c.json(doEscopo(c, lista, (e) => e.agenteId).map(leitor(c).execucao))
  })

  /** Por que uma execução rodou e o que ela fez: eventos da caixa, passos, efeitos e pedidos. */
  w.get('/execucoes/:id/detalhe', (c) => {
    const e = doWs(db.execucao(c.req.param('id')), c.get('workspace'))
    if (!visao(c).ve(e.agenteId)) throw new ErroPedido(404, 'Não encontrado.')
    // o detalhe é o trabalho inteiro: de conversa alheia, só quem decide os pedidos do agente (#662)
    if (!leitor(c).trabalho(e)) throw new ErroPedido(404, 'Não encontrado.')
    return c.json({
      execucao: e,
      eventos: db.eventosDaExecucao(e.id),
      efeitos: db.efeitosDaExecucao(e.id),
      delegacoes: db.delegacoesDaOrigem(e.id),
      origem: e.delegacaoId ? db.delegacao(e.delegacaoId) : null,
    })
  })

  /** Salvar a execução como habilidade (#996): entra como proposta, a pessoa revisa e ativa. */
  w.post('/execucoes/:id/habilidade', async (c) => {
    const ws = c.get('workspace')
    const e = doWs(db.execucao(c.req.param('id')), ws)
    if (!visao(c).ve(e.agenteId) || !leitor(c).trabalho(e)) throw new ErroPedido(404, 'Não encontrado.')
    const b = await corpo(
      c,
      z.object({
        nome: esquemaHabilidade.shape.nome,
        titulo: z.string().trim().min(1).max(120).optional(),
        descricao: z.string().trim().max(300).default(''),
      }),
    )
    if (db.habilidadePorNome(ws.id, b.nome, true))
      throw new ErroPedido(409, `Já existe a habilidade /${b.nome}.`)
    let r: ReturnType<typeof motor.rascunhoDeHabilidade>
    try {
      r = motor.rascunhoDeHabilidade(e.id)
    } catch (err) {
      if (err instanceof ErroHabilidade) throw new ErroPedido(400, err.message)
      throw err
    }
    const h = db.propoeHabilidade({
      workspaceId: ws.id,
      nome: b.nome,
      titulo: redige(b.titulo ?? r.titulo),
      descricao: redige(b.descricao),
      instrucao: r.instrucao,
    })
    db.registra({
      workspaceId: ws.id,
      tipo: 'habilidade.da_execucao',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Salvou uma execução como habilidade proposta /${b.nome}`,
      dados: { habilidadeId: h.id, ...r.origem },
    })
    avisa(ws.id, { tipo: 'habilidade', habilidade: h })
    return c.json({ habilidade: h, passos: r.passos.length, origem: r.origem }, 201)
  })

  w.post('/execucoes/:id/parar', (c) => {
    const e = doWs(db.execucao(c.req.param('id')), c.get('workspace'))
    // a mesma regra do detalhe (#675): fora do escopo ou de conversa alheia, como se não existisse
    if (!visao(c).ve(e.agenteId) || !leitor(c).trabalho(e)) throw new ErroPedido(404, 'Não encontrado.')
    return c.json(motor.para(e.id))
  })

  // ---- SSO: o segredo do cliente fica cifrado; o teste confere a descoberta do emissor

  // ---- SCIM: o token aparece uma vez só; guardamos o hash
  w.get('/scim', (c) => {
    exige(c, 'workspace.ajustes')
    const ws = c.get('workspace')
    const t = db.tokenScim(ws.id)
    return c.json({
      url: `${cfg.PUBLIC_URL}/scim/v2/${ws.id}`,
      token: t ? { criadoEm: t.criadoEm, usadoEm: t.usadoEm } : null,
    })
  })

  w.post('/scim/token', (c) => {
    exige(c, 'workspace.ajustes')
    const ws = c.get('workspace')
    const token = novoTokenScim()
    db.defineTokenScim(ws.id, hashTokenScim(token))
    db.registra({
      workspaceId: ws.id,
      tipo: 'scim.token',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: 'Gerou um novo token SCIM (o anterior parou de valer)',
      dados: {},
    })
    return c.json({ token, url: `${cfg.PUBLIC_URL}/scim/v2/${ws.id}` }, 201)
  })

  w.delete('/scim/token', (c) => {
    exige(c, 'workspace.ajustes')
    const ws = c.get('workspace')
    db.defineTokenScim(ws.id, null)
    db.registra({
      workspaceId: ws.id,
      tipo: 'scim.token',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: 'Revogou o token SCIM',
      dados: {},
    })
    return c.json({ ok: true })
  })

  w.get('/sso', (c) => {
    exige(c, 'workspace.ajustes')
    const ws = c.get('workspace')
    return c.json({
      segredoGuardado: Boolean(db.segredo(ws.id, SEGREDO_SSO)),
      volta: `${cfg.PUBLIC_URL}/api/sso/${ws.id}/volta`,
      entrar: `${cfg.PUBLIC_URL}/api/sso/${ws.id}/inicio`,
    })
  })

  // ---- prova de domínio do SSO por DNS (#688, ADR 0046)
  const registroDoDominio = (dominio: string) => `_broto-chat.${dominio}`
  const valorDoDominio = (token: string) => `broto-chat-verificacao=${token}`
  const consultaTxt = d.txt ?? ((nome: string) => resolveTxt(nome))
  const dominiosDoSso = (ws: Workspace) =>
    ws.ajustes.sso.dominios.map((dominio) => {
      const x = db.dominioSso(ws.id, dominio, () => aleatorio(16))
      return {
        dominio: x.dominio,
        registro: registroDoDominio(x.dominio),
        valor: valorDoDominio(x.token),
        provado: x.provado,
      }
    })

  /**
   * Confere de novo o TXT dos domínios provados (#712). Registro que sumiu duas vezes seguidas solta
   * o domínio; erro de rede não solta (o DNS fora do ar não derruba o SSO de ninguém).
   */
  const faltas = new Map<string, number>()
  const reverificaDominiosSso = async () => {
    for (const x of db.dominiosProvadosSso()) {
      const chave = `${x.workspaceId}:${x.dominio}`
      let registros: string[][] | null = null
      try {
        registros = await consultaTxt(registroDoDominio(x.dominio))
      } catch (e) {
        const codigo = (e as { code?: string }).code
        if (codigo === 'ENOTFOUND' || codigo === 'ENODATA') registros = []
      }
      if (!registros) continue
      if (registros.some((partes) => partes.join('') === valorDoDominio(x.token))) {
        faltas.delete(chave)
        continue
      }
      const n = (faltas.get(chave) ?? 0) + 1
      if (n < 2) {
        faltas.set(chave, n)
        continue
      }
      faltas.delete(chave)
      db.soltaProvaDominioSso(x.workspaceId, x.dominio)
      db.registra({
        workspaceId: x.workspaceId,
        tipo: 'sso.dominio',
        atorTipo: 'sistema',
        atorId: null,
        resumo: `O registro TXT de ${x.dominio} sumiu: o domínio deixou de valer para o SSO`,
        dados: { dominio: x.dominio },
      })
    }
  }
  setInterval(() => void reverificaDominiosSso(), 6 * 60 * 60_000).unref()

  w.get('/sso/dominios', (c) => {
    exige(c, 'workspace.ajustes')
    return c.json(dominiosDoSso(c.get('workspace')))
  })

  w.post('/sso/dominios/provar', async (c) => {
    exige(c, 'workspace.ajustes')
    const ws = c.get('workspace')
    const b = await corpo(c, z.object({ dominio: z.string().trim().toLowerCase().max(253) }))
    const x = dominiosDoSso(ws).find((y) => y.dominio === b.dominio)
    if (!x) throw new ErroPedido(404, 'Esse domínio não está no SSO deste workspace.')
    if (x.provado) return c.json(x)
    let registros: string[][] = []
    try {
      registros = await consultaTxt(x.registro)
    } catch {
      // sem registro (ENOTFOUND, ENODATA) é o mesmo que registro errado
    }
    if (!registros.some((partes) => partes.join('') === x.valor))
      throw new ErroPedido(
        400,
        `Não achei o registro TXT ${x.registro} com ${x.valor}. O DNS pode levar alguns minutos.`,
      )
    if (!db.provaDominioSso(ws.id, x.dominio))
      throw new ErroPedido(409, 'Outro workspace já provou esse domínio.')
    db.registra({
      workspaceId: ws.id,
      tipo: 'sso.dominio',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Provou o domínio ${x.dominio} para o SSO`,
      dados: { dominio: x.dominio },
    })
    return c.json({ ...x, provado: true })
  })

  w.put('/sso/segredo', async (c) => {
    exige(c, 'workspace.ajustes')
    const ws = c.get('workspace')
    const b = await corpo(c, z.object({ valor: z.string().max(2000) }))
    if (b.valor) db.guardaSegredo(ws.id, SEGREDO_SSO, await cifra.cifra(b.valor))
    else db.apagaSegredo(ws.id, SEGREDO_SSO)
    db.registra({
      workspaceId: ws.id,
      tipo: 'sso.segredo',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: b.valor ? 'Guardou o segredo do SSO' : 'Apagou o segredo do SSO',
      dados: {},
    })
    return c.json({ segredoGuardado: Boolean(b.valor) })
  })

  w.post('/sso/testar', async (c) => {
    exige(c, 'workspace.ajustes')
    const b = await corpo(c, z.object({ emissor: z.url() }))
    try {
      const d = await descobre(b.emissor)
      return c.json({ ok: true, emissor: d.issuer, autorizacao: d.authorization_endpoint })
    } catch (e) {
      return c.json({ ok: false, erro: (e as Error).message })
    }
  })

  // ---- pedidos entre agentes

  w.get('/delegacoes', (c) => {
    const ws = c.get('workspace')
    const abertas = c.req.query('abertas') === '1'
    const v = visao(c)
    return c.json(
      db
        .delegacoes(ws.id, { abertas, limite: 300 })
        .filter((d) => v.ve(d.deAgenteId) || v.ve(d.paraAgenteId)),
    )
  })

  w.post('/delegacoes/:id/cancelar', (c) => {
    const ws = c.get('workspace')
    const d = doWs(db.delegacao(c.req.param('id')), ws)
    exige(c, 'agentes.editar')
    if (!DELEGACAO_ABERTA.includes(d.estado)) throw new ErroPedido(409, 'Esse pedido já terminou.')
    if (d.execucaoId) motor.para(d.execucaoId)
    const x = db.delegacao(d.id)
    if (x && DELEGACAO_ABERTA.includes(x.estado)) {
      const cancelada = db.atualizaDelegacao(d.id, { estado: 'cancelada', erro: 'cancelado por uma pessoa' })
      if (cancelada) avisa(ws.id, { tipo: 'delegacao', delegacao: cancelada })
    }
    return c.json(db.delegacao(d.id))
  })

  w.get('/aprovacoes', (c) => {
    const estado = c.req.query('estado') as Aprovacao['estado'] | undefined
    const v = visao(c)
    const l = leitor(c)
    return c.json(
      db
        .aprovacoes(c.get('workspace').id, estado)
        .filter((a) => v.ve(a.agenteId) || l.decide(a.agenteId))
        .map(l.aprovacao),
    )
  })

  w.post('/aprovacoes/:id', async (c) => {
    const ws = c.get('workspace')
    const ap = doWs(db.aprovacao(c.req.param('id')), ws)
    const dono = db.agente(ap.agenteId)
    if (dono && !podeAprovar(c.get('pessoa').id, dono, db.setores(ws.id), permissoes(c)))
      throw new ErroPedido(403, `Quem decide os pedidos de ${dono.nome} é quem cuida dele.`)
    const b = await corpo(
      c,
      z.object({
        decisao: z.enum(['aprovada', 'recusada']),
        sempre: z.boolean().default(false),
        // aprovar este e o resto deste trabalho (o que pode ser liberado e volta atrás)
        trabalho: z.boolean().default(false),
        // cofre_pedir: o que a pessoa digitou no cartão; vai direto para o cofre
        valor: z.string().min(1).max(20_000).optional(),
        usuario: z.string().trim().max(200).optional(),
        // perguntar: a opção que a pessoa tocou ou o que escreveu
        resposta: z.string().trim().min(1).max(2000).optional(),
        // onde a pessoa decidiu (o cartão mostra "Você aprovou no celular")
        onde: z.enum(['conversa', 'caixa', 'celular', 'notch', 'telegram']).optional(),
        // como aprovou: segurar o botão (ms), tecla, dois passos ou toque; ação que não volta pede segurar
        metodo: z.enum(['toque', 'segurar', 'segurar_teclado', 'dois_passos']).optional(),
        segurouMs: z.number().int().min(0).max(600_000).optional(),
        // versão do pedido que a pessoa viu; versão velha não decide nada (#533)
        versao: z.string().trim().min(1).max(64).optional(),
      }),
    )
    // o notch só aprova o que é baixo e volta; o resto se aprova no app (#655)
    if (b.onde === 'notch' && b.decisao === 'aprovada' && aprovaSoNoApp(ap))
      throw new ErroPedido(403, 'Esse pedido só se aprova no app.')
    if (b.versao && ap.estado === 'pendente' && b.versao !== ap.versao) {
      motor.decide(ap.id, b.decisao, c.get('pessoa').id, b.onde, { metodo: b.metodo, versao: b.versao })
      throw new ErroPedido(409, 'Esse pedido mudou. Abra de novo para decidir.')
    }
    if (ap.ferramenta === 'perguntar' && b.decisao === 'aprovada') {
      if (ap.estado !== 'pendente') throw new ErroPedido(409, 'Essa pergunta já foi respondida.')
      if (!b.resposta) throw new ErroPedido(400, 'Escolha uma opção ou escreva a resposta.')
      const args = ap.argumentos as { opcoes?: unknown; outra?: unknown }
      const opcoes = Array.isArray(args.opcoes) ? args.opcoes.map(String) : []
      if (args.outra === false && !opcoes.includes(b.resposta))
        throw new ErroPedido(400, 'Escolha uma das opções.')
      db.respondeAprovacao(ap.id, b.resposta)
    }
    // pedir_ajuda_na_tela: a pessoa fez e devolveu; o recado (opcional) vai para o agente
    if (ap.ferramenta === 'pedir_ajuda_na_tela' && b.decisao === 'aprovada') {
      if (ap.estado !== 'pendente') throw new ErroPedido(409, 'Esse pedido já foi respondido.')
      db.respondeAprovacao(ap.id, b.resposta ?? 'feito')
    }
    if (ap.ferramenta === 'cofre_pedir' && b.decisao === 'aprovada') {
      if (ap.estado !== 'pendente') throw new ErroPedido(409, 'Essa aprovação já foi decidida.')
      if (!b.valor) throw new ErroPedido(400, 'Digite o valor para guardar.')
      const args = ap.argumentos as { tipo?: string; nome?: string; site?: string; motivo?: string }
      const tipo = args.tipo === 'login' ? 'login' : 'chave'
      const nome = String(args.nome ?? '').trim()
      if (!nome) throw new ErroPedido(400, 'O pedido veio sem nome.')
      const valorCifrado = await cifra.cifra(b.valor)
      // outra decisão pode ter chegado enquanto cifrava (Conversa e notch): só uma guarda (#533)
      if (db.aprovacao(ap.id)?.estado !== 'pendente') {
        motor.decide(ap.id, b.decisao, c.get('pessoa').id, b.onde, { metodo: b.metodo, versao: b.versao })
        throw new ErroPedido(409, 'Essa aprovação já foi decidida.')
      }
      const existe = db.itemCofrePorNome(ws.id, nome)
      const it = existe
        ? db.atualizaItemCofre(existe.id, {
            valorCifrado,
            ...(b.usuario ? { usuario: b.usuario } : {}),
            agentes:
              existe.agentes && !existe.agentes.includes(ap.agenteId)
                ? [...existe.agentes, ap.agenteId]
                : existe.agentes,
          })
        : db.criaItemCofre(
            {
              workspaceId: ws.id,
              tipo,
              nome,
              site: String(args.site ?? ''),
              usuario: b.usuario ?? '',
              descricao: String(args.motivo ?? '').slice(0, 300),
              agentes: [ap.agenteId],
              criadoPor: c.get('pessoa').id,
            },
            valorCifrado,
          )
      if (it) {
        db.registra({
          workspaceId: ws.id,
          tipo: 'cofre.criado',
          atorTipo: 'pessoa',
          atorId: c.get('pessoa').id,
          resumo: `Guardou ${it.nome} no cofre a pedido de um agente`,
          dados: { itemId: it.id, aprovacaoId: ap.id },
        })
        avisa(ws.id, { tipo: 'cofre', item: it })
      }
    }
    let feita: ReturnType<typeof motor.decide>
    try {
      feita = motor.decide(ap.id, b.decisao, c.get('pessoa').id, b.onde, {
        metodo: b.metodo,
        segurouMs: b.segurouMs,
        versao: b.versao,
      })
    } catch (e) {
      if (e instanceof ErroDecisao) throw new ErroPedido(400, e.message)
      throw e
    }
    if (!feita) throw new ErroPedido(409, 'Essa aprovação já foi decidida.')
    if (b.trabalho && b.decisao === 'aprovada' && ap.liberavel) {
      motor.trabalhoLiberado.add(ap.execucaoId)
      // os pedidos do mesmo trabalho que já esperam saem junto
      for (const x of db.aprovacoes(ws.id, 'pendente')) {
        if (x.id === ap.id || x.execucaoId !== ap.execucaoId || !x.liberavel || x.irreversivel) continue
        try {
          motor.decide(x.id, 'aprovada', c.get('pessoa').id, b.onde, { metodo: 'toque' })
        } catch {}
      }
      db.registra({
        workspaceId: ws.id,
        tipo: 'aprovacao.trabalho_liberado',
        atorTipo: 'pessoa',
        atorId: c.get('pessoa').id,
        resumo: `Liberou o resto do trabalho de ${dono?.nome ?? 'um agente'}`,
        dados: { execucaoId: ap.execucaoId, aprovacaoId: ap.id },
      })
    }
    if (b.sempre && b.decisao === 'aprovada' && ap.liberavel) {
      const a = db.agente(ap.agenteId)
      // ferramenta de app: o "sempre" fica preso à impressão que a pessoa viu no pedido (ADR 0047);
      // se a definição mudou até o clique, ou não há impressão do pedido, aprova só desta vez
      const doPedido = motor.impressaoDaAprovacao(ap.id)
      const agora = a ? apps.impressaoDe(a, ap.ferramenta) : undefined
      const ehApp = Boolean(agora || doPedido)
      const confere = !ehApp || (doPedido !== undefined && doPedido === agora)
      const chave = ehApp && doPedido ? `${ap.ferramenta}@${doPedido}` : ap.ferramenta
      if (a && confere && !a.sempreAprovado.includes(chave)) {
        const novo = db.atualizaAgente(a.id, { sempreAprovado: [...a.sempreAprovado, chave] })
        if (novo) avisa(ws.id, { tipo: 'agente', agente: novo })
      }
      // "aprovar sempre" vale também para os pedidos iguais que já estão esperando (o agente pode ter
      // pedido vários de uma vez): mesma ferramenta, mesmo agente, mesma impressão (ADR 0061)
      if (a && confere)
        for (const x of db.aprovacoes(ws.id, 'pendente')) {
          if (x.id === ap.id || x.agenteId !== ap.agenteId || x.ferramenta !== ap.ferramenta) continue
          if (!x.liberavel || x.irreversivel) continue
          if (ehApp && motor.impressaoDaAprovacao(x.id) !== doPedido) continue
          try {
            motor.decide(x.id, 'aprovada', c.get('pessoa').id, b.onde, { metodo: 'toque' })
          } catch {}
        }
    }
    return c.json(feita)
  })

  // ---- tarefas

  w.get('/tarefas', (c) => c.json(doEscopo(c, db.tarefas(c.get('workspace').id), (t) => t.agenteId)))

  w.post('/tarefas', async (c) => {
    const ws = c.get('workspace')
    exige(c, 'rotinas.criar')
    const b = await corpo(
      c,
      z.object({
        titulo: z.string().trim().min(1).max(200),
        descricao: z.string().max(10_000).default(''),
        agenteId: z.string().nullable().default(null),
        prazo: z.number().int().positive().nullable().default(null),
        prioridade: z.enum(['baixa', 'normal', 'alta']).default('normal'),
      }),
    )
    if (b.agenteId) doWs(db.agente(b.agenteId), ws)
    const t = db.criaTarefa({ workspaceId: ws.id, ...b, criadaPor: c.get('pessoa').id })
    avisa(ws.id, { tipo: 'tarefa', tarefa: t })
    return c.json(t, 201)
  })

  w.patch('/tarefas/:id', async (c) => {
    const ws = c.get('workspace')
    const t = doWs(db.tarefa(c.req.param('id')), ws)
    const b = await corpo(
      c,
      z.object({
        titulo: z.string().trim().min(1).max(200).optional(),
        descricao: z.string().max(10_000).optional(),
        estado: z.enum(['a_fazer', 'fazendo', 'revisao', 'feita']).optional(),
        agenteId: z.string().nullable().optional(),
        prazo: z.number().int().positive().nullable().optional(),
        prioridade: z.enum(['baixa', 'normal', 'alta']).optional(),
        arquivada: z.boolean().optional(),
        continuar: z.boolean().optional(),
      }),
    )
    if (b.agenteId) doWs(db.agente(b.agenteId), ws)
    const nova = db.atualizaTarefa(t.id, b)
    if (nova) avisa(ws.id, { tipo: 'tarefa', tarefa: nova })
    return c.json(nova)
  })

  w.post('/tarefas/:id/comentarios', async (c) => {
    const ws = c.get('workspace')
    const t = doWs(db.tarefa(c.req.param('id')), ws)
    const b = await corpo(c, z.object({ texto: z.string().trim().min(1).max(5000) }))
    const nova = db.comentaTarefa(t.id, { autorTipo: 'pessoa', autorId: c.get('pessoa').id, texto: b.texto })
    if (nova) avisa(ws.id, { tipo: 'tarefa', tarefa: nova })
    return c.json(nova, 201)
  })

  /** Arquiva de uma vez as tarefas feitas. */
  w.post('/tarefas/arquivar-feitas', (c) => {
    const ws = c.get('workspace')
    // só as do escopo da pessoa, como a lista de tarefas (#700)
    const feitas = db.tarefas(ws.id).filter((x) => x.estado === 'feita' && !x.arquivada)
    for (const t of doEscopo(c, feitas, (x) => x.agenteId)) {
      const x = db.atualizaTarefa(t.id, { arquivada: true })
      if (x) avisa(ws.id, { tipo: 'tarefa', tarefa: x })
    }
    return c.json({ ok: true })
  })

  w.delete('/tarefas/:id', (c) => {
    const t = doWs(db.tarefa(c.req.param('id')), c.get('workspace'))
    db.apagaTarefa(t.id)
    return c.json({ ok: true })
  })

  w.post('/tarefas/:id/comecar', (c) => {
    const ws = c.get('workspace')
    const t = doWs(db.tarefa(c.req.param('id')), ws)
    if (!t.agenteId) throw new ErroPedido(400, 'Escolha um agente para a tarefa.')
    const a = doWs(db.agente(t.agenteId), ws)
    const conv = t.conversaId ? db.conversa(t.conversaId) : motor.direta(ws.id, c.get('pessoa').id, a)
    const e = db.criaExecucao({
      workspaceId: ws.id,
      agenteId: a.id,
      conversaId: conv?.id ?? null,
      tarefaId: t.id,
      pessoaId: c.get('pessoa').id,
      pedido: `Tarefa #${t.numero}: ${t.titulo}${t.descricao ? `\n\n${t.descricao}` : ''}`,
      titulo: t.titulo,
    })
    // começar de novo zera as voltas sozinho: a pessoa olhou e mandou seguir
    const nova = db.atualizaTarefa(t.id, { estado: 'fazendo', voltas: 0 })
    if (nova) avisa(ws.id, { tipo: 'tarefa', tarefa: nova })
    motor.enfileira(e)
    return c.json(e, 201)
  })

  // ---- rotinas

  w.get('/rotinas', (c) => {
    const ws = c.get('workspace').id
    return c.json(
      doEscopo(c, db.rotinas(ws), (r) => r.agenteId).map((r) => {
        const f = r.gatilho === 'github' ? leQuandoGithub(r.quando) : null
        const aviso = f ? avisoRotinaGithub(r, f.repo) : ''
        return { ...comDescricao(r), ...(aviso ? { aviso } : {}) }
      }),
    )
  })

  w.post('/rotinas', async (c) => {
    const ws = c.get('workspace')
    exige(c, 'rotinas.criar')
    const b = await corpo(
      c,
      z.object({
        agenteId: z.string(),
        nome: z.string().trim().min(1).max(120),
        gatilho: z.enum(['agenda', 'webhook', 'github']).default('agenda'),
        quando: z.string().trim().default(''),
        instrucao: z.string().trim().min(1).max(10_000),
        conversaId: z.string().nullable().default(null),
        // rotina do GitHub: o evento e, opcional, o repositório dono/repo
        evento: z.string().max(40).default(''),
        repo: z.string().trim().max(200).default(''),
      }),
    )
    if (b.gatilho === 'agenda' && valida(b.quando) !== null)
      throw new ErroPedido(400, 'expressão cron inválida: use 5 campos, como 0 9 * * 1-5')
    let filtroGithub = ''
    if (b.gatilho === 'github') {
      try {
        filtroGithub = quandoGithub(b.evento, b.repo)
      } catch (erro) {
        throw new ErroPedido(400, `Rotina do GitHub: ${(erro as Error).message}.`)
      }
    }
    doWs(db.agente(b.agenteId), ws)
    if (b.conversaId) conversaVisivel(c, b.conversaId)
    const webhook = b.gatilho === 'webhook'
    const { evento: _evento, repo: _repo, ...dados } = b
    const r = db.criaRotina({
      workspaceId: ws.id,
      ...dados,
      quando: webhook ? 'webhook' : filtroGithub || b.quando,
      token: webhook ? tokenDeGatilho() : null,
      proximaEm: webhook || filtroGithub ? null : proxima(b.quando, Date.now(), ws.ajustes.fuso),
    })
    avisa(ws.id, { tipo: 'rotina', rotina: semSegredo(r) })
    return c.json(
      { ...comDescricao(semSegredo(r)), url: r.token ? `${cfg.PUBLIC_URL}/api/gatilho/${r.token}` : null },
      201,
    )
  })

  w.patch('/rotinas/:id', async (c) => {
    const ws = c.get('workspace')
    const r = doWs(db.rotina(c.req.param('id')), ws)
    const b = await corpo(
      c,
      z.object({
        nome: z.string().trim().min(1).max(120).optional(),
        quando: z
          .string()
          .trim()
          .refine((q) => valida(q) === null, 'expressão cron inválida')
          .optional(),
        instrucao: z.string().trim().min(1).max(10_000).optional(),
        ativa: z.boolean().optional(),
      }),
    )
    if (b.quando && r.gatilho === 'webhook') throw new ErroPedido(400, 'Rotina por webhook não tem horário.')
    if (b.quando && r.gatilho === 'github') throw new ErroPedido(400, 'Rotina do GitHub não tem horário.')
    const quando = b.quando ?? r.quando
    const recalcula = (b.quando || b.ativa) && quando !== 'uma vez' && r.gatilho === 'agenda'
    const nova = db.atualizaRotina(r.id, {
      ...b,
      ...(recalcula ? { proximaEm: proxima(quando, Date.now(), ws.ajustes.fuso) } : {}),
    })
    if (nova) avisa(ws.id, { tipo: 'rotina', rotina: nova })
    return c.json(nova && comDescricao(nova))
  })

  w.post('/rotinas/:id/nova-url', (c) => {
    const ws = c.get('workspace')
    const r = doWs(db.rotina(c.req.param('id')), ws)
    if (!visao(c).ve(r.agenteId)) throw new ErroPedido(404, 'Não encontrado.')
    if (r.gatilho !== 'webhook') throw new ErroPedido(400, 'Só rotina por webhook tem endereço.')
    const nova = db.trocaTokenDaRotina(r.id, tokenDeGatilho())
    if (!nova) throw new ErroPedido(404, 'Não encontrado.')
    avisa(ws.id, { tipo: 'rotina', rotina: semSegredo(nova) })
    return c.json({ ...comDescricao(semSegredo(nova)), url: `${cfg.PUBLIC_URL}/api/gatilho/${nova.token}` })
  })

  w.get('/rotinas/:id/execucoes', (c) => {
    const ws = c.get('workspace')
    const r = doWs(db.rotina(c.req.param('id')), ws)
    if (!visao(c).ve(r.agenteId)) throw new ErroPedido(404, 'Não encontrado.')
    return c.json(db.execucoes(ws.id, { rotinaId: r.id, limite: 30 }).map(leitor(c).execucao))
  })

  w.post('/rotinas/:id/rodar', (c) => {
    const ws = c.get('workspace')
    const r = doWs(db.rotina(c.req.param('id')), ws)
    // rodar agora não mexe na agenda: entra na caixa do agente como um disparo avulso
    const d = motor.disparaRotina(r, r.gatilho === 'agenda' ? '' : '(teste manual, sem dados)')
    if (!d) throw new ErroPedido(400, 'O agente desta rotina está pausado ou não existe mais.')
    return c.json({ ok: true })
  })

  w.delete('/rotinas/:id', (c) => {
    const r = doWs(db.rotina(c.req.param('id')), c.get('workspace'))
    db.apagaRotina(r.id)
    return c.json({ ok: true })
  })

  // ---- memória dos agentes

  // ---- histórico de mudanças e propostas do braço direito

  /** Mudanças de configuração: quem vê a auditoria vê todas; os outros, as dos agentes que veem. */
  w.get('/mudancas', (c) => {
    const ws = c.get('workspace')
    const alvo = c.req.query('alvo')
    const lista = db.mudancas(ws.id, {
      ...(alvo ? { alvoId: alvo } : {}),
      limite: Number(c.req.query('limite')) || 150,
    })
    if (permissoes(c).has('auditoria.ver')) return c.json(lista)
    const v = visao(c)
    // sem a auditoria: os agentes que a pessoa vê, as rotinas e o que mudou nela mesma
    const eu = c.get('pessoa').id
    return c.json(
      lista.filter(
        (m) =>
          (m.alvoTipo === 'agente' && v.ve(m.alvoId)) ||
          m.alvoTipo === 'rotina' ||
          (m.alvoTipo === 'pessoa' && m.alvoId === eu),
      ),
    )
  })

  w.post('/mudancas/:id/desfazer', (c) => {
    const ws = c.get('workspace')
    const m = db.mudanca(c.req.param('id'))
    if (!m || m.workspaceId !== ws.id) throw new ErroPedido(404, 'Mudança não encontrada.')
    // desfazer pede o mesmo que fazer
    const precisa = permissaoParaDesfazer(m)
    const cuida = m.alvoTipo === 'agente' && db.agente(m.alvoId)?.responsavelId === c.get('pessoa').id
    if (!permissoes(c).has(precisa) && !cuida) exige(c, precisa)
    if (m.antes && 'autonomia' in m.antes) exige(c, 'autonomia.gerenciar')
    try {
      confereDesfazer(db, ws, m, c.get('pessoa').id)
    } catch (erro) {
      throw new ErroPedido(403, `${(erro as Error).message}.`)
    }
    try {
      return c.json(desfaz(db, m.id, c.get('pessoa').id, (a) => avisa(ws.id, a), ganchosGestao))
    } catch (erro) {
      throw new ErroPedido(409, `${(erro as Error).message}.`)
    }
  })

  w.get('/propostas', (c) => {
    const ws = c.get('workspace')
    const estado = c.req.query('estado') as Proposta['estado'] | undefined
    return c.json(doEscopo(c, db.propostas(ws.id, estado), (p) => p.agenteId))
  })

  /**
   * Aplica uma proposta inteira: confere todos os itens com as permissões de quem aplica e só
   * então aplica, numa transação. Se um item falhar no meio, nada fica pela metade.
   */
  w.post('/propostas/:id/aplicar', (c) => {
    const ws = c.get('workspace')
    const p = db.proposta(c.req.param('id'))
    if (!p || p.workspaceId !== ws.id) throw new ErroPedido(404, 'Proposta não encontrada.')
    if (p.estado !== 'aberta') throw new ErroPedido(409, 'Esta proposta já foi decidida.')
    const pessoa = c.get('pessoa')
    try {
      for (const item of p.itens) confereItem(db, ws, item, pessoa.id)
    } catch (erro) {
      throw new ErroPedido(403, `Não dá para aplicar: ${(erro as Error).message}.`)
    }
    const avisos: Aviso[] = []
    // o que sai do banco (e-mail, app, máquina) só acontece depois que tudo foi gravado
    const depois: (() => void)[] = []
    const adiados: GanchosGestao = {
      convidou: (...x) => depois.push(() => ganchosGestao.convidou?.(...x)),
      conexaoMudou: (...x) => depois.push(() => ganchosGestao.conexaoMudou?.(...x)),
      conexaoApagada: (...x) => depois.push(() => ganchosGestao.conexaoApagada?.(...x)),
      maquinaApagada: (...x) => depois.push(() => ganchosGestao.maquinaApagada?.(...x)),
    }
    try {
      db.transacao(() => {
        if (!db.decideProposta(p.id, 'aplicada', pessoa.id)) throw new Error('esta proposta já foi decidida')
        for (const item of p.itens) {
          const atual = db.workspace(ws.id) as Workspace
          // o item pode depender de um anterior (criar o setor e pôr alguém nele): confere de novo
          confereItem(db, atual, item, pessoa.id)
          aplicaItem(
            db,
            atual,
            item,
            { tipo: 'pessoa', id: pessoa.id, emNomeDe: pessoa.id, propostaId: p.id, motivo: p.titulo },
            (a) => avisos.push(a),
            adiados,
          )
        }
      })
    } catch (erro) {
      throw new ErroPedido(409, `Não deu para aplicar: ${(erro as Error).message}.`)
    }
    for (const f of depois) f()
    for (const a of avisos) avisa(ws.id, a)
    const x = db.proposta(p.id) as Proposta
    avisa(ws.id, { tipo: 'proposta', proposta: x })
    return c.json(x)
  })

  w.post('/propostas/:id/recusar', (c) => {
    const ws = c.get('workspace')
    const p = db.proposta(c.req.param('id'))
    if (!p || p.workspaceId !== ws.id) throw new ErroPedido(404, 'Proposta não encontrada.')
    if (!db.decideProposta(p.id, 'recusada', c.get('pessoa').id))
      throw new ErroPedido(409, 'Esta proposta já foi decidida.')
    db.registra({
      workspaceId: ws.id,
      tipo: 'gestao.proposta_recusada',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Recusou a proposta: ${p.titulo}`,
      dados: { propostaId: p.id },
    })
    const x = db.proposta(p.id) as Proposta
    avisa(ws.id, { tipo: 'proposta', proposta: x })
    return c.json(x)
  })

  /** Organiza a memória agora (a mesma curadoria que roda sozinha uma vez por dia). */
  w.post('/agentes/:id/memoria/organizar', async (c) => {
    const a = doWs(db.agente(c.req.param('id')), c.get('workspace'))
    exige(c, 'agentes.editar')
    const r = await motor.curaMemoria(a.id, true)
    if (!r) throw new ErroPedido(400, `A memória de ${a.nome} está desligada em Acesso.`)
    return c.json(r)
  })

  w.get('/agentes/:id/memorias', (c) => {
    const a = doWs(db.agente(c.req.param('id')), c.get('workspace'))
    if (!visao(c).ve(a.id)) throw new ErroPedido(404, 'Não encontrado.')
    return c.json(db.memorias(a.id))
  })

  w.post('/agentes/:id/memorias', async (c) => {
    const ws = c.get('workspace')
    exige(c, 'memoria.revisar')
    const a = doWs(db.agente(c.req.param('id')), ws)
    const b = await corpo(c, z.object({ texto: z.string().trim().min(1).max(500) }))
    const m = db.criaMemoria({ workspaceId: ws.id, agenteId: a.id, texto: b.texto, origem: 'pessoa' })
    avisa(ws.id, { tipo: 'memoria', memoria: m })
    return c.json(m, 201)
  })

  w.patch('/memorias/:id', async (c) => {
    exige(c, 'memoria.revisar')
    const ws = c.get('workspace')
    const m = doWs(db.memoria(c.req.param('id')), ws)
    const b = await corpo(
      c,
      z.object({
        texto: z.string().trim().min(1).max(500).optional(),
        estado: z.enum(['ativa', 'sugerida']).optional(),
      }),
    )
    const nova = db.atualizaMemoria(m.id, b)
    if (nova) avisa(ws.id, { tipo: 'memoria', memoria: nova })
    return c.json(nova)
  })

  w.delete('/memorias/:id', (c) => {
    exige(c, 'memoria.revisar')
    const ws = c.get('workspace')
    const m = doWs(db.memoria(c.req.param('id')), ws)
    db.apagaMemoria(m.id)
    db.registra({
      workspaceId: ws.id,
      tipo: 'memoria.apagada',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Apagou uma memória de ${db.agente(m.agenteId)?.nome ?? 'agente'}`,
      dados: { texto: m.texto },
    })
    avisa(ws.id, { tipo: 'memoria', memoria: m, removida: true })
    return c.json({ ok: true })
  })

  // ---- habilidades

  const esquemaHabilidade = z.object({
    nome: z
      .string()
      .trim()
      .min(1)
      .max(60)
      .transform((n) => nomeDeHabilidade(n))
      .refine((n) => n.length > 0, 'nome inválido'),
    titulo: z.string().trim().min(1).max(120),
    descricao: z.string().trim().max(300).default(''),
    instrucao: z.string().trim().min(1).max(20_000),
    agenteId: z.string().nullable().default(null),
  })

  w.get('/habilidades', (c) => c.json(db.habilidades(c.get('workspace').id, true)))

  w.post('/habilidades', async (c) => {
    const ws = c.get('workspace')
    const b = await corpo(c, esquemaHabilidade)
    if (b.agenteId) doWs(db.agente(b.agenteId), ws)
    if (db.habilidadePorNome(ws.id, b.nome, true))
      throw new ErroPedido(409, `Já existe a habilidade /${b.nome}.`)
    const h = db.criaHabilidade({ workspaceId: ws.id, ...b })
    avisa(ws.id, { tipo: 'habilidade', habilidade: h })
    return c.json(h, 201)
  })

  w.patch('/habilidades/:id', async (c) => {
    const ws = c.get('workspace')
    const h = doWs(db.habilidade(c.req.param('id')), ws)
    const b = await corpo(c, esquemaHabilidade.partial())
    if (b.nome && b.nome !== h.nome && db.habilidadePorNome(ws.id, b.nome, true))
      throw new ErroPedido(409, `Já existe a habilidade /${b.nome}.`)
    const enviado = (await c.req.json().catch(() => ({}))) as Record<string, unknown>
    const mudancas = Object.fromEntries(Object.entries(b).filter(([k]) => k in enviado))
    const nova = db.atualizaHabilidade(h.id, mudancas)
    if (nova) avisa(ws.id, { tipo: 'habilidade', habilidade: nova })
    return c.json(nova)
  })

  // formato SKILL.md: a mesma habilidade serve para outros agentes (Claude Code e afins)
  w.get('/habilidades/:id/skill', (c) => {
    const h = doWs(db.habilidade(c.req.param('id')), c.get('workspace'))
    c.header('content-type', 'text/markdown; charset=utf-8')
    c.header('content-disposition', `attachment; filename="${h.nome}.SKILL.md"`)
    return c.body(paraSkillMd(h))
  })

  w.post('/habilidades/importar', async (c) => {
    const ws = c.get('workspace')
    const b = await corpo(
      c,
      z.object({ texto: z.string().min(1).max(60_000), agenteId: z.string().nullable().default(null) }),
    )
    if (b.agenteId) doWs(db.agente(b.agenteId), ws)
    let lida: ReturnType<typeof deSkillMd>
    try {
      lida = deSkillMd(b.texto)
    } catch (erro) {
      throw new ErroPedido(400, `Não deu para ler a skill: ${(erro as Error).message}.`)
    }
    const nome = nomeDeHabilidade(lida.nome)
    if (db.habilidadePorNome(ws.id, nome, true)) throw new ErroPedido(409, `Já existe a habilidade /${nome}.`)
    const h = db.criaHabilidade({ workspaceId: ws.id, ...lida, nome, agenteId: b.agenteId })
    avisa(ws.id, { tipo: 'habilidade', habilidade: h })
    return c.json(h, 201)
  })

  const linkDeSkills = (url: string) => {
    const link = leLinkDoGithub(url)
    if (!link)
      throw new ErroPedido(
        400,
        'Cole o link de um repositório, pasta ou SKILL.md do GitHub (github.com/dono/repo).',
      )
    return link
  }
  const achaNoGithub = async (url: string) => {
    try {
      return await achaSkills(linkDeSkills(url), d.buscaGithub ?? fetch)
    } catch (erro) {
      if (erro instanceof ErroPedido) throw erro
      throw new ErroPedido(502, `Não deu para ler o GitHub: ${(erro as Error).message}.`)
    }
  }
  const esquemaLinkSkills = z.object({ url: z.string().trim().min(1).max(500) })

  w.post('/habilidades/github/previa', async (c) => {
    const ws = c.get('workspace')
    const b = await corpo(c, esquemaLinkSkills)
    const a = await achaNoGithub(b.url)
    return c.json({
      fonte: a.fonte,
      cortadas: a.cortadas,
      falhas: a.falhas,
      skills: a.skills.map((s) => {
        const nome = nomeDeHabilidade(s.nome)
        return {
          caminho: s.caminho,
          nome,
          titulo: s.titulo,
          descricao: s.descricao,
          existe: Boolean(db.habilidadePorNome(ws.id, nome, true)),
        }
      }),
    })
  })

  w.post('/habilidades/github/importar', async (c) => {
    const ws = c.get('workspace')
    const b = await corpo(
      c,
      esquemaLinkSkills.extend({
        caminhos: z.array(z.string().max(500)).min(1).max(50),
        agenteId: z.string().nullable().default(null),
      }),
    )
    if (b.agenteId) doWs(db.agente(b.agenteId), ws)
    const a = await achaNoGithub(b.url)
    const querem = new Set(b.caminhos)
    const criadas: ReturnType<typeof db.criaHabilidade>[] = []
    const puladas: { nome: string; motivo: string }[] = []
    for (const s of a.skills) {
      if (!querem.has(s.caminho)) continue
      const nome = nomeDeHabilidade(s.nome)
      if (db.habilidadePorNome(ws.id, nome, true)) {
        puladas.push({ nome, motivo: 'já existe' })
        continue
      }
      const { caminho: _caminho, ...lida } = s
      const h = db.criaHabilidade({ workspaceId: ws.id, ...lida, nome, agenteId: b.agenteId })
      avisa(ws.id, { tipo: 'habilidade', habilidade: h })
      criadas.push(h)
    }
    if (criadas.length)
      db.registra({
        workspaceId: ws.id,
        tipo: 'habilidade.importada',
        atorTipo: 'pessoa',
        atorId: c.get('pessoa').id,
        resumo: `${criadas.length === 1 ? 'Habilidade importada' : `${criadas.length} habilidades importadas`} de ${a.fonte}`,
        dados: { fonte: a.fonte, nomes: criadas.map((h) => h.nome) },
      })
    return c.json({ criadas, puladas }, criadas.length ? 201 : 200)
  })

  w.delete('/habilidades/:id', (c) => {
    const ws = c.get('workspace')
    const h = doWs(db.habilidade(c.req.param('id')), ws)
    db.apagaHabilidade(h.id)
    avisa(ws.id, { tipo: 'habilidade', habilidade: h, removida: true })
    return c.json({ ok: true })
  })

  // ---- gravar tarefa e propor habilidade (#277, ADR 0031): só local, filtro de segredos no servidor

  const soLocal = () => {
    let host = ''
    try {
      host = new URL(cfg.PUBLIC_URL).hostname
    } catch {}
    if (!laco(host)) throw new ErroPedido(403, 'Gravar uma tarefa só vale no servidor desta máquina.')
  }

  const esquemaGravacao = z.object({
    titulo: z.string().trim().min(1).max(120),
    passos: z
      .array(
        z.object({
          tipo: z.enum(TIPOS_DE_PASSO),
          alvo: z.string().trim().max(500),
          valor: z.string().max(2000).optional(),
          campo: z.string().max(40).optional(),
          autocompletar: z.string().max(80).optional(),
        }),
      )
      .min(1)
      .max(200),
  })

  const gravacaoDaPessoa = (c: Context, id: string) => {
    const g = db.gravacao(id)
    if (!g || g.workspaceId !== c.get('workspace').id || g.pessoaId !== c.get('pessoa').id)
      throw new ErroPedido(404, 'Gravação não encontrada (ela some sozinha em 24 horas).')
    return g
  }

  w.post('/gravacoes', async (c) => {
    soLocal()
    const ws = c.get('workspace')
    const b = await corpo(c, esquemaGravacao)
    const passos = filtraPassos(b.passos)
    const g = db.criaGravacao({
      workspaceId: ws.id,
      pessoaId: c.get('pessoa').id,
      titulo: redige(b.titulo),
      passos,
    })
    db.registra({
      workspaceId: ws.id,
      tipo: 'gravacao.criada',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Gravou uma tarefa (${passos.length} passos, ${passos.filter((p) => p.sensivel).length} sensíveis)`,
      dados: { gravacaoId: g.id },
    })
    return c.json(g, 201)
  })

  w.get('/gravacoes/:id', (c) => {
    soLocal()
    return c.json(gravacaoDaPessoa(c, c.req.param('id')))
  })

  // aprovar guarda só a habilidade (proposta, versão 1) e apaga o bruto
  w.post('/gravacoes/:id/aprovar', async (c) => {
    soLocal()
    const ws = c.get('workspace')
    const g = gravacaoDaPessoa(c, c.req.param('id'))
    const b = await corpo(
      c,
      z.object({
        nome: esquemaHabilidade.shape.nome,
        titulo: z.string().trim().min(1).max(120).optional(),
        descricao: z.string().trim().max(300).default(''),
      }),
    )
    if (db.habilidadePorNome(ws.id, b.nome, true))
      throw new ErroPedido(409, `Já existe a habilidade /${b.nome}.`)
    const h = db.aprovaGravacao(g.id, {
      nome: b.nome,
      titulo: redige(b.titulo ?? g.titulo),
      descricao: redige(b.descricao),
      instrucao: instrucaoDosPassos(g.passos),
    })
    db.registra({
      workspaceId: ws.id,
      tipo: 'gravacao.aprovada',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Aprovou a gravação como habilidade proposta /${b.nome}`,
      dados: { habilidadeId: h?.id },
    })
    if (h) avisa(ws.id, { tipo: 'habilidade', habilidade: h })
    return c.json(h, 201)
  })

  // descartar apaga o bruto; a trilha guarda quem e quando, sem conteúdo
  w.delete('/gravacoes/:id', (c) => {
    soLocal()
    const ws = c.get('workspace')
    const g = gravacaoDaPessoa(c, c.req.param('id'))
    db.apagaGravacao(g.id)
    db.registra({
      workspaceId: ws.id,
      tipo: 'gravacao.descartada',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: 'Descartou uma gravação',
      dados: { gravacaoId: g.id },
    })
    return c.json({ ok: true })
  })

  // ativar: a pessoa revisou a proposta; passa a valer para os agentes
  w.post('/habilidades/:id/ativar', (c) => {
    const ws = c.get('workspace')
    const h = doWs(db.habilidade(c.req.param('id')), ws)
    if (h.estado !== 'proposta') throw new ErroPedido(409, 'Esta habilidade já está ativa.')
    const nova = db.ativaHabilidade(h.id)
    db.registra({
      workspaceId: ws.id,
      tipo: 'habilidade.ativada',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Ativou a habilidade /${h.nome} (versão ${h.versao ?? 1})`,
      dados: { habilidadeId: h.id },
    })
    if (nova) avisa(ws.id, { tipo: 'habilidade', habilidade: nova })
    return c.json(nova)
  })

  // ---- wiki

  const esquemaPagina = z.object({
    titulo: z.string().trim().min(1).max(120),
    corpo: z.string().max(60_000).default(''),
    slug: z
      .string()
      .trim()
      .max(60)
      .transform((s) => nomeDeSlug(s))
      .optional(),
    fixada: z.boolean().optional(),
    tipo: z.string().trim().min(1).max(40).optional(),
    resumo: z.string().trim().max(200).optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
    setorId: z.string().nullable().optional(),
    estado: z.enum(['ativa', 'arquivada']).optional(),
  })

  /** Nota que uma pessoa escreve também não leva segredo: avisa o que tirar. */
  const confereNota = (
    ws: Workspace,
    b: { titulo?: string | undefined; resumo?: string | undefined; corpo?: string | undefined },
  ) => {
    const motivos = confereSensivel(
      [b.titulo, b.resumo, b.corpo].filter(Boolean).join('\n'),
      ws.ajustes.cerebro.nuncaGuardar,
    )
    if (motivos.length) throw new ErroPedido(400, `Não dá para guardar: ${motivos.join('; ')}.`)
  }

  w.get('/wiki', (c) => c.json(notasDoEscopo(c, db.paginas(c.get('workspace').id))))

  /** Busca do cérebro (a mesma dos agentes), com as sugeridas para quem revisa. */
  w.get('/cerebro/busca', (c) => {
    const ws = c.get('workspace')
    const q = (c.req.query('q') ?? '').slice(0, 200)
    const tipo = c.req.query('tipo')
    const achadas = db.buscaCerebro(ws.id, q, {
      ...(tipo ? { tipo } : {}),
      limite: 30,
      estados: ['ativa', 'sugerida'],
    })
    const visiveis = new Set(
      notasDoEscopo(
        c,
        achadas.map((x) => x.nota),
      ).map((n) => n.id),
    )
    return c.json(
      achadas.filter((x) => visiveis.has(x.nota.id)).map(({ nota, trecho }) => ({ id: nota.id, trecho })),
    )
  })

  w.get('/cerebro/saude', (c) => {
    const ws = c.get('workspace')
    return c.json(saudeDo(db.paginas(ws.id), ws.ajustes.cerebro))
  })

  /** Aceita ou descarta o que um agente sugeriu (nota nova ou mudança numa nota). */
  w.post('/wiki/:id/revisao', async (c) => {
    exige(c, 'memoria.revisar')
    const ws = c.get('workspace')
    const p = doWs(db.pagina(c.req.param('id')), ws)
    const b = await corpo(c, z.object({ acao: z.enum(['aceitar', 'descartar']) }))
    const quem = { editorTipo: 'pessoa' as const, editorId: c.get('pessoa').id }
    let nova: typeof p | null = p
    if (p.estado === 'sugerida') {
      if (b.acao === 'aceitar')
        nova = db.atualizaPagina(p.id, { estado: 'ativa', revisadaEm: Date.now(), ...quem })
      else {
        db.apagaPagina(p.id)
        nova = null
      }
    } else if (p.proposta) {
      nova =
        b.acao === 'aceitar'
          ? db.atualizaPagina(p.id, {
              titulo: p.proposta.titulo,
              resumo: p.proposta.resumo,
              corpo: p.proposta.corpo,
              proposta: null,
              ...quem,
            })
          : db.atualizaPagina(p.id, { proposta: null, revisadaEm: p.revisadaEm, ...quem })
    } else throw new ErroPedido(409, 'Não há nada para revisar nesta nota.')
    db.registra({
      workspaceId: ws.id,
      tipo: b.acao === 'aceitar' ? 'cerebro.aceito' : 'cerebro.descartado',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `${b.acao === 'aceitar' ? 'Aceitou' : 'Descartou'} a sugestão em "${p.titulo}"`,
      dados: { paginaId: p.id },
    })
    avisa(ws.id, nova ? { tipo: 'pagina', pagina: nova } : { tipo: 'pagina', pagina: p, removida: true })
    return c.json(nova ?? { ok: true })
  })

  /** "Ainda vale": confirma a nota sem mudar o texto (zera o aviso de revisão). */
  w.post('/wiki/:id/confirmar', (c) => {
    exige(c, 'wiki.editar')
    const ws = c.get('workspace')
    const p = doWs(db.pagina(c.req.param('id')), ws)
    const nova = db.atualizaPagina(p.id, {
      revisadaEm: Date.now(),
      editorTipo: p.editorTipo,
      editorId: p.editorId,
    })
    if (nova) avisa(ws.id, { tipo: 'pagina', pagina: nova })
    return c.json(nova)
  })

  /** O cérebro em Markdown com frontmatter (abre no Obsidian), mais as regras. */
  w.get('/cerebro/exportar', (c) => {
    const ws = c.get('workspace')
    const r = ws.ajustes.cerebro
    return c.json({
      regras: r,
      arquivos: db
        .paginas(ws.id)
        .filter((n) => n.estado !== 'sugerida')
        .map((n) => paraMarkdown(n, r)),
    })
  })

  /** Traz notas em Markdown (de um vault do Obsidian ou de outro broto): cria ou atualiza pelo endereço. */
  w.post('/cerebro/importar', async (c) => {
    exige(c, 'wiki.editar')
    const ws = c.get('workspace')
    const p = c.get('pessoa')
    const b = await corpo(
      c,
      z.object({
        arquivos: z
          .array(z.object({ caminho: z.string().max(400), conteudo: z.string().max(200_000) }))
          .max(2000),
      }),
    )
    let criadas = 0
    let atualizadas = 0
    const recusadas: { caminho: string; motivo: string }[] = []
    for (const a of b.arquivos) {
      if (!/\.md$/i.test(a.caminho)) continue
      const n = deMarkdown(a.caminho, a.conteudo, ws.ajustes.cerebro)
      const motivos = confereSensivel(`${n.titulo}\n${n.resumo}\n${n.corpo}`, ws.ajustes.cerebro.nuncaGuardar)
      if (motivos.length) {
        recusadas.push({ caminho: a.caminho, motivo: motivos.join('; ') })
        continue
      }
      const existe = db.paginaPorSlug(ws.id, n.slug)
      const dados = {
        titulo: n.titulo.slice(0, 120),
        resumo: n.resumo.slice(0, 200),
        corpo: n.corpo.slice(0, 60_000),
        tipo: n.tipo,
        tags: n.tags.slice(0, 20),
      }
      if (existe) {
        db.atualizaPagina(existe.id, { ...dados, editorTipo: 'pessoa', editorId: p.id })
        atualizadas++
      } else {
        db.criaPagina({ workspaceId: ws.id, slug: n.slug, ...dados, autorTipo: 'pessoa', autorId: p.id })
        criadas++
      }
    }
    db.registra({
      workspaceId: ws.id,
      tipo: 'cerebro.importado',
      atorTipo: 'pessoa',
      atorId: p.id,
      resumo: `Importou ${criadas + atualizadas} notas para o cérebro`,
      dados: { criadas, atualizadas, recusadas: recusadas.length },
    })
    for (const n of db.paginas(ws.id)) avisa(ws.id, { tipo: 'pagina', pagina: n })
    return c.json({ criadas, atualizadas, recusadas })
  })

  w.get('/wiki/:id', (c) => c.json(doWs(db.pagina(c.req.param('id')), c.get('workspace'))))

  w.post('/wiki', async (c) => {
    exige(c, 'wiki.editar')
    const ws = c.get('workspace')
    const b = await corpo(c, esquemaPagina)
    const base = b.slug || nomeDeSlug(b.titulo) || 'pagina'
    if (b.slug && db.paginaPorSlug(ws.id, b.slug)) throw new ErroPedido(409, `Já existe a página ${b.slug}.`)
    confereNota(ws, b)
    if (b.setorId) doWs(db.setor(b.setorId), ws)
    const p = db.criaPagina({
      workspaceId: ws.id,
      slug: slugLivre(db, ws.id, base),
      titulo: b.titulo,
      corpo: b.corpo,
      tipo: b.tipo ?? 'nota',
      resumo: b.resumo ?? '',
      tags: b.tags ?? [],
      setorId: b.setorId ?? null,
      autorTipo: 'pessoa',
      autorId: c.get('pessoa').id,
    })
    db.registra({
      workspaceId: ws.id,
      tipo: 'wiki.criada',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Criou a página ${p.titulo} na wiki`,
      dados: { paginaId: p.id },
    })
    avisa(ws.id, { tipo: 'pagina', pagina: p })
    return c.json(p, 201)
  })

  w.patch('/wiki/:id', async (c) => {
    exige(c, 'wiki.editar')
    const ws = c.get('workspace')
    const p = doWs(db.pagina(c.req.param('id')), ws)
    const b = await corpo(c, esquemaPagina.partial())
    if (b.slug !== undefined && !b.slug) throw new ErroPedido(400, 'Endereço inválido.')
    if (b.slug && b.slug !== p.slug && db.paginaPorSlug(ws.id, b.slug))
      throw new ErroPedido(409, `Já existe a página ${b.slug}.`)
    confereNota(ws, b)
    if (b.setorId) doWs(db.setor(b.setorId), ws)
    const nova = db.atualizaPagina(p.id, {
      ...b,
      editorTipo: 'pessoa',
      editorId: c.get('pessoa').id,
    })
    if (nova) avisa(ws.id, { tipo: 'pagina', pagina: nova })
    return c.json(nova)
  })

  w.delete('/wiki/:id', (c) => {
    exige(c, 'wiki.editar')
    const ws = c.get('workspace')
    const p = doWs(db.pagina(c.req.param('id')), ws)
    db.apagaPagina(p.id)
    db.registra({
      workspaceId: ws.id,
      tipo: 'wiki.apagada',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Apagou a página ${p.titulo} da wiki`,
      dados: { paginaId: p.id },
    })
    avisa(ws.id, { tipo: 'pagina', pagina: p, removida: true })
    return c.json({ ok: true })
  })

  // ---- máquinas

  const comandoMaquina = (token: string) =>
    `curl -fsSL ${cfg.PUBLIC_URL.replace(/\/$/, '')}/api/maquina/instalar.sh | sh -s -- --token ${token}`

  const nuvens = d.nuvens ?? criaNuvens()
  const chaveDaNuvem = async (ws: Id, n: ProvedorNuvem) => {
    const it = db.itemCofrePorNome(ws, n.chave)
    const v = it && db.valorCofre(it.id)
    return v ? await cifra.decifra(v) : null
  }

  w.get('/nuvens', (c) => {
    const ws = c.get('workspace')
    return c.json({
      publico: !/^https?:\/\/(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(cfg.PUBLIC_URL),
      provedores: nuvens.map(({ id, nome, chave, regioes, tamanhos }) => ({
        id,
        nome,
        chave,
        regioes,
        tamanhos,
        temChave: Boolean(db.itemCofrePorNome(ws.id, chave)),
      })),
    })
  })

  // o preço de cada tamanho, pelo provedor, com a chave do cofre (guardado por uma hora)
  const precosDaNuvem = new Map<string, { em: number; precos: Record<string, number> }>()
  w.get('/nuvens/:id/precos', async (c) => {
    const ws = c.get('workspace')
    const n = nuvens.find((x) => x.id === c.req.param('id'))
    if (!n) throw new ErroPedido(404, 'Provedor desconhecido.')
    const chave = `${ws.id}:${n.id}`
    const guardado = precosDaNuvem.get(chave)
    if (guardado && Date.now() - guardado.em < 3_600_000) return c.json(guardado.precos)
    const token = await chaveDaNuvem(ws.id, n)
    if (!token) return c.json({})
    try {
      const todos = await n.precos(token)
      const precos = Object.fromEntries(
        n.tamanhos.flatMap((t) => (Number.isFinite(todos[t.id]) ? [[t.id, todos[t.id] as number]] : [])),
      )
      precosDaNuvem.set(chave, { em: Date.now(), precos })
      return c.json(precos)
    } catch {
      // sem preço, a tela segue sem ele
      return c.json({})
    }
  })

  /** Espera a VPS ganhar um IP público (uns minutos) e anota na máquina. */
  const esperaIp = async (ws: Id, maquinaId: Id, n: ProvedorNuvem, token: string, idExterno: string) => {
    for (let i = 0; i < 30; i++) {
      await Bun.sleep(i === 0 ? 5_000 : 10_000)
      const m = db.maquina(maquinaId)
      if (!m?.nuvem) return
      const ip = await n.ip(token, idExterno).catch(() => null)
      if (ip) {
        const nova = db.atualizaMaquina(m.id, { nuvem: { ...m.nuvem, ip } })
        if (nova) avisa(ws, { tipo: 'maquina', maquina: nova })
        // com IP, a VPS ainda instala e se conecta: sem sinal em 10 minutos, a tela diz o que houve
        for (let j = 0; j < 30; j++) {
          await Bun.sleep(20_000)
          const agora = db.maquina(maquinaId)
          if (!agora || agora.estado !== 'nova') return
        }
        return falhouNaNuvem(
          ws,
          maquinaId,
          `A VPS ligou (${ip}), mas a máquina não se conectou em 10 minutos. Ela precisa alcançar este servidor pelo endereço público dele; confira o firewall, ou remova e crie de novo.`,
        )
      }
    }
    falhouNaNuvem(
      ws,
      maquinaId,
      'A VPS não ficou pronta em 5 minutos. Confira no painel do provedor; se ela não aparecer lá, remova e crie de novo.',
    )
  }
  /** A VPS não chegou ao fim: a máquina sai de "criando" e mostra o porquê. */
  const falhouNaNuvem = (ws: Id, maquinaId: Id, erro: string) => {
    const m = db.maquina(maquinaId)
    if (!m || m.estado !== 'nova') return
    const nova = db.atualizaMaquina(m.id, { estado: 'erro', erro })
    if (nova) avisa(ws, { tipo: 'maquina', maquina: nova })
  }

  w.get('/maquinas', (c) => c.json(db.maquinas(c.get('workspace').id)))

  w.post('/maquinas', async (c) => {
    exige(c, 'maquinas.gerenciar')
    const ws = c.get('workspace')
    const b = await corpo(
      c,
      z.object({
        nome: z.string().trim().min(1).max(60),
        tipo: z.enum(['servidor', 'docker', 'conectada', 'nuvem']),
        provedor: z.enum(['digitalocean', 'hetzner']).optional(),
        regiao: z.string().max(20).optional(),
        tamanho: z.string().max(40).optional(),
      }),
    )
    const nuvem = b.tipo === 'nuvem' ? nuvens.find((n) => n.id === b.provedor) : undefined
    let chaveNuvem: string | null = null
    if (b.tipo === 'nuvem') {
      if (!nuvem) throw new ErroPedido(400, 'Escolha o provedor de nuvem.')
      if (/^https?:\/\/(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(cfg.PUBLIC_URL))
        throw new ErroPedido(
          400,
          'A máquina na nuvem precisa chegar até este servidor: defina PUBLIC_URL com um endereço público.',
        )
      chaveNuvem = await chaveDaNuvem(ws.id, nuvem)
      if (!chaveNuvem) throw new ErroPedido(400, `Guarde a chave da API em ${nuvem.chave} no cofre antes.`)
    }
    const token = novoToken()
    const m = db.criaMaquina({ workspaceId: ws.id, nome: b.nome, tipo: b.tipo }, hashToken(token))
    try {
      if (nuvem && chaveNuvem) {
        const regiao = b.regiao ?? nuvem.regioes[0]?.id ?? ''
        const tamanho = b.tamanho ?? nuvem.tamanhos[0]?.id ?? ''
        const { idExterno } = await nuvem.cria(chaveNuvem, {
          nome: nomeDeHost(b.nome, m.id),
          regiao,
          tamanho,
          inicio: inicioDaVps(cfg.PUBLIC_URL.replace(/\/$/, ''), token),
        })
        const nova = db.atualizaMaquina(m.id, {
          nuvem: { provedor: nuvem.id, idExterno, regiao, tamanho, ip: null },
        })
        if (nova) Object.assign(m, nova)
        void esperaIp(ws.id, m.id, nuvem, chaveNuvem, idExterno)
      } else if (b.tipo === 'servidor') {
        db.guardaSegredo(ws.id, `maquina:${m.id}`, await cifra.cifra(token))
        maquinas.ligaNoServidor(m, token)
      } else if (b.tipo === 'docker') await maquinas.ligaNoDocker(m, token)
    } catch (e) {
      db.apagaMaquina(m.id)
      throw new ErroPedido(400, (e as Error).message)
    }
    db.registra({
      workspaceId: ws.id,
      tipo: 'maquina.criada',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Criou a máquina ${m.nome}`,
      dados: { maquinaId: m.id, tipo: m.tipo },
    })
    avisa(ws.id, { tipo: 'maquina', maquina: m })
    // a máquina conectada recebe o token uma vez só, no comando para instalar
    return c.json(
      { maquina: m, ...(b.tipo === 'conectada' ? { token, comando: comandoMaquina(token) } : {}) },
      201,
    )
  })

  w.post('/maquinas/:id/token', async (c) => {
    exige(c, 'maquinas.gerenciar')
    const ws = c.get('workspace')
    const m = doWs(db.maquina(c.req.param('id')), ws)
    if (m.tipo !== 'conectada') throw new ErroPedido(400, 'Só máquinas conectadas trocam de token.')
    const token = novoToken()
    maquinas.remove(m)
    db.atualizaMaquina(m.id, { tokenHash: hashToken(token), estado: 'nova' })
    return c.json({ token, comando: comandoMaquina(token) })
  })

  w.patch('/maquinas/:id', async (c) => {
    exige(c, 'maquinas.gerenciar')
    const ws = c.get('workspace')
    const m = doWs(db.maquina(c.req.param('id')), ws)
    const b = await corpo(c, z.object({ nome: z.string().trim().min(1).max(60) }))
    const nova = db.atualizaMaquina(m.id, b)
    if (b.nome !== m.nome)
      registraMudancaDaTela(c, {
        alvoTipo: 'maquina',
        alvoId: m.id,
        alvoNome: m.nome,
        acao: 'alterar',
        antes: { nome: m.nome },
        depois: { nome: b.nome },
      })
    if (nova) avisa(ws.id, { tipo: 'maquina', maquina: nova })
    return c.json(nova)
  })

  w.delete('/maquinas/:id', async (c) => {
    exige(c, 'maquinas.gerenciar')
    const ws = c.get('workspace')
    const m = doWs(db.maquina(c.req.param('id')), ws)
    if (m.nuvem) {
      // apaga a VPS primeiro: se o provedor recusar, a máquina continua aqui para tentar de novo
      const n = nuvens.find((x) => x.id === m.nuvem?.provedor)
      const chave = n && (await chaveDaNuvem(ws.id, n))
      if (n && chave)
        await n.apaga(chave, m.nuvem.idExterno).catch((e) => {
          throw new ErroPedido(409, `Não consegui apagar a VPS: ${(e as Error).message}`)
        })
    }
    maquinas.remove(m)
    const usam = db.agentes(ws.id).filter((a) => a.maquinaId === m.id)
    db.apagaMaquina(m.id)
    // a máquina do time saiu: os agentes sem máquina própria ficam só com a pasta (ADR 0059)
    if (db.workspace(ws.id)?.ajustes.maquinaPadraoId === m.id) {
      db.atualizaWorkspace(ws.id, { ajustes: { maquinaPadraoId: null } })
      avisa(ws.id, { tipo: 'workspace' })
    }
    db.apagaSegredo(ws.id, `maquina:${m.id}`)
    registraMudancaDaTela(c, {
      alvoTipo: 'maquina',
      alvoId: m.id,
      alvoNome: m.nome,
      acao: 'apagar',
      antes: { nome: m.nome, tipo: m.tipo, agentes: usam.map((a) => a.id) },
      depois: { apagada: true },
    })
    for (const a of usam) {
      const x = db.agente(a.id)
      if (x) avisa(ws.id, { tipo: 'agente', agente: x })
    }
    avisa(ws.id, { tipo: 'maquina', maquina: m, removida: true })
    return c.json({ ok: true })
  })

  /** Uma foto da tela do agente, para a miniatura (quem quiser ao vivo abre o VNC). */
  /** Saúde agora (carga, memória, disco), direto da máquina. */
  w.get('/maquinas/:id/saude', async (c) => {
    const m = doWs(db.maquina(c.req.param('id')), c.get('workspace'))
    if (!maquinas.ligada(m.id)) throw new ErroPedido(409, 'A máquina está desligada.')
    return c.json(await maquinas.pede<RespostaSaude>(m.id, { tipo: 'saude' }, 10_000))
  })

  w.post('/maquinas/:id/reiniciar', async (c) => {
    exige(c, 'maquinas.gerenciar')
    const ws = c.get('workspace')
    const m = doWs(db.maquina(c.req.param('id')), ws)
    if (!maquinas.ligada(m.id)) throw new ErroPedido(409, 'A máquina está desligada.')
    await maquinas.pede(m.id, { tipo: 'reinicia' }, 10_000)
    db.registra({
      workspaceId: ws.id,
      tipo: 'maquina.reiniciada',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Reiniciou ${m.nome}`,
      dados: { maquinaId: m.id },
    })
    return c.json({ ok: true })
  })

  /** O registro: quando ligou e desligou, e as últimas ações dos agentes nela. */
  w.get('/maquinas/:id/registro', (c) => {
    const ws = c.get('workspace')
    const m = doWs(db.maquina(c.req.param('id')), ws)
    return c.json({
      eventos: db.eventos(ws.id, 50, { tipo: 'maquina.', dado: ['maquinaId', m.id] }),
      ordens: maquinas.registro(m.id).slice(0, 100),
    })
  })

  w.get('/maquinas/:id/tela/:agente/foto', async (c) => {
    const ws = c.get('workspace')
    const m = doWs(db.maquina(c.req.param('id')), ws)
    const a = doWs(db.agente(c.req.param('agente')), ws)
    if (!visao(c).ve(a.id)) throw new ErroPedido(404, 'Não encontrado.')
    if (!maquinas.ligada(m.id)) throw new ErroPedido(409, 'A máquina está desligada.')
    const t = await maquinas.tela(m.id, a.id).catch((e) => {
      throw new ErroPedido(409, (e as Error).message)
    })
    return new Response(Buffer.from(t.png, 'base64'), {
      headers: { 'content-type': 'image/png', 'cache-control': 'no-store' },
    })
  })

  /**
   * Miniatura leve (JPEG reduzido) da tela já ligada. Tela desligada ou máquina fora: 204, e a
   * página mostra a área de trabalho em repouso. Nunca liga a tela só para a miniatura.
   */
  w.get('/maquinas/:id/tela/:agente/miniatura', async (c) => {
    const ws = c.get('workspace')
    const m = doWs(db.maquina(c.req.param('id')), ws)
    const a = doWs(db.agente(c.req.param('agente')), ws)
    if (!visao(c).ve(a.id)) throw new ErroPedido(404, 'Não encontrado.')
    if (!maquinas.ligada(m.id)) return c.body(null, 204)
    const largura = Math.min(960, Math.max(160, Number(c.req.query('largura')) || 480))
    const t = await maquinas.miniatura(m.id, a.id, largura).catch(() => null)
    if (!t) return c.body(null, 204)
    return new Response(Buffer.from(t.jpg, 'base64'), {
      headers: { 'content-type': 'image/jpeg', 'cache-control': 'no-store' },
    })
  })

  w.get('/maquinas/:id/tela/:agente', (c) => {
    const ws = c.get('workspace')
    const m = doWs(db.maquina(c.req.param('id')), ws)
    const a = doWs(db.agente(c.req.param('agente')), ws)
    if (!visao(c).ve(a.id)) throw new ErroPedido(404, 'Não encontrado.')
    return c.json(maquinas.estadoTela(m.id, a.id))
  })

  /** Quem está usando a tela do agente. O título da conversa só vai para quem participa dela. */
  w.get('/maquinas/:id/tela/:agente/uso', async (c) => {
    const ws = c.get('workspace')
    const eu = c.get('pessoa')
    const m = doWs(db.maquina(c.req.param('id')), ws)
    const a = doWs(db.agente(c.req.param('agente')), ws)
    if (!visao(c).ve(a.id)) throw new ErroPedido(404, 'Não encontrado.')
    const JANELA = 120_000
    const vazio = { agora: Date.now(), janelaMs: JANELA, atual: null, ultimo: null, recentes: [] }
    if (!maquinas.ligada(m.id)) return c.json(vazio)
    const uso = await maquinas.usoDaTela(m.id, a.id).catch(() => null)
    if (!uso) return c.json(vazio)
    const agora = Date.now()
    const visto = (u: { conversaId: string | null; agenteId: string; em: number; acoes: number }) => {
      const conv = u.conversaId ? db.conversa(u.conversaId) : null
      const pode =
        conv &&
        conv.workspaceId === ws.id &&
        db.participantes(conv.id).some((x) => x.tipo === 'pessoa' && x.id === eu.id)
      return {
        conversaId: pode ? u.conversaId : null,
        ...(pode && conv ? { conversaTitulo: conv.nome } : {}),
        agenteId: u.agenteId,
        em: u.em,
        acoes: u.acoes,
      }
    }
    const recentes = uso.recentes.filter((u) => agora - u.em <= JANELA).map(visto)
    return c.json({
      agora,
      janelaMs: JANELA,
      atual: recentes[0] ?? null,
      ultimo: uso.ultimo ? visto(uso.ultimo) : null,
      recentes,
    })
  })

  // ---- cofre: logins e chaves que os agentes usam sem ver

  const esquemaCofre = z.object({
    tipo: z.enum(['login', 'chave']),
    nome: z.string().trim().min(1).max(80),
    site: z.string().trim().max(400).default(''),
    usuario: z.string().trim().max(200).default(''),
    descricao: z.string().trim().max(300).default(''),
    valor: z.string().min(1).max(20_000),
    agentes: z.array(z.string()).nullable().default(null),
    expiraEm: z.number().int().positive().nullable().default(null),
  })

  w.get('/cofre', (c) => c.json(db.cofre(c.get('workspace').id)))

  w.post('/cofre', async (c) => {
    exige(c, 'cofre.gerenciar')
    const ws = c.get('workspace')
    const b = await corpo(c, esquemaCofre)
    if (b.tipo === 'chave' && !/^[A-Z][A-Z0-9_]{0,63}$/.test(b.nome))
      throw new ErroPedido(400, 'O nome de uma chave vai em maiúsculas, como GITHUB_TOKEN.')
    if (db.itemCofrePorNome(ws.id, b.nome)) throw new ErroPedido(409, `Já existe ${b.nome} no cofre.`)
    const { valor, ...resto } = b
    const it = db.criaItemCofre(
      { workspaceId: ws.id, ...resto, criadoPor: c.get('pessoa').id },
      await cifra.cifra(valor),
    )
    db.registra({
      workspaceId: ws.id,
      tipo: 'cofre.criado',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Guardou ${it.nome} no cofre`,
      dados: { itemId: it.id },
    })
    avisa(ws.id, { tipo: 'cofre', item: it })
    return c.json(it, 201)
  })

  w.patch('/cofre/:id', async (c) => {
    exige(c, 'cofre.gerenciar')
    const ws = c.get('workspace')
    const it = doWs(db.itemCofre(c.req.param('id')), ws)
    const b = await corpo(c, esquemaCofre.omit({ tipo: true }).partial())
    // os padrões do esquema não podem sobrescrever o que não veio
    const enviado = (await c.req.json().catch(() => ({}))) as Record<string, unknown>
    const { valor, ...resto } = Object.fromEntries(
      Object.entries(b).filter(([k]) => k in enviado),
    ) as typeof b
    for (const id of resto.agentes ?? []) doWs(db.agente(id), ws)
    const novo = db.atualizaItemCofre(it.id, {
      ...resto,
      ...(valor ? { valorCifrado: await cifra.cifra(valor) } : {}),
    })
    // o valor fica só na auditoria: o histórico guarda o que dá para ver e voltar
    const visiveis = Object.keys(resto)
    if (visiveis.length)
      registraMudancaDaTela(c, {
        alvoTipo: 'cofre',
        alvoId: it.id,
        alvoNome: it.nome,
        acao: 'alterar',
        antes: Object.fromEntries(visiveis.map((k) => [k, it[k as keyof typeof it]])),
        depois: resto as Record<string, unknown>,
      })
    db.registra({
      workspaceId: ws.id,
      tipo: 'cofre.alterado',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: valor ? `Trocou o valor de ${it.nome}` : `Mudou ${Object.keys(resto).join(', ')} de ${it.nome}`,
      dados: { itemId: it.id },
    })
    if (novo) avisa(ws.id, { tipo: 'cofre', item: novo })
    return c.json(novo)
  })

  /** Quem guardou, trocou e usou este item. */
  w.get('/cofre/:id/historico', (c) => {
    const ws = c.get('workspace')
    const it = doWs(db.itemCofre(c.req.param('id')), ws)
    return c.json(db.eventos(ws.id, 100, { tipo: 'cofre.', dado: ['itemId', it.id] }))
  })

  w.delete('/cofre/:id', (c) => {
    exige(c, 'cofre.gerenciar')
    const ws = c.get('workspace')
    const it = doWs(db.itemCofre(c.req.param('id')), ws)
    db.apagaItemCofre(it.id)
    registraMudancaDaTela(c, {
      alvoTipo: 'cofre',
      alvoId: it.id,
      alvoNome: it.nome,
      acao: 'apagar',
      antes: { tipo: it.tipo, nome: it.nome, site: it.site, usuario: it.usuario, descricao: it.descricao },
      depois: { apagado: true },
    })
    db.registra({
      workspaceId: ws.id,
      tipo: 'cofre.apagado',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Tirou ${it.nome} do cofre`,
      dados: { itemId: it.id },
    })
    avisa(ws.id, { tipo: 'cofre', item: it, removido: true })
    return c.json({ ok: true })
  })

  // ---- contas de IA (ADR 0028): várias por pessoa; a credencial vai para o cofre de segredos e nunca volta

  const PROVEDORES_CONTA = ['anthropic', 'openai', 'ollama', 'claude-code'] as const
  const nomeSegredoConta = (id: Id) => `conta-ia:${id}`
  /** quanto tempo uma conta removida pode voltar antes de a credencial ser apagada de vez */
  const VOLTA_CONTA_MS = 10 * 60_000
  const purgaContas = () => {
    for (const velha of db.purgaContasIaRemovidas(Date.now() - VOLTA_CONTA_MS)) {
      db.apagaSegredo(velha.workspaceId, nomeSegredoConta(velha.id))
      // conta de login: sai do login do `claude` e apaga a pasta dela
      if (velha.provedor === 'claude-code') void loginsClaude.remove(pastaDaConta(cfg.DATA_DIR, velha.id))
    }
  }
  /**
   * Conta compatível com OpenAI salva antes da regra de endereço (#1017): se o endereço hoje seria
   * recusado, ela para com um motivo em português e o aviso aparece na tela de IA (#1019). Se a
   * regra afrouxar (rede privada liberada pelo admin), ela volta sozinha. Só mexe nas contas que
   * nós mesmos paramos (pelo texto do motivo): conta parada por outro motivo fica como está.
   */
  const confereEnderecosContasIa = (ws: Id) => {
    for (const conta of db.contasIa(ws)) {
      if (conta.provedor !== 'openai' || !conta.enderecoBase || conta.estado === 'desativada') continue
      const recusa = recusaEnderecoNuvem(conta.enderecoBase, { redePrivada: cfg.CONTAS_IA_REDE_PRIVADA })
      const nossa = conta.estado === 'invalida' && conta.motivo === MOTIVO_ENDERECO_CONTA
      if (recusa && conta.estado !== 'invalida') {
        db.atualizaContaIa(conta.id, { estado: 'invalida', limiteAte: null, motivo: MOTIVO_ENDERECO_CONTA })
        db.registra({
          workspaceId: ws,
          tipo: 'conta_ia.endereco_recusado',
          atorTipo: 'sistema',
          atorId: null,
          resumo: `A conta de IA ${conta.apelido} parou: o endereço dela não é aceito mais`,
          dados: { contaId: conta.id },
        })
        avisa(ws, { tipo: 'contas_ia', workspaceId: ws })
      } else if (!recusa && nossa) {
        db.atualizaContaIa(conta.id, { estado: 'ativa', motivo: null })
        avisa(ws, { tipo: 'contas_ia', workspaceId: ws })
      }
    }
  }
  /** a última conferência do login de cada conta Claude (a conferência roda o `claude`, então no máximo a cada 10 min) */
  const conferidaEm = new Map<Id, number>()
  const confereLogins = (ws: Id) => {
    for (const conta of db.contasIa(ws)) {
      if (conta.provedor !== 'claude-code' || conta.estado === 'desativada') continue
      if (Date.now() - (conferidaEm.get(conta.id) ?? 0) < 10 * 60_000) continue
      conferidaEm.set(conta.id, Date.now())
      void loginsClaude.status(pastaDaConta(cfg.DATA_DIR, conta.id)).then((st) => {
        if (st.incerto) return
        const atual = db.contaIa(conta.id)
        if (!atual || atual.removidaEm) return
        if (!st.logado && atual.estado !== 'invalida')
          db.atualizaContaIa(conta.id, { estado: 'invalida', limiteAte: null, motivo: st.motivo ?? null })
        else if (st.logado && atual.estado === 'invalida') db.atualizaContaIa(conta.id, { estado: 'ativa' })
        else return
        avisa(ws, { tipo: 'contas_ia', workspaceId: ws })
      })
    }
  }
  // a credencial de uma conta removida não pode esperar alguém abrir a lista: o servidor limpa sozinho
  setInterval(purgaContas, 60_000).unref()
  // gravação vencida (24 horas, ADR 0031) some do disco mesmo que ninguém a leia
  setInterval(() => db.expiraGravacoes(), 60_000).unref()
  /** só mostra os 4 últimos caracteres quando a chave é longa o bastante para não vazar demais */
  const ultimos4De = (credencial?: string) =>
    credencial && credencial.length >= 12 ? credencial.slice(-4) : ''
  const exigeVagaConta = (workspaceId: Id) => {
    if (db.contasIa(workspaceId).length >= cfg.MAX_CONTAS_IA)
      throw new ErroPedido(
        409,
        `Cada espaço pode ter até ${cfg.MAX_CONTAS_IA} contas de IA. Remova alguma antes de adicionar outra.`,
      )
  }
  const eventoConta = (c: Context<{ Variables: Vars }>, tipo: string, resumo: string, contaId: Id) =>
    db.registra({
      workspaceId: c.get('workspace').id,
      tipo,
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo,
      dados: { contaId },
    })
  const esquemaConta = z.object({
    provedor: z.enum(PROVEDORES_CONTA),
    apelido: z.string().trim().min(1).max(80),
    email: z.string().trim().max(200).default(''),
    plano: z.string().trim().max(80).default(''),
    credencial: z.string().trim().min(1).max(20_000).optional(),
    /** só conta local (ollama): runtime, endereço compatível com OpenAI e modelo padrão */
    runtime: z.enum(['ollama', 'lmstudio', 'outro']).optional(),
    enderecoBase: z.string().trim().max(500).optional(),
    modelo: z.string().trim().max(120).optional(),
  })
  /** recusa o endereço de uma conta local fora da regra (loopback; rede privada só com opção) */
  const recusaEndereco = (v: string) => recusaEnderecoLocal(v, { redePrivada: cfg.CONTAS_IA_REDE_PRIVADA })

  w.get('/contas-ia', (c) => {
    exige(c, 'chaves.ia')
    purgaContas()
    confereLogins(c.get('workspace').id)
    confereEnderecosContasIa(c.get('workspace').id)
    return c.json(db.contasIa(c.get('workspace').id))
  })

  // ---- contas Claude por login (ADR 0053): o login é o do próprio `claude`, na página da Anthropic

  /** Começa a entrada de uma conta Claude nova ou de uma que precisa entrar de novo. */
  w.post('/contas-ia/claude/entrar', async (c) => {
    exige(c, 'chaves.ia')
    const ws = c.get('workspace')
    const b = await corpo(c, z.object({ contaId: z.string().max(80).optional() }))
    if (b.contaId) {
      const conta = doWs(db.contaIa(b.contaId), ws)
      if (conta.removidaEm || conta.provedor !== 'claude-code') throw new ErroPedido(404, 'Não encontrado.')
    } else exigeVagaConta(ws.id)
    try {
      const e = await loginsClaude.comeca(ws.id, c.get('pessoa').id, b.contaId ?? null)
      return c.json({ id: e.id, url: e.url, estado: e.estado }, 201)
    } catch (erro) {
      throw new ErroPedido(409, (erro as Error).message)
    }
  })

  /** A entrada de quem pede, neste workspace (outra pessoa não vê nem continua a entrada de ninguém). */
  const entradaDe = (c: Context<{ Variables: Vars }>) => {
    const e = loginsClaude.entrada(c.req.param('entrada') ?? '')
    if (!e || e.workspaceId !== c.get('workspace').id || e.pessoaId !== c.get('pessoa').id)
      throw new ErroPedido(404, 'Essa entrada não existe mais. Comece de novo.')
    return e
  }

  w.get('/contas-ia/claude/entradas/:entrada', (c) => {
    exige(c, 'chaves.ia')
    const e = entradaDe(c)
    return c.json({ id: e.id, url: e.url, estado: e.estado, erro: e.erro ?? null })
  })

  w.delete('/contas-ia/claude/entradas/:entrada', (c) => {
    exige(c, 'chaves.ia')
    loginsClaude.cancela(entradaDe(c).id)
    return c.json({ ok: true })
  })

  /** O código da página da Anthropic: vai direto para o `claude` e não fica em lugar nenhum. */
  w.post('/contas-ia/claude/entradas/:entrada/codigo', async (c) => {
    exige(c, 'chaves.ia')
    const ws = c.get('workspace')
    const e = entradaDe(c)
    const b = await corpo(
      c,
      z.object({ codigo: z.string().min(1).max(2000), apelido: z.string().trim().min(1).max(80).optional() }),
    )
    let feita: Entrada
    try {
      feita = await loginsClaude.codigo(e.id, b.codigo)
    } catch (erro) {
      throw new ErroPedido(400, (erro as Error).message)
    }
    if (feita.estado !== 'pronta' || !feita.status)
      throw new ErroPedido(400, feita.erro ?? 'A entrada falhou.')
    const email = feita.status.email ?? ''
    // a mesma conta Claude duas vezes não soma limite: recusa e desfaz a entrada
    const repetida = email
      ? db
          .contasIa(ws.id)
          .find(
            (x) =>
              x.provedor === 'claude-code' &&
              x.id !== feita.contaId &&
              x.email.toLowerCase() === email.toLowerCase(),
          )
      : undefined
    if (repetida) {
      if (!feita.contaId) await loginsClaude.remove(feita.pasta)
      loginsClaude.fecha(e.id)
      throw new ErroPedido(409, `Essa conta Claude já está conectada como ${repetida.apelido}.`)
    }
    let conta: ContaIa
    if (feita.contaId) {
      conta = db.atualizaContaIa(feita.contaId, {
        estado: 'ativa',
        limiteAte: null,
        ...(email ? { email } : {}),
        ...(feita.status.plano ? { plano: feita.status.plano } : {}),
      }) as ContaIa
      eventoConta(c, 'conta_ia.entrou', `Entrou de novo na conta Claude ${conta.apelido}`, conta.id)
    } else {
      const base = b.apelido || (email ? `Claude ${email.split('@')[0]}` : 'Claude')
      let apelido = base
      for (let i = 2; db.contasIa(ws.id).some((x) => x.apelido.toLowerCase() === apelido.toLowerCase()); i++)
        apelido = `${base} ${i}`
      conta = db.criaContaIa({
        workspaceId: ws.id,
        provedor: 'claude-code',
        apelido,
        email,
        plano: feita.status.plano ?? '',
        ultimos4: '',
        criadoPor: c.get('pessoa').id,
      })
      loginsClaude.fixaPasta(e.id, conta.id)
      eventoConta(c, 'conta_ia.criada', `Conectou a conta Claude ${conta.apelido}`, conta.id)
    }
    loginsClaude.fecha(e.id)
    conferidaEm.set(conta.id, Date.now())
    avisa(ws.id, { tipo: 'contas_ia', workspaceId: ws.id })
    return c.json(conta, feita.contaId ? 200 : 201)
  })

  /**
   * Runtimes locais (Ollama, LM Studio) achados em 127.0.0.1. Só lê a lista de modelos, e só
   * quando a tela de contas pede (nada roda em segundo plano).
   */
  w.get('/contas-ia/locais', async (c) => {
    exige(c, 'chaves.ia')
    const runtimes = await descobreRuntimes(d.buscaLocal ? { busca: d.buscaLocal } : {})
    return c.json({ runtimes })
  })

  const esquemaTesteLocal = z.object({
    base: z.string().trim().max(500),
    modelo: z.string().trim().min(1).max(120),
  })
  /** teste de capacidade: uma chamada de ferramenta inofensiva, só em endereço desta máquina */
  w.post('/contas-ia/locais/testar', async (c) => {
    exige(c, 'chaves.ia')
    const b = await corpo(c, esquemaTesteLocal)
    if (recusaEnderecoLocal(b.base, { redePrivada: false }))
      throw new ErroPedido(400, 'O teste só vale para um modelo nesta máquina (127.0.0.1).')
    const capacidade = await testaCapacidade(b.base, b.modelo, d.buscaLocal ? { busca: d.buscaLocal } : {})
    return c.json({ capacidade })
  })

  w.post('/contas-ia', async (c) => {
    exige(c, 'chaves.ia')
    const ws = c.get('workspace')
    const b = await corpo(c, esquemaConta)
    if (b.provedor === 'claude-code')
      throw new ErroPedido(
        400,
        'Conta Claude entra pelo login da Anthropic: use Adicionar conta › Conta Claude.',
      )
    if ((b.provedor === 'anthropic' || b.provedor === 'openai') && !b.credencial)
      throw new ErroPedido(400, 'Falta a chave da conta.')
    if (b.provedor === 'ollama') {
      if (!b.enderecoBase) throw new ErroPedido(400, 'Falta o endereço do modelo local.')
      const recusa = recusaEndereco(b.enderecoBase)
      if (recusa) throw new ErroPedido(400, recusa)
    } else if (b.provedor === 'openai' && b.enderecoBase) {
      // compatível com OpenAI (OpenRouter, Groq…): só https público; local entra como conta local
      const recusa = recusaEnderecoNuvem(b.enderecoBase, { redePrivada: cfg.CONTAS_IA_REDE_PRIVADA })
      if (recusa) throw new ErroPedido(400, recusa)
      if (b.runtime || b.modelo) throw new ErroPedido(400, 'Runtime e modelo valem só para conta local.')
    } else if (b.enderecoBase || b.runtime || b.modelo)
      throw new ErroPedido(400, 'Endereço, runtime e modelo valem só para conta local.')
    if (db.contasIa(ws.id).some((x) => x.apelido.toLowerCase() === b.apelido.toLowerCase()))
      throw new ErroPedido(409, `Já existe uma conta chamada ${b.apelido}.`)
    exigeVagaConta(ws.id)
    const { credencial, enderecoBase, ...resto } = b
    const conta = db.criaContaIa({
      workspaceId: ws.id,
      ...resto,
      ...(enderecoBase ? { enderecoBase: enderecoBase.replace(/\/+$/, '') } : {}),
      ultimos4: ultimos4De(credencial),
      criadoPor: c.get('pessoa').id,
    })
    if (credencial) db.guardaSegredo(ws.id, nomeSegredoConta(conta.id), await cifra.cifra(credencial))
    await carregaChaves(ws.id)
    eventoConta(c, 'conta_ia.criada', `Adicionou a conta de IA ${conta.apelido}`, conta.id)
    avisa(ws.id, { tipo: 'contas_ia', workspaceId: ws.id })
    return c.json(conta, 201)
  })

  w.patch('/contas-ia/reordenar', async (c) => {
    exige(c, 'chaves.ia')
    const ws = c.get('workspace')
    const b = await corpo(c, z.object({ ids: z.array(z.string()).max(200) }))
    if (!db.reordenaContasIa(ws.id, b.ids))
      throw new ErroPedido(400, 'A nova ordem tem de trazer todas as contas, uma vez cada.')
    db.registra({
      workspaceId: ws.id,
      tipo: 'conta_ia.reordenada',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: 'Mudou a ordem de uso das contas de IA',
      dados: { ids: b.ids },
    })
    avisa(ws.id, { tipo: 'contas_ia', workspaceId: ws.id })
    return c.json(db.contasIa(ws.id))
  })

  w.patch('/contas-ia/:id', async (c) => {
    exige(c, 'chaves.ia')
    const ws = c.get('workspace')
    const conta = doWs(db.contaIa(c.req.param('id')), ws)
    if (conta.removidaEm) throw new ErroPedido(404, 'Não encontrado.')
    const b = await corpo(
      c,
      z.object({
        apelido: esquemaConta.shape.apelido.optional(),
        email: esquemaConta.shape.email.optional(),
        plano: esquemaConta.shape.plano.optional(),
        estado: z.enum(['ativa', 'desativada']).optional(),
      }),
    )
    if (
      b.apelido &&
      db
        .contasIa(ws.id)
        .some((x) => x.id !== conta.id && x.apelido.toLowerCase() === b.apelido?.toLowerCase())
    )
      throw new ErroPedido(409, `Já existe uma conta chamada ${b.apelido}.`)
    if (b.estado === 'ativa' && conta.estado === 'invalida' && conta.motivo === MOTIVO_ENDERECO_CONTA)
      throw new ErroPedido(409, MOTIVO_ENDERECO_CONTA)
    if (b.estado === 'ativa' && conta.estado === 'invalida')
      throw new ErroPedido(409, 'A credencial desta conta não vale mais. Troque a credencial para reativar.')
    const nova = db.atualizaContaIa(conta.id, b)
    eventoConta(c, 'conta_ia.alterada', `Mudou a conta de IA ${conta.apelido}`, conta.id)
    avisa(ws.id, { tipo: 'contas_ia', workspaceId: ws.id })
    return c.json(nova)
  })

  w.put('/contas-ia/:id/credencial', async (c) => {
    exige(c, 'chaves.ia')
    const ws = c.get('workspace')
    const conta = doWs(db.contaIa(c.req.param('id')), ws)
    if (conta.removidaEm) throw new ErroPedido(404, 'Não encontrado.')
    if (conta.provedor === 'claude-code' || (conta.provedor === 'ollama' && !conta.enderecoBase))
      throw new ErroPedido(400, 'Esta conta não usa chave.')
    const b = await corpo(c, z.object({ credencial: esquemaConta.shape.credencial.unwrap() }))
    db.guardaSegredo(ws.id, nomeSegredoConta(conta.id), await cifra.cifra(b.credencial))
    const nova = db.trocaCredencialContaIa(conta.id, ultimos4De(b.credencial))
    await carregaChaves(ws.id)
    eventoConta(
      c,
      'conta_ia.credencial_trocada',
      `Trocou a credencial da conta de IA ${conta.apelido}`,
      conta.id,
    )
    avisa(ws.id, { tipo: 'contas_ia', workspaceId: ws.id })
    return c.json(nova)
  })

  w.delete('/contas-ia/:id', (c) => {
    exige(c, 'chaves.ia')
    const ws = c.get('workspace')
    const conta = doWs(db.contaIa(c.req.param('id')), ws)
    if (conta.removidaEm) throw new ErroPedido(404, 'Não encontrado.')
    db.removeContaIa(conta.id)
    eventoConta(c, 'conta_ia.removida', `Tirou a conta de IA ${conta.apelido}`, conta.id)
    avisa(ws.id, { tipo: 'contas_ia', workspaceId: ws.id })
    return c.json({ ok: true, voltaAte: Date.now() + VOLTA_CONTA_MS })
  })

  w.post('/contas-ia/:id/restaurar', (c) => {
    exige(c, 'chaves.ia')
    const ws = c.get('workspace')
    const conta = doWs(db.contaIa(c.req.param('id')), ws)
    if (!conta.removidaEm || conta.removidaEm < Date.now() - VOLTA_CONTA_MS)
      throw new ErroPedido(404, 'Não encontrado.')
    exigeVagaConta(ws.id)
    const volta = db.restauraContaIa(conta.id)
    eventoConta(c, 'conta_ia.restaurada', `Trouxe de volta a conta de IA ${conta.apelido}`, conta.id)
    avisa(ws.id, { tipo: 'contas_ia', workspaceId: ws.id })
    return c.json(volta)
  })

  // ---- entregas

  w.get('/entregas', (c) => c.json(db.entregas(c.get('workspace').id, 100).filter(entregasPara(c))))

  /** A entrega do pedido, ou 404 para quem não a vê (#675). */
  const entregaDoPedido = (c: Context<{ Variables: Vars }>) => {
    const e = doWs(db.entrega(c.req.param('id') ?? ''), c.get('workspace'))
    if (!entregasPara(c)(e)) throw new ErroPedido(404, 'Não encontrado.')
    return e
  }

  w.post('/entregas/:id/fixar', async (c) => {
    const ws = c.get('workspace')
    const e = entregaDoPedido(c)
    const b = await corpo(c, z.object({ fixada: z.boolean() }))
    const nova = db.fixaEntrega(e.id, b.fixada)
    if (nova) avisa(ws.id, { tipo: 'entrega', entrega: nova })
    return c.json(nova)
  })

  w.get('/entregas/:id/arquivo', async (c) => {
    const e = entregaDoPedido(c)
    const alvo = dentro(pastaDoAgente(cfg.DATA_DIR, e.agenteId), e.caminho)
    const conteudo = await readFile(alvo).catch(() => null)
    if (!conteudo) throw new ErroPedido(404, 'O arquivo não está mais no computador do agente.')
    return new Response(conteudo, { headers: cabecalhosDeArquivo(e.caminho, conteudo, e.titulo) })
  })

  // ---- conexões com apps (MCP)

  w.get('/integracoes', (c) => {
    exige(c, 'apps.conectar')
    return c.json(db.integracoes(c.get('workspace').id))
  })

  const esquemaIntegracao = z.object({
    nome: z.string().trim().min(1).max(60),
    descricao: z.string().trim().max(300).default(''),
    canais: z.array(z.string().max(80)).max(50).default([]),
  })
  const canaisValidos = (ws: Id, ids: string[]) => {
    const meus = new Set(db.canais(ws).map((x) => x.id))
    if (ids.some((x) => !meus.has(x))) throw new ErroPedido(400, 'Um dos canais não é deste workspace.')
    return [...new Set(ids)]
  }

  /** Cria a integração; o token aparece só nesta resposta. */
  w.post('/integracoes', async (c) => {
    exige(c, 'apps.conectar')
    const ws = c.get('workspace')
    const b = await corpo(c, esquemaIntegracao)
    if (db.integracoes(ws.id).length >= 50) throw new ErroPedido(409, 'Chegou ao teto de 50 integrações.')
    const token = `brti_${Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString('base64url')}`
    const i = db.criaIntegracao(
      {
        workspaceId: ws.id,
        nome: b.nome,
        descricao: b.descricao,
        canais: canaisValidos(ws.id, b.canais),
        prefixo: token.slice(0, 9),
        criadoPor: c.get('pessoa').id,
      },
      hashDoToken(token),
    )
    db.registra({
      workspaceId: ws.id,
      tipo: 'integracao.criada',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Conectou o app ${i.nome}`,
      dados: { integracaoId: i.id, canais: i.canais },
    })
    avisa(ws.id, { tipo: 'integracoes', workspaceId: ws.id })
    return c.json({ integracao: i, token, endereco: `${cfg.PUBLIC_URL.replace(/\/$/, '')}/api/v1` }, 201)
  })

  w.patch('/integracoes/:id', async (c) => {
    exige(c, 'apps.conectar')
    const ws = c.get('workspace')
    const i = doWs(db.integracao(c.req.param('id')), ws)
    if (i.revogadaEm) throw new ErroPedido(404, 'Não encontrado.')
    const b = await corpo(c, esquemaIntegracao.partial())
    const nova = db.atualizaIntegracao(i.id, {
      ...(b.nome ? { nome: b.nome } : {}),
      ...(b.descricao !== undefined ? { descricao: b.descricao } : {}),
      ...(b.canais ? { canais: canaisValidos(ws.id, b.canais) } : {}),
    })
    avisa(ws.id, { tipo: 'integracoes', workspaceId: ws.id })
    return c.json(nova)
  })

  w.delete('/integracoes/:id', (c) => {
    exige(c, 'apps.conectar')
    const ws = c.get('workspace')
    const i = doWs(db.integracao(c.req.param('id')), ws)
    db.revogaIntegracao(i.id)
    db.registra({
      workspaceId: ws.id,
      tipo: 'integracao.revogada',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Desconectou o app ${i.nome}`,
      dados: { integracaoId: i.id },
    })
    avisa(ws.id, { tipo: 'integracoes', workspaceId: ws.id })
    return c.json({ ok: true })
  })

  w.get('/conexoes', (c) => c.json(db.conexoes(c.get('workspace').id)))

  /** Por conexão: o último uso e quantas chamadas e falhas nos últimos 7 dias. */
  w.get('/conexoes/usos', (c) => c.json(db.resumoDeUsos(c.get('workspace').id, Date.now() - 7 * 86_400_000)))

  /** O que os agentes fizeram por esta conexão: as últimas chamadas, da mais nova para a mais antiga. */
  w.get('/conexoes/:id/usos', (c) => {
    const conexao = doWs(db.conexao(c.req.param('id')), c.get('workspace'))
    const limite = Number(c.req.query('limite') ?? 50)
    return c.json(db.usosDaConexao(conexao.id, Number.isFinite(limite) ? limite : 50))
  })

  /** Catálogo que este servidor aceita: sem comando local, os apps stdio ficam de fora (#691). */
  w.get('/catalogo-apps', (c) => {
    const stdio = conexoesStdio(cfg)
    return c.json({ stdio, apps: CATALOGO_APPS.filter((x) => stdio || x.transporte !== 'stdio') })
  })

  /** Cabeçalhos extras de uma conexão: confere cada um e recusa nome repetido. */
  const esquemaCabecalhos = z
    .array(z.object({ nome: z.string().trim().max(100), valor: z.string().max(4000) }))
    .max(20)
  const confereCabecalhos = (lista: CabecalhoConexao[]) => {
    const vistos = new Set<string>()
    for (const h of lista) {
      const motivo = cabecalhoInvalido(h)
      if (motivo) throw new ErroPedido(400, motivo)
      const k = h.nome.toLowerCase()
      if (vistos.has(k)) throw new ErroPedido(400, `O cabeçalho ${h.nome} aparece duas vezes.`)
      vistos.add(k)
    }
  }
  /** Guarda os cabeçalhos (valores no cofre, nomes na conexão). Lista vazia apaga os que havia. */
  const guardaCabecalhos = async (conexao: Conexao, lista: CabecalhoConexao[]) => {
    if (lista.length)
      db.guardaSegredo(
        conexao.workspaceId,
        segredosDaConexao.cabecalhos(conexao.id),
        await cifra.cifra(JSON.stringify(lista.map((h) => ({ nome: h.nome.trim(), valor: h.valor })))),
      )
    else db.apagaSegredo(conexao.workspaceId, segredosDaConexao.cabecalhos(conexao.id))
    return db.atualizaConexao(conexao.id, { cabecalhos: lista.map((h) => h.nome.trim()) }) ?? conexao
  }

  const guardaCredenciais = async (
    conexao: Conexao,
    b: { token?: string | undefined; clienteId?: string | undefined; clienteSegredo?: string | undefined },
  ) => {
    if (b.token)
      db.guardaSegredo(conexao.workspaceId, segredosDaConexao.token(conexao.id), await cifra.cifra(b.token))
    if (b.clienteId)
      db.guardaSegredo(
        conexao.workspaceId,
        segredosDaConexao.cliente(conexao.id),
        await cifra.cifra(
          JSON.stringify({
            client_id: b.clienteId,
            ...(b.clienteSegredo ? { client_secret: b.clienteSegredo } : {}),
          }),
        ),
      )
  }

  /** Endereço de app por HTTP: só https://, ou localhost para testes e servidores locais. */
  const exigeHttps = (url: string) => {
    try {
      const u = new URL(url)
      if (u.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(u.hostname))
        throw new Error('https')
    } catch {
      throw new ErroPedido(400, 'O endereço precisa ser https:// (ou localhost).')
    }
  }

  /**
   * Os segredos de uma conexão valem para o destino em que foram colados. Por HTTP o destino é a
   * origem do endereço; num comando local, o comando e os argumentos. Se o destino muda, o token
   * antigo não pode seguir para ele (#678).
   */
  const mudaDestino = (conexao: Conexao, url: string | undefined, args: string[] | undefined) => {
    if (conexao.transporte === 'http') {
      if (!url) return false
      try {
        return new URL(url).origin !== new URL(conexao.url).origin
      } catch {
        return true
      }
    }
    return (
      (url !== undefined && url !== conexao.url) ||
      (args !== undefined && JSON.stringify(args) !== JSON.stringify(conexao.args))
    )
  }

  /** Comando local roda no processo do servidor: só quando o servidor deixa (#691, ADR 0044). */
  const exigeStdio = () => {
    if (!conexoesStdio(cfg)) throw new ErroPedido(400, STDIO_DESLIGADO)
  }

  /** O servidor recusou por falta de conta (401/403 ou pedido de entrar)? */
  const pedeConta = (erro: string | null) =>
    Boolean(erro && /\b40[13]\b|unauthori[sz]ed|forbidden|entre na sua conta|invalid_token/i.test(erro))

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

  w.post('/conexoes', async (c) => {
    exige(c, 'apps.conectar')
    const ws = c.get('workspace')
    const b = await corpo(
      c,
      z.object({
        app: z.string().min(1).max(40),
        nome: z.string().trim().min(1).max(60).optional(),
        transporte: z.enum(['http', 'stdio']).optional(),
        url: z.string().trim().min(1).max(2000).optional(),
        args: z.array(z.string().max(500)).max(40).optional(),
        /** `automatico`: entra aberto e, se o servidor pedir conta, passa para OAuth */
        autenticacao: z.enum(['nenhuma', 'token', 'oauth', 'github-app', 'automatico']).optional(),
        cabecalhos: esquemaCabecalhos.optional(),
        token: z.string().trim().min(1).max(4000).optional(),
        /** com um modo de token que pede e-mail (Atlassian): vira `Basic base64(email:token)` */
        email: z.string().trim().email().max(254).optional(),
        modoToken: z.string().max(40).optional(),
        clienteId: z.string().trim().min(1).max(500).optional(),
        clienteSegredo: z.string().trim().min(1).max(500).optional(),
        agentes: z.array(z.string()).optional(),
      }),
    )
    const modelo = CATALOGO_APPS.find((x) => x.id === b.app)
    if (!modelo && b.app !== 'mcp') throw new ErroPedido(400, 'App desconhecido.')
    const transporte = b.transporte ?? modelo?.transporte ?? 'http'
    const url = b.url ?? modelo?.url
    if (!url) throw new ErroPedido(400, 'Informe o endereço do servidor ou o comando.')
    if (transporte === 'stdio') exigeStdio()
    if (transporte === 'http') exigeHttps(url)
    // app do catálogo: só a autenticação dele ou um dos modos de token que ele aceita
    const modo = b.modoToken ? modelo?.modosToken?.find((x) => x.id === b.modoToken) : undefined
    if (b.modoToken && !modo) throw new ErroPedido(400, 'Esse app não entra desse jeito.')
    if (modo) {
      if (!b.token) throw new ErroPedido(400, 'Cole o token deste app.')
      if (modo.email && !b.email) throw new ErroPedido(400, 'Falta o e-mail da conta.')
      if (modo.email) b.token = `Basic ${Buffer.from(`${b.email}:${b.token}`).toString('base64')}`
      else if (/\s/.test(b.token)) throw new ErroPedido(400, 'Cole só a chave, sem espaço.')
    } else if (b.email) throw new ErroPedido(400, 'E-mail só vale para entrada por token de API.')
    const pedida = modo ? 'token' : (b.autenticacao ?? modelo?.autenticacao ?? 'nenhuma')
    const automatico = pedida === 'automatico'
    const autenticacao = automatico ? 'nenhuma' : pedida
    if (autenticacao === 'token' && !b.token) throw new ErroPedido(400, 'Cole o token deste app.')
    if (b.cabecalhos?.length) {
      if (transporte !== 'http')
        throw new ErroPedido(400, 'Cabeçalhos só valem para app por endereço (https).')
      confereCabecalhos(b.cabecalhos)
    }
    if (autenticacao === 'github-app') {
      if (b.app !== 'github' || b.url || b.transporte)
        throw new ErroPedido(400, 'O app do GitHub do broto vale só para o GitHub do catálogo.')
      if ((await githubApp.estado(ws.id)).estado !== 'instalado')
        throw new ErroPedido(409, 'Crie e instale o app do GitHub em Configurações › GitHub antes.')
    }
    // servidor próprio sem nome: fica com o endereço até o servidor dizer o próprio nome
    const semNome = !b.nome && !modelo
    const nome =
      b.nome ??
      modelo?.nome ??
      (() => {
        try {
          return transporte === 'http' ? new URL(url).hostname : url.split('/').pop() || 'App'
        } catch {
          return 'App'
        }
      })()
    let conexao = db.criaConexao({
      workspaceId: ws.id,
      app: b.app,
      nome,
      slug: db.slugLivre(
        ws.id,
        nomeDeHabilidade(b.app === 'mcp' ? nome : b.app)
          .replace(/-/g, '_')
          .slice(0, 24),
      ),
      transporte,
      url,
      args: b.args ?? modelo?.args ?? [],
      autenticacao,
    })
    await guardaCredenciais(conexao, b)
    if (b.cabecalhos?.length) conexao = await guardaCabecalhos(conexao, b.cabecalhos)
    // quem pode usar: os agentes escolhidos (ou todos). Começa seguro: o principal lê e escreve
    // (escrever pede ok), os outros só leem; quem cuida dos apps abre mais em "Quem usa"
    for (const a of db.agentes(ws.id)) {
      if (b.agentes && !b.agentes.includes(a.id)) continue
      const nivel = a.id === ws.ajustes.principalId ? 'escrever' : 'ler'
      const novo = db.atualizaAgente(a.id, { acessos: { ...a.acessos, [chaveApp(conexao.id)]: nivel } })
      if (novo) avisa(ws.id, { tipo: 'agente', agente: novo })
    }
    db.registra({
      workspaceId: ws.id,
      tipo: 'conexao.criada',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Adicionou a conexão ${nome}`,
      // o destino fica na trilha (o comando, numa stdio), sem segredo
      dados: {
        conexaoId: conexao.id,
        app: b.app,
        transporte,
        url: urlSemSegredo(conexao.url),
        args: argsSemSegredo(conexao.args),
        ...(conexao.cabecalhos.length ? { cabecalhos: conexao.cabecalhos } : {}),
      },
    })
    avisa(ws.id, { tipo: 'conexao', conexao })
    let ligacao = await liga(conexao)
    // automático: o servidor recusou sem conta, então a conexão passa a entrar por OAuth
    if (automatico && ligacao.conexao.estado !== 'ligada' && pedeConta(ligacao.conexao.erro)) {
      const oauth = db.atualizaConexao(conexao.id, { autenticacao: 'oauth', estado: 'nova', erro: null })
      if (oauth) ligacao = await liga(oauth)
    }
    if (semNome && ligacao.conexao.estado === 'ligada') {
      const doServidor = await apps.nomeDoServidor(ligacao.conexao)
      const renomeada = doServidor ? db.atualizaConexao(conexao.id, { nome: doServidor }) : null
      if (renomeada) {
        ligacao = { ...ligacao, conexao: renomeada }
        avisa(ws.id, { tipo: 'conexao', conexao: renomeada })
      }
    }
    return c.json(ligacao, 201)
  })

  /**
   * Reconectar: entra de novo na mesma conta (ou troca o token, os cabeçalhos ou o app OAuth)
   * sem perder quem usa nem a marcação das ferramentas.
   */
  w.post('/conexoes/:id/reconectar', async (c) => {
    exige(c, 'apps.conectar')
    const ws = c.get('workspace')
    let conexao = doWs(db.conexao(c.req.param('id')), ws)
    const b = await corpo(
      c,
      z.object({
        token: z.string().trim().min(1).max(4000).optional(),
        email: z.string().trim().email().max(254).optional(),
        clienteId: z.string().trim().min(1).max(500).optional(),
        clienteSegredo: z.string().trim().min(1).max(500).optional(),
        cabecalhos: esquemaCabecalhos.optional(),
      }),
    )
    if (conexao.autenticacao === 'github-app' && (b.token || b.clienteId))
      throw new ErroPedido(400, 'A conexão do app do GitHub entra pelo app, sem token.')
    if (b.token && conexao.autenticacao !== 'token')
      throw new ErroPedido(400, 'Esta conexão não entra por token.')
    if (b.clienteId && conexao.autenticacao !== 'oauth')
      throw new ErroPedido(400, 'Client ID só vale para entrada por OAuth.')
    if (b.token && /\s/.test(b.token)) throw new ErroPedido(400, 'Cole só a chave, sem espaço.')
    const token =
      b.token && b.email ? `Basic ${Buffer.from(`${b.email}:${b.token}`).toString('base64')}` : b.token
    if (b.cabecalhos) {
      if (conexao.transporte !== 'http')
        throw new ErroPedido(400, 'Cabeçalhos só valem para app por endereço (https).')
      confereCabecalhos(b.cabecalhos)
    }
    await apps.fecha(conexao.id)
    await guardaCredenciais(conexao, { token, clienteId: b.clienteId, clienteSegredo: b.clienteSegredo })
    if (b.cabecalhos) conexao = await guardaCabecalhos(conexao, b.cabecalhos)
    // OAuth: esquece a entrada de antes, para a pessoa entrar de novo (outro app OAuth, outra conta)
    if (conexao.autenticacao === 'oauth') {
      db.apagaSegredo(conexao.workspaceId, segredosDaConexao.oauth(conexao.id))
      conexao =
        db.atualizaConexao(conexao.id, { estado: 'precisa-entrar', erro: null, oauthEstado: null }) ?? conexao
    }
    registraMudancaDaTela(c, {
      alvoTipo: 'conexao',
      alvoId: conexao.id,
      alvoNome: conexao.nome,
      acao: 'alterar',
      antes: { reconectada: false },
      depois: {
        reconectada: true,
        ...(b.token ? { credenciais: 'trocadas' } : {}),
        ...(b.clienteId ? { clienteOAuth: 'trocado' } : {}),
        ...(b.cabecalhos ? { cabecalhos: b.cabecalhos.map((h) => h.nome) } : {}),
      },
    })
    avisa(ws.id, { tipo: 'conexao', conexao })
    return c.json(await liga(conexao))
  })

  w.patch('/conexoes/:id', async (c) => {
    exige(c, 'apps.conectar')
    const ws = c.get('workspace')
    const conexao = doWs(db.conexao(c.req.param('id')), ws)
    const b = await corpo(
      c,
      z.object({
        nome: z.string().trim().min(1).max(60).optional(),
        url: z.string().trim().min(1).max(2000).optional(),
        args: z.array(z.string().max(500)).max(40).optional(),
        ligada: z.boolean().optional(),
        token: z.string().trim().min(1).max(4000).optional(),
        clienteId: z.string().trim().min(1).max(500).optional(),
        clienteSegredo: z.string().trim().min(1).max(500).optional(),
      }),
    )
    if (b.url && conexao.transporte === 'http') exigeHttps(b.url)
    if (conexao.transporte === 'stdio' && (b.url !== undefined || b.args !== undefined)) exigeStdio()
    // o token do app do GitHub só vai para o servidor MCP do próprio GitHub
    if (conexao.autenticacao === 'github-app' && (b.url !== undefined || b.args !== undefined || b.token))
      throw new ErroPedido(400, 'A conexão do app do GitHub não muda de endereço nem recebe token.')
    const destinoNovo = mudaDestino(conexao, b.url, b.args)
    if (destinoNovo) {
      // nada do que foi colado para o destino antigo segue para o novo
      for (const nome of [
        segredosDaConexao.token,
        segredosDaConexao.oauth,
        segredosDaConexao.cliente,
        segredosDaConexao.cabecalhos,
      ])
        db.apagaSegredo(conexao.workspaceId, nome(conexao.id))
    }
    await guardaCredenciais(conexao, b)
    await apps.fecha(conexao.id)
    // em oauth, um token colado não substitui a entrada: a conexão pede para entrar de novo
    const semCredencial =
      destinoNovo && conexao.autenticacao !== 'nenhuma' && !(b.token && conexao.autenticacao === 'token')
    let nova = db.atualizaConexao(conexao.id, {
      ...(destinoNovo ? { cabecalhos: [] } : {}),
      ...(b.nome ? { nome: b.nome } : {}),
      ...(b.url ? { url: b.url } : {}),
      ...(b.args ? { args: b.args } : {}),
      ...(b.ligada === false
        ? { estado: 'desligada' as const }
        : semCredencial
          ? {
              estado: 'precisa-entrar' as const,
              erro: 'O endereço mudou. Conecte de novo para este destino.',
              ...(conexao.autenticacao === 'oauth' ? { oauthEstado: null } : {}),
            }
          : {}),
    })
    if (
      nova &&
      !semCredencial &&
      (b.ligada === true || ((b.token || b.url || b.args) && nova.autenticacao !== 'oauth'))
    )
      nova = await apps.testa(nova)
    const mudouUrl = b.url !== undefined && b.url !== conexao.url
    const mudouArgs = b.args !== undefined && JSON.stringify(b.args) !== JSON.stringify(conexao.args)
    const muda = {
      ...(b.nome && b.nome !== conexao.nome ? { nome: b.nome } : {}),
      ...(b.ligada !== undefined ? { ligada: b.ligada } : {}),
      ...(mudouUrl && b.url ? { url: urlSemSegredo(b.url) } : {}),
      ...(mudouArgs && b.args ? { args: argsSemSegredo(b.args) } : {}),
      ...(destinoNovo ? { credenciais: b.token ? 'trocadas' : 'apagadas' } : {}),
    }
    if (Object.keys(muda).length)
      registraMudancaDaTela(c, {
        alvoTipo: 'conexao',
        alvoId: conexao.id,
        alvoNome: conexao.nome,
        acao: 'alterar',
        antes: {
          ...('nome' in muda ? { nome: conexao.nome } : {}),
          ...('ligada' in muda ? { ligada: conexao.estado !== 'desligada' } : {}),
          ...(mudouUrl ? { url: urlSemSegredo(conexao.url) } : {}),
          ...(mudouArgs ? { args: argsSemSegredo(conexao.args) } : {}),
        },
        depois: muda,
      })
    if (nova) avisa(ws.id, { tipo: 'conexao', conexao: nova })
    return c.json(nova)
  })

  // a pessoa decide que uma ferramenta de app só lê (a anotação do servidor não decide, ADR 0047)
  w.put('/conexoes/:id/ferramentas/:nome/leitura', async (c) => {
    exige(c, 'apps.conectar')
    const conexao = doWs(db.conexao(c.req.param('id')), c.get('workspace'))
    const b = await corpo(
      c,
      z.object({ soLeitura: z.boolean(), impressao: z.string().trim().min(1).max(200) }),
    )
    const nome = c.req.param('nome')
    const atual = conexao.ferramentas.find((x) => x.nome === nome)
    if (!atual?.impressao) throw new ErroPedido(404, 'Ferramenta não encontrada neste app.')
    if (atual.impressao !== b.impressao)
      throw new ErroPedido(409, 'O app mudou essa ferramenta. Confira de novo antes de marcar.')
    const feita = apps.marcaLeitura(conexao, nome, b.soLeitura)
    if (!feita) throw new ErroPedido(404, 'Ferramenta não encontrada neste app.')
    registraMudancaDaTela(c, {
      alvoTipo: 'conexao',
      alvoId: conexao.id,
      alvoNome: conexao.nome,
      acao: 'alterar',
      antes: {
        ferramenta: nome,
        soLeitura: Boolean(conexao.ferramentas.find((x) => x.nome === nome)?.leituraDaPessoa),
      },
      depois: { ferramenta: nome, soLeitura: b.soLeitura, impressao: feita.impressao },
    })
    return c.json(feita.conexao)
  })

  w.post('/conexoes/:id/testar', async (c) => {
    const conexao = doWs(db.conexao(c.req.param('id')), c.get('workspace'))
    return c.json(await liga(conexao))
  })

  w.delete('/conexoes/:id', async (c) => {
    exige(c, 'apps.conectar')
    const ws = c.get('workspace')
    const conexao = doWs(db.conexao(c.req.param('id')), ws)
    await apps.fecha(conexao.id)
    db.apagaConexao(conexao.id)
    registraMudancaDaTela(c, {
      alvoTipo: 'conexao',
      alvoId: conexao.id,
      alvoNome: conexao.nome,
      acao: 'apagar',
      antes: { nome: conexao.nome, app: conexao.app },
      depois: { apagada: true },
    })
    for (const a of db.agentes(ws.id, true)) {
      if (!(chaveApp(conexao.id) in a.acessos)) continue
      const { [chaveApp(conexao.id)]: _, ...resto } = a.acessos
      const novo = db.atualizaAgente(a.id, { acessos: resto })
      if (novo) avisa(ws.id, { tipo: 'agente', agente: novo })
    }
    db.registra({
      workspaceId: ws.id,
      tipo: 'conexao.apagada',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Removeu a conexão ${conexao.nome}`,
      dados: { conexaoId: conexao.id },
    })
    avisa(ws.id, { tipo: 'conexao', conexao, removida: true })
    return c.json({ ok: true })
  })

  // ---- provedores e segredos

  w.get('/provedores', async (c) => {
    const ws = c.get('workspace')
    const guardados = db.nomesDeSegredos(ws.id)
    const ollamaUrl = chaves.get(`${ws.id}:OLLAMA_URL`) || cfg.OLLAMA_URL
    const ollama = await fetch(`${ollamaUrl}/api/tags`, { signal: AbortSignal.timeout(800) })
      .then((r) => (r.ok ? (r.json() as Promise<{ models?: { name: string }[] }>) : null))
      .catch(() => null)
    const claude = Bun.which(cfg.CLAUDE_BIN)
    return c.json({
      segredos: SEGREDOS.map((n) => ({
        nome: n,
        guardado: guardados.includes(n),
        noAmbiente: Boolean(ambiente[n]),
      })),
      ollama: { url: ollamaUrl, ligado: Boolean(ollama), modelos: ollama?.models?.map((m) => m.name) ?? [] },
      claudeCode: { instalado: Boolean(claude) },
    })
  })

  w.put('/segredos/:nome', async (c) => {
    exige(c, 'chaves.ia')
    const ws = c.get('workspace')
    const n = c.req.param('nome')
    if (!SEGREDOS.includes(n as (typeof SEGREDOS)[number])) throw new ErroPedido(400, 'Segredo desconhecido.')
    const b = await corpo(c, z.object({ valor: z.string().trim().min(1).max(2000) }))
    db.guardaSegredo(ws.id, n, await cifra.cifra(b.valor))
    await carregaChaves(ws.id)
    db.registra({
      workspaceId: ws.id,
      tipo: 'segredo.salvo',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Salvou ${n}`,
      dados: {},
    })
    return c.json({ ok: true })
  })

  w.delete('/segredos/:nome', async (c) => {
    exige(c, 'chaves.ia')
    const ws = c.get('workspace')
    const n = c.req.param('nome')
    if (!SEGREDOS.includes(n as (typeof SEGREDOS)[number])) throw new ErroPedido(400, 'Segredo desconhecido.')
    db.apagaSegredo(ws.id, n)
    await carregaChaves(ws.id)
    db.registra({
      workspaceId: ws.id,
      tipo: 'segredo.apagado',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Apagou ${n}`,
      dados: {},
    })
    return c.json({ ok: true })
  })

  // ---- equipe: setores, cargos do time, mudanças em lote, mapa e uso por pessoa

  const esquemaSetor = z.object({
    nome: z.string().trim().min(1).max(40),
    cor: z.enum(CORES_BROTO).default('violet'),
    responsavelId: z.string().nullable().optional(),
    substitutoId: z.string().nullable().optional(),
    supervisorId: z.string().nullable().optional(),
    autonomia: esquemaPolitica.optional(),
  })

  const exigeSetor = (c: Context<{ Variables: Vars }>, s: Setor | null) => {
    if (permissoes(c).has('equipe.organizar')) return
    if (s && (s.responsavelId === c.get('pessoa').id || s.substitutoId === c.get('pessoa').id)) return
    exige(c, 'equipe.organizar')
  }

  /** O supervisor do setor: todos os agentes do setor passam a responder a ele. */
  const aplicaSupervisor = (ws: Workspace, s: Setor, antes: Id | null) => {
    for (const a of db.agentes(ws.id)) {
      if (a.setorId !== s.id) continue
      let respondeA = a.respondeA
      if (antes && respondeA === antes) respondeA = null
      if (s.supervisorId && a.id !== s.supervisorId && !criaCiclo(a.id, s.supervisorId, db.agentes(ws.id)))
        respondeA = s.supervisorId
      if (respondeA !== a.respondeA) {
        const novo = db.atualizaAgente(a.id, { respondeA })
        if (novo) avisa(ws.id, { tipo: 'agente', agente: novo })
      }
    }
  }

  w.post('/setores', async (c) => {
    const ws = c.get('workspace')
    exige(c, 'equipe.organizar')
    const b = await corpo(c, esquemaSetor.extend({ agentes: z.array(z.string()).max(500).default([]) }))
    if (db.setores(ws.id).some((s) => s.nome.toLowerCase() === b.nome.toLowerCase()))
      throw new ErroPedido(409, `Já existe o setor ${b.nome}.`)
    const s = db.criaSetor(ws.id, {
      nome: b.nome,
      cor: b.cor,
      responsavelId: b.responsavelId ?? c.get('pessoa').id,
    })
    registraMudancaDaTela(c, {
      alvoTipo: 'setor',
      alvoId: s.id,
      alvoNome: s.nome,
      acao: 'criar',
      antes: null,
      depois: { nome: s.nome, cor: s.cor },
    })
    for (const id of b.agentes) {
      const a = db.agente(id)
      if (a?.workspaceId !== ws.id) continue
      const novo = db.atualizaAgente(a.id, { setorId: s.id })
      if (novo) avisa(ws.id, { tipo: 'agente', agente: novo })
    }
    db.registra({
      workspaceId: ws.id,
      tipo: 'setor.criado',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Criou o setor ${s.nome}`,
      dados: { setorId: s.id },
    })
    avisa(ws.id, { tipo: 'setor', setor: s })
    return c.json(s, 201)
  })

  w.patch('/setores/:id', async (c) => {
    const ws = c.get('workspace')
    const s = doWs(db.setor(c.req.param('id')), ws)
    exigeSetor(c, s)
    const b = await corpo(c, esquemaSetor.partial())
    if (b.autonomia) exige(c, 'autonomia.gerenciar')
    if (
      b.nome &&
      b.nome.toLowerCase() !== s.nome.toLowerCase() &&
      db.setores(ws.id).some((x) => x.nome.toLowerCase() === b.nome?.toLowerCase())
    )
      throw new ErroPedido(409, `Já existe o setor ${b.nome}.`)
    for (const k of ['responsavelId', 'substitutoId'] as const) {
      const id = b[k]
      if (id && !db.membro(ws.id, id)) throw new ErroPedido(400, 'Essa pessoa não está no time.')
    }
    if (b.supervisorId) doWs(db.agente(b.supervisorId), ws)
    const novo = db.atualizaSetor(s.id, b) as Setor
    registraMudancaDaTela(c, {
      alvoTipo: 'setor',
      alvoId: s.id,
      alvoNome: s.nome,
      acao: 'alterar',
      antes: Object.fromEntries(Object.keys(b).map((k) => [k, s[k as keyof typeof b]])),
      depois: { ...b },
    })
    if (b.supervisorId !== undefined && b.supervisorId !== s.supervisorId)
      aplicaSupervisor(ws, novo, s.supervisorId)
    db.registra({
      workspaceId: ws.id,
      tipo: 'setor.alterado',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Mudou ${Object.keys(b).join(', ')} do setor ${novo.nome}`,
      dados: { setorId: s.id, antes: s },
    })
    avisa(ws.id, { tipo: 'setor', setor: novo })
    return c.json(novo)
  })

  w.post('/setores/ordem', async (c) => {
    const ws = c.get('workspace')
    exige(c, 'equipe.organizar')
    const b = await corpo(c, z.object({ ids: z.array(z.string()).max(200) }))
    b.ids.forEach((id, i) => {
      const s = db.setor(id)
      if (s?.workspaceId !== ws.id) return
      const novo = db.atualizaSetor(id, { ordem: i })
      if (novo) avisa(ws.id, { tipo: 'setor', setor: novo })
    })
    return c.json(db.setores(ws.id))
  })

  w.delete('/setores/:id', (c) => {
    const ws = c.get('workspace')
    const s = doWs(db.setor(c.req.param('id')), ws)
    exige(c, 'equipe.organizar')
    const dele = db.agentes(ws.id).filter((a) => a.setorId === s.id)
    const membrosDele = db
      .membros(ws.id)
      .filter((x) => x.setores.includes(s.id))
      .map((x) => x.id)
    db.apagaSetor(s.id)
    registraMudancaDaTela(c, {
      alvoTipo: 'setor',
      alvoId: s.id,
      alvoNome: s.nome,
      acao: 'apagar',
      antes: { setor: s, agentes: dele.map((a) => a.id), membros: membrosDele },
      depois: { apagado: true },
    })
    for (const a of dele) {
      const novo = db.agente(a.id)
      if (novo) avisa(ws.id, { tipo: 'agente', agente: novo })
    }
    db.registra({
      workspaceId: ws.id,
      tipo: 'setor.apagado',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Apagou o setor ${s.nome}`,
      dados: { setor: s, agentes: dele.map((a) => a.id) },
    })
    avisa(ws.id, { tipo: 'setor', setor: s, removido: true })
    return c.json({ ok: true })
  })

  /**
   * Mudanças em lote nos agentes (setor, responsável, cérebro, pausa). Cada agente que a pessoa
   * não gerencia fica como está e volta na lista de recusados, com o motivo.
   */
  w.post('/agentes/lote', async (c) => {
    const ws = c.get('workspace')
    const b = await corpo(
      c,
      z.object({
        itens: z
          .array(
            z.object({
              id: z.string(),
              setorId: z.string().nullable().optional(),
              responsavelId: z.string().nullable().optional(),
              respondeA: z.string().nullable().optional(),
              provedor: z.enum(['demo', 'anthropic', 'openai', 'ollama', 'claude-code']).optional(),
              modelo: z.string().trim().min(1).max(120).optional(),
              pausado: z.boolean().optional(),
            }),
          )
          .min(1)
          .max(500),
      }),
    )
    const feitos: Agente[] = []
    const recusados: { id: Id; nome: string; motivo: string }[] = []
    const perms = permissoes(c)
    for (const { id, ...m } of b.itens) {
      const a = db.agente(id)
      if (a?.workspaceId !== ws.id) continue
      if (!gerenciaAgente(c.get('pessoa').id, a, perms)) {
        recusados.push({ id, nome: a.nome, motivo: 'só quem cuida dele muda' })
        continue
      }
      try {
        validaOrganizacao(ws, a, m)
        if (a.somenteLocal) validaSomenteLocal(m.provedor ?? a.provedor, a.reserva)
      } catch (e) {
        recusados.push({ id, nome: a.nome, motivo: (e as Error).message })
        continue
      }
      const novo = db.atualizaAgente(a.id, m) as Agente
      feitos.push(novo)
      avisa(ws.id, { tipo: 'agente', agente: novo })
    }
    if (feitos.length)
      db.registra({
        workspaceId: ws.id,
        tipo: 'agente.lote',
        atorTipo: 'pessoa',
        atorId: c.get('pessoa').id,
        resumo: `Mudou ${feitos.length === 1 ? feitos[0]?.nome : `${feitos.length} agentes`} de uma vez`,
        dados: {
          agentes: feitos.map((a) => a.id),
          campos: [...new Set(b.itens.flatMap((i) => Object.keys(i)))],
        },
      })
    return c.json({ feitos, recusados })
  })

  // cargos criados pelo time
  const esquemaCargo = z.object({
    nome: z.string().trim().min(1).max(40),
    cor: z.enum(CORES_BROTO).default('bleu'),
    descricao: z.string().max(200).default(''),
    permissoes: z.array(z.enum(TODAS_PERMISSOES as [Permissao, ...Permissao[]])).default([]),
  })
  const exigeDarPermissoes = (
    c: Context<{ Variables: Vars }>,
    novas: Permissao[],
    antes: Permissao[] = [],
  ) => {
    const meus = permissoes(c)
    const falta = novas.filter((p) => !antes.includes(p) && !meus.has(p))
    if (falta.length) {
      const nomes = falta.map((p) => PERMISSOES.find((x) => x.id === p)?.titulo.toLowerCase()).join(', ')
      throw new ErroPedido(403, `Você não pode dar o que não tem: ${nomes}.`)
    }
  }

  w.post('/cargos', async (c) => {
    const ws = c.get('workspace')
    exige(c, 'cargos.gerenciar')
    const b = await corpo(c, esquemaCargo)
    if (
      ['dono', 'admin', 'membro', 'todos'].includes(b.nome.toLowerCase()) ||
      db.cargosTime(ws.id).some((x) => x.nome.toLowerCase() === b.nome.toLowerCase())
    )
      throw new ErroPedido(409, `Já existe o cargo ${b.nome}.`)
    exigeDarPermissoes(c, b.permissoes)
    const ct = db.criaCargoTime(ws.id, b)
    registraMudancaDaTela(c, {
      alvoTipo: 'cargo',
      alvoId: ct.id,
      alvoNome: ct.nome,
      acao: 'criar',
      antes: null,
      depois: { ...b },
    })
    db.registra({
      workspaceId: ws.id,
      tipo: 'cargo.criado',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Criou o cargo ${ct.nome}`,
      dados: { cargoId: ct.id },
    })
    avisa(ws.id, { tipo: 'cargoTime', cargo: ct })
    return c.json(ct, 201)
  })

  w.patch('/cargos/:id', async (c) => {
    const ws = c.get('workspace')
    const ct = doWs(db.cargoTime(c.req.param('id')), ws)
    exige(c, 'cargos.gerenciar')
    const b = await corpo(c, esquemaCargo.partial())
    if (
      b.nome &&
      b.nome.toLowerCase() !== ct.nome.toLowerCase() &&
      db.cargosTime(ws.id).some((x) => x.nome.toLowerCase() === b.nome?.toLowerCase())
    )
      throw new ErroPedido(409, `Já existe o cargo ${b.nome}.`)
    if (b.permissoes) exigeDarPermissoes(c, b.permissoes, ct.permissoes)
    const novo = db.atualizaCargoTime(ct.id, b) as CargoTime
    registraMudancaDaTela(c, {
      alvoTipo: 'cargo',
      alvoId: ct.id,
      alvoNome: ct.nome,
      acao: 'alterar',
      antes: Object.fromEntries(Object.keys(b).map((k) => [k, ct[k as keyof typeof b]])),
      depois: { ...b },
    })
    db.registra({
      workspaceId: ws.id,
      tipo: 'cargo.alterado',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Mudou o cargo ${novo.nome}`,
      dados: { cargoId: ct.id, antes: ct },
    })
    avisa(ws.id, { tipo: 'cargoTime', cargo: novo })
    return c.json(novo)
  })

  w.delete('/cargos/:id', (c) => {
    const ws = c.get('workspace')
    const ct = doWs(db.cargoTime(c.req.param('id')), ws)
    exige(c, 'cargos.gerenciar')
    const tinham = db
      .membros(ws.id)
      .filter((x) => x.cargos.includes(ct.id))
      .map((x) => x.id)
    db.apagaCargoTime(ws.id, ct.id)
    registraMudancaDaTela(c, {
      alvoTipo: 'cargo',
      alvoId: ct.id,
      alvoNome: ct.nome,
      acao: 'apagar',
      antes: { cargo: ct, membros: tinham },
      depois: { apagado: true },
    })
    db.registra({
      workspaceId: ws.id,
      tipo: 'cargo.apagado',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Apagou o cargo ${ct.nome}`,
      dados: { cargo: ct },
    })
    avisa(ws.id, { tipo: 'cargoTime', cargo: ct, removido: true })
    avisa(ws.id, { tipo: 'membros' })
    return c.json({ ok: true })
  })

  /** O mapa: cada canal com os agentes dele, e quem pediu ajuda a quem nas últimas 24 horas. */
  w.get('/equipe/mapa', (c) => {
    const ws = c.get('workspace')
    const canais = db
      .conversasDe(ws.id, c.get('pessoa').id)
      .filter((x) => x.tipo === 'canal')
      .map((x) => ({
        id: x.id,
        nome: x.nome,
        agentes: db
          .participantes(x.id)
          .filter((p) => p.tipo === 'agente')
          .map((p) => p.id),
      }))
    const ajudas = new Map<string, { de: Id; para: Id; vezes: number }>()
    for (const e of db.eventos(ws.id, 500, { tipo: 'agente.chamou', desde: Date.now() - 86_400_000 })) {
      const de = e.atorId
      const para = typeof e.dados.para === 'string' ? e.dados.para : null
      if (!de || !para) continue
      const k = `${de}>${para}`
      const atual = ajudas.get(k) ?? { de, para, vezes: 0 }
      atual.vezes++
      ajudas.set(k, atual)
    }
    return c.json({ canais, ajudas: [...ajudas.values()] })
  })

  /** Arrastar no mapa: põe o agente num canal (e tira de outro, se veio de lá). */
  w.post('/equipe/mapa/mover', async (c) => {
    const ws = c.get('workspace')
    const b = await corpo(
      c,
      z.object({
        agenteId: z.string(),
        de: z.string().nullable().default(null),
        para: z.string().nullable(),
      }),
    )
    const a = doWs(db.agente(b.agenteId), ws)
    const perms = permissoes(c)
    if (!gerenciaAgente(c.get('pessoa').id, a, perms) && !perms.has('canais.gerenciar'))
      throw new ErroPedido(403, `Só quem cuida de ${a.nome} muda os canais dele.`)
    const de = b.de ? doWs(db.conversa(b.de), ws) : null
    const para = b.para ? doWs(db.conversa(b.para), ws) : null
    if (para) {
      exigeNoCanal(c, para, 'chamar')
      db.adicionaParticipante(para.id, { tipo: 'agente', id: a.id })
    }
    if (de && de.id !== para?.id) db.removeParticipante(de.id, { tipo: 'agente', id: a.id })
    db.registra({
      workspaceId: ws.id,
      tipo: 'agente.canal',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: para
        ? de
          ? `Levou ${a.nome} de #${de.nome} para #${para.nome}`
          : `Colocou ${a.nome} em #${para.nome}`
        : `Tirou ${a.nome} de #${de?.nome ?? '?'}`,
      dados: { agenteId: a.id, de: de?.id ?? null, para: para?.id ?? null },
    })
    for (const x of [de, para])
      if (x) avisa(ws.id, { tipo: 'conversa', conversa: db.conversa(x.id) as Conversa })
    return c.json({ ok: true })
  })

  /**
   * Uso por pessoa no período: pedidos, gasto, agentes mais usados, de quantos cuida e quantos
   * criou, com o limite de cada um. Sem "ver gastos de todos", só a própria linha.
   */
  w.get('/equipe/uso', (c) => {
    const ws = c.get('workspace')
    const p = c.get('pessoa')
    const dias = Number(c.req.query('dias') ?? 0)
    const desde = dias > 0 ? Date.now() - Math.min(365, dias) * 86_400_000 : inicioDoMes()
    const todos = permissoes(c).has('custos.ver')
    const membros = db.membros(ws.id)
    const agentes = db.agentes(ws.id, true)
    const somados = somaUsoPorPessoa(db.execucoesDesde(ws.id, desde), precoDe(ws), donoDe)
    const mesAtual = somaUsoPorPessoa(db.execucoesDesde(ws.id, inicioDoMes()), precoDe(ws), donoDe)
    const pessoas = membros
      .filter((m) => todos || m.id === p.id)
      .map((m) => {
        const u = somados.find((x) => x.pessoaId === m.id)
        const lim = limiteDe(m, ws.ajustes.limites)
        return {
          pessoaId: m.id,
          pedidos: u?.pedidos ?? 0,
          gasto: u?.gasto ?? 0,
          gastoMes: mesAtual.find((x) => x.pessoaId === m.id)?.gasto ?? 0,
          agentes: u?.agentes.slice(0, 5) ?? [],
          limite: lim.valor,
          origem: lim.origem,
          cuidaDe: agentes.filter((a) => !a.arquivado && a.responsavelId === m.id).map((a) => a.id),
          criou: agentes.filter((a) => a.criadoPor === m.id).length,
        }
      })
    const agora = db
      .execucoes(ws.id, { estados: ['rodando', 'esperando', 'na_fila'], limite: 50 })
      .filter((e) => todos || e.pessoaId === p.id)
      .map((e) => ({
        id: e.id,
        agenteId: e.agenteId,
        pessoaId: e.pessoaId,
        titulo: e.titulo,
        estado: e.estado,
        conversaId: e.conversaId,
        desde: e.criadoEm,
      }))
    return c.json({ desde, todos, pessoas, agora })
  })

  // ---- uso e auditoria

  w.get('/uso', (c) => {
    exige(c, 'custos.ver')
    const dias = Math.min(90, Number(c.req.query('dias') ?? 7) || 7)
    return c.json(db.uso(c.get('workspace').id, Date.now() - dias * 86_400_000))
  })

  /**
   * Uso por modelo, agente e conta de IA no período, com o custo estimado pela tabela de preço
   * (e a versão dela). A conta aparece só pelo apelido: nunca e-mail, chave ou final da chave.
   */
  w.get('/uso/agregado', (c) => {
    exige(c, 'custos.ver')
    const ws = c.get('workspace')
    const dias = Math.min(90, Number(c.req.query('dias') ?? 30) || 30)
    const linhas = db.usoAgregado(ws.id, Date.now() - dias * 86_400_000).map((l) => {
      let conta: { id: Id; apelido: string } | null = null
      if (l.contaId) {
        const x = db.contaIa(l.contaId)
        if (x && x.workspaceId === ws.id) {
          conta = { id: x.id, apelido: x.apelido }
        }
      }
      return {
        provedor: l.provedor,
        modelo: l.modelo,
        agenteId: l.agenteId,
        conta,
        execucoes: l.execucoes,
        entrada: l.entrada,
        saida: l.saida,
        // sem cérebro guardado ou sem preço conhecido: só tokens
        custo:
          l.provedor && l.modelo ? custo(l.provedor, l.modelo, l.entrada, l.saida, ws.ajustes.precos) : null,
      }
    })
    return c.json({ versaoPrecos: VERSAO_PRECOS, dias, linhas })
  })

  w.get('/uso/diario', (c) => {
    exige(c, 'custos.ver')
    const dias = Math.min(90, Number(c.req.query('dias') ?? 30) || 30)
    return c.json(db.usoDiario(c.get('workspace').id, Date.now() - dias * 86_400_000))
  })

  w.get('/auditoria', (c) => {
    exige(c, 'auditoria.ver')
    const q = (k: string) => c.req.query(k)
    const num = (k: string) => (q(k) ? Number(q(k)) || undefined : undefined)
    const limite = Math.min(2000, num('limite') ?? 300)
    const noEscopo = eventoNoEscopo(c)
    const ini = q('iniciador')
    let iniciadores: IniciadorEvento[] | undefined
    if (ini === 'sem_ninguem_olhando') iniciadores = [...INICIADORES_SEM_OLHAR]
    else if (ini) {
      const lista = ini.split(',')
      if (!lista.every((i) => INICIADORES.includes(i as IniciadorEvento)))
        throw new ErroPedido(400, 'Iniciador inválido.')
      iniciadores = lista as IniciadorEvento[]
    }
    // lê mais do que mostra: no escopo restrito, parte dos eventos fica de fora
    const lidos = db.eventos(c.get('workspace').id, visao(c).escopo === 'tudo' ? limite : limite * 4, {
      ...(num('desde') ? { desde: num('desde') } : {}),
      ...(num('ate') ? { ate: num('ate') } : {}),
      ...(q('ator') ? { atorId: q('ator') } : {}),
      ...(iniciadores ? { iniciadores } : {}),
    })
    return c.json(lidos.filter(noEscopo).slice(0, limite))
  })

  const LIMITE_EXPORTACAO = 100_000

  /** Eventos do período pedido, no escopo de quem pede, sem segredos. */
  const eventosParaExportar = (c: Context<{ Variables: Vars }>) => {
    const f = periodoDaAuditoria(c.req.query('desde'), c.req.query('ate'))
    if (typeof f === 'string') throw new ErroPedido(400, f)
    const noEscopo = eventoNoEscopo(c)
    const lidos = db.eventos(c.get('workspace').id, LIMITE_EXPORTACAO, f)
    return {
      lista: lidos.filter(noEscopo).reverse().map(eventoExportado),
      cortado: lidos.length >= LIMITE_EXPORTACAO,
    }
  }

  const registraExportacao = (
    c: Context<{ Variables: Vars }>,
    destino: 'download' | 'webhook',
    total: number,
  ) =>
    db.registra({
      workspaceId: c.get('workspace').id,
      tipo: 'auditoria.exportada',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: `Exportou ${total} eventos da auditoria (${destino})`,
      dados: { destino, total, desde: c.req.query('desde') ?? null, ate: c.req.query('ate') ?? null },
    })

  w.get('/auditoria/exportar', (c) => {
    exige(c, 'auditoria.ver')
    const { lista, cortado } = eventosParaExportar(c)
    registraExportacao(c, 'download', lista.length)
    return c.body(emJsonLines(lista), 200, {
      'content-type': 'application/x-ndjson; charset=utf-8',
      'content-disposition': 'attachment; filename="auditoria.jsonl"',
      'x-content-type-options': 'nosniff',
      'cache-control': 'no-store',
      ...(cortado ? { 'x-auditoria-cortada': 'true' } : {}),
    })
  })

  w.post('/auditoria/exportar/webhook', async (c) => {
    exige(c, 'auditoria.ver')
    if (!cfg.AUDITORIA_WEBHOOK_URL) throw new ErroPedido(400, 'Nenhum webhook de auditoria configurado.')
    const { lista, cortado } = eventosParaExportar(c)
    const r = await enviaAuditoria(cfg.AUDITORIA_WEBHOOK_URL, lista, d.fetch ?? fetch)
    if (!r.ok) return c.json({ erro: r.erro, enviados: 0 }, 502)
    registraExportacao(c, 'webhook', lista.length)
    return c.json({ enviados: lista.length, cortado })
  })

  // ---- tempo real

  w.get('/eventos', (c) => {
    const ws = c.get('workspace')
    const eu = c.get('pessoa').id
    // a mesma regra das rotas (#593): a visão é refeita quando algo que a muda passa, ou a cada 30 s
    let vista: { v: VisaoDoAviso; em: number } | null = null
    const visaoAgora = () => {
      if (!vista || Date.now() - vista.em > 30_000) {
        const v = visao(c)
        vista = {
          em: Date.now(),
          v: {
            pessoaId: eu,
            tudo: v.escopo === 'tudo',
            ve: v.ve,
            setores: new Set(v.setores.map((x) => x.id)),
            auditoria: permissoes(c).has('auditoria.ver'),
            decide: leitor(c).decide,
          },
        }
      }
      return vista.v
    }
    const participa = (id: Id) => {
      const conv = db.conversa(id)
      if (!conv || conv.workspaceId !== ws.id) return null
      return db.participantes(id).some((x) => x.tipo === 'pessoa' && x.id === eu)
    }
    return streamSSE(c, async (s) => {
      const fila: { a: Aviso; id: string }[] = []
      let acorda: (() => void) | null = null
      // quem saiu do time para de receber na hora, e a conexão fecha
      let fora = false
      const entrega = (a: Aviso, id: string) => {
        if (fora) return
        if (!db.membro(ws.id, eu)) {
          fora = true
          acorda?.()
          return
        }
        if (MUDA_VISAO.has(a.tipo)) vista = null
        let filtrado: Aviso | null = null
        try {
          filtrado = avisoVisivel(a, visaoAgora(), participa, conversaDaExecucao)
        } catch {
          // na dúvida, não entrega
        }
        if (!filtrado) return
        fila.push({ a: filtrado, id })
        acorda?.()
      }
      // ouvir e pegar o que faltou no mesmo instante: nada some e nada repete (#694)
      const para = central.ouve(ws.id, entrega)
      const falta = central.desde(ws.id, c.req.header('last-event-id'))
      const avisosFaltantes = 'avisos' in falta ? falta.avisos : []
      // tudo isso é síncrono: nenhum aviso novo entra no meio do reenvio
      for (const x of avisosFaltantes) entrega(x.a, x.id)
      s.onAbort(() => {
        para()
        acorda?.()
      })
      await s.writeSSE({ event: 'pronto', data: '{}' })
      if ('motivo' in falta) {
        // a web relê o painel; o contrato está no ADR 0051
        await s.writeSSE({ event: 'recarregue', data: JSON.stringify({ motivo: falta.motivo }) })
      }
      while (!s.aborted && !fora) {
        if (!fila.length) {
          await Promise.race([
            new Promise<void>((r) => {
              acorda = r
            }),
            Bun.sleep(25_000),
          ])
          acorda = null
          if (fora) break
          if (!fila.length) {
            await s.writeSSE({ event: 'ping', data: '{}' })
            continue
          }
        }
        const x = fila.shift() as { a: Aviso; id: string }
        await s.writeSSE({ event: 'aviso', id: x.id, data: JSON.stringify(x.a) })
      }
      para()
    })
  })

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
  setInterval(() => {
    if (!travaDeDisco.travado) void vigiaGithub.passo()
  }, 15_000).unref()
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

  // ---- relatório de erros (#537): o app conta um erro seu no workspace; só o dono baixa
  // limite por conta: ninguém empurra os erros de verdade para fora do registro
  const porContaErros = new Limitador(30, 60_000)
  w.post('/erros', async (c) => {
    const p = c.get('pessoa')
    const espera = porContaErros.espera(p.id)
    if (espera) return recusaComEspera(c, espera)
    porContaErros.falhou(p.id)
    const b = await corpo(
      c,
      z.object({
        tipo: z.string().max(200).optional(),
        mensagem: z.string().max(2000),
        pilha: z.string().max(8000).optional(),
        onde: z.string().max(300).optional(),
      }),
    )
    const r = erros.registra('web', b, b.onde, c.get('workspace').id)
    log.warn('erro do app', { origem: r.origem, tipo: r.tipo, mensagem: r.mensagem, onde: r.onde })
    return c.json({ ok: true })
  })

  w.get('/erros/relatorio', (c) => {
    if (c.get('cargo') !== 'dono') throw new ErroPedido(403, 'Só quem é dono baixa o relatório de erros.')
    c.header('content-disposition', 'attachment; filename="broto-relatorio-de-erros.json"')
    return c.json(erros.relatorio(VERSAO, c.get('workspace').id))
  })

  app.route('/api/w/:ws', w)

  // o conector MCP é sem OAuth (a chave vai no endereço): quem procura OAuth recebe 404, não a página
  app.all('/.well-known/*', (c) => c.json({ erro: 'Não encontrado.' }, 404))

  // /api inexistente é 404 em JSON, nunca o HTML do app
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
    for (const w of db.todosWorkspaces()) confereEnderecosContasIa(w.id)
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
    motor,
    travaDeDisco,
    central,
    apps,
    maquinas,
    religaMaquinas,
    confereContasIaAntigas,
    githubApp,
    vigiaGithub,
    enviaAgendadas,
    avisaReunioesComecando,
    entregaGithub,
    avisa,
    reverificaDominiosSso,
    telegram,
  }
}

/** Os tipos que abrem na própria aba; HTML e SVG vão como texto para não rodarem nada. */
const TIPOS_DE_ARQUIVO: Record<string, string> = {
  md: 'text/markdown; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
  log: 'text/plain; charset=utf-8',
  csv: 'text/csv; charset=utf-8',
  json: 'application/json',
  html: 'text/plain; charset=utf-8',
  svg: 'text/plain; charset=utf-8',
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  webm: 'video/webm',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  zip: 'application/zip',
  gz: 'application/gzip',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
}

/**
 * Tipo e nome de um arquivo do agente para o navegador: pela extensão; sem extensão conhecida,
 * texto só se o conteúdo for texto, senão binário para baixar. O nome vai junto, com a extensão,
 * para o arquivo baixado não virar "arquivo" sem tipo.
 */
function cabecalhosDeArquivo(caminho: string, conteudo: Uint8Array, titulo?: string) {
  const base = caminho.split(/[\\/]/).pop() ?? 'arquivo'
  const ext = base.includes('.') ? (base.split('.').pop()?.toLowerCase() ?? '') : ''
  const tipo =
    TIPOS_DE_ARQUIVO[ext] ??
    (pareceTexto(conteudo) ? 'text/plain; charset=utf-8' : 'application/octet-stream')
  const dado = titulo ? nomeDeAnexo(titulo) : ''
  const nome = !dado ? base : ext && !dado.toLowerCase().endsWith(`.${ext}`) ? `${dado}.${ext}` : dado
  const abre =
    /^(text|image|video|audio)\//.test(tipo) || tipo === 'application/pdf' || tipo === 'application/json'
  return {
    'content-type': tipo,
    'content-disposition': `${abre ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(nome)}`,
    'x-content-type-options': 'nosniff',
  }
}
