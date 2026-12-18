/**
 * Protocolo da ponte entre o app de computador (Electron) e o ajudante do notch em Swift
 * (ADR 0039). Um JSON por linha, com a versão como primeiro campo: `{"v":1,"tipo":...}`.
 *
 * O ajudante não fala com o servidor e não guarda sessão nem segredo: recebe só o que mostrar e
 * devolve só o que a pessoa fez (permitir, recusar, abrir no app), com o id.
 *
 * O mesmo protocolo está em Swift (`apps/desktop/notch/Sources/NotchPonte`). Os dois lados leem
 * os exemplos de `apps/desktop/notch/protocolo/v1.json` nos testes, para não divergirem.
 *
 * Funções puras, sem Bun nem Node.
 */

export const VERSAO_NOTCH = 1

/** Linha maior que isso é descartada sem ler (os dois lados). */
export const LINHA_MAX_NOTCH = 64 * 1024

/** Limites de cada campo: o notch mostra pouco, e o ajudante não precisa de mais. */
export const LIMITES_NOTCH = {
  id: 128,
  /** a versão do pedido (#533): o servidor aceita até 64 */
  versao: 64,
  nome: 80,
  texto: 280,
  passo: 140,
  time: 32,
  pedidos: 50,
  execucoes: 20,
  /** opções de uma pergunta no notch: até 6, cada uma numa pílula */
  opcoes: 6,
  opcao: 80,
  /** o que a pessoa escreve para o braço direito */
  falar: 1000,
  /** a resposta do braço direito no notch, já cortada; a inteira fica no app */
  fala: 600,
  /** o contador de `falar` */
  n: 1_000_000,
  /** as últimas falas da reunião que o notch mostra */
  falasReuniao: 3,
  /** a reunião mais longa que o notch conta, em segundos (um dia) */
  decorrido: 86_400,
  /** o volume da gravação, de 0 a 10, para as barrinhas */
  nivel: 10,
} as const

export type EstadoBrotoNotch = 'trabalhando' | 'esperando' | 'dormindo'
export type RiscoNotch = 'baixo' | 'medio' | 'alto'
export type ReacaoNotch = 'pedido' | 'entrega' | 'falha'

/** As cores do Broto que o notch conhece (as mesmas de `CORES_BROTO`): a cara do agente na grade. */
export const CORES_AGENTE_NOTCH = [
  'ouro',
  'orange',
  'rose',
  'violet',
  'bleu',
  'turquoise',
  'vert',
  'ambre',
  'rouge',
  'brun',
  'gris',
  'creme',
  'encre',
] as const

export interface AgenteNotch {
  id: string
  nome: string
  estado: EstadoBrotoNotch
  /** cor do Broto do agente (opcional): a página tinge a carinha com a cor suave dos tokens */
  cor?: string
}

/**
 * O que o pedido pede: `aprovacao` (permitir ou recusar, o padrão), `pergunta` (uma das
 * `opcoes`) ou `abrir` (revisão, proposta, enquete: só se resolve no app).
 */
export type TipoPedidoNotch = 'aprovacao' | 'pergunta' | 'abrir'

export interface PedidoNotch {
  id: string
  /**
   * a versão do pedido que o notch mostra (#533, #557): volta no permitir e no recusar, e o
   * servidor recusa (409) a decisão sobre uma versão velha
   */
  versao: string
  /** nome do agente que pede */
  agente: string
  /** o mesmo texto do cartão no app */
  texto: string
  /** o mesmo risco do app; alto não se aprova no notch, só abre o app */
  risco: RiscoNotch
  /** sem o campo, `aprovacao` */
  tipo?: TipoPedidoNotch
  /** só em `pergunta`: as opções, na ordem do cartão */
  opcoes?: string[]
  /** a cor do Broto de quem pede */
  cor?: string
}

/** O braço direito: o único Broto do notch. */
export interface BracoNotch {
  nome: string
  cor?: string
  /** quantos agentes do time estão trabalhando agora */
  trabalhando: number
}

/**
 * Onde está o que a pessoa escreveu para o braço direito: `enviando`, `respondeu` (com o
 * texto curto da resposta), `recusada` (parecia segredo e não saiu) ou `erro`.
 */
export type EstadoFalaNotch = 'enviando' | 'respondeu' | 'recusada' | 'erro'

export interface ExecucaoNotch {
  id: string
  agente: string
  /** o passo atual */
  passo: string
}

/**
 * O que o servidor fez com um permitir ou recusar do notch (#504): `feita`, `mudou` (409: o pedido
 * mudou ou já foi decidido em outro lugar) ou `erro` (sessão, permissão, rede; o app abre no
 * pedido). Só o resultado: a mensagem do servidor nunca vai ao ajudante.
 */
export type ResultadoDecisaoNotch = 'feita' | 'mudou' | 'erro'

/**
 * A reunião que o app está gravando: `gravando`, `terminando` (os últimos trechos
 * virando texto) e `escrevendo` (a IA escreve as notas). O notch mostra o tempo, o som e as
 * últimas falas; o áudio e o texto inteiro ficam no app.
 */
export type EstadoReuniaoNotch = 'gravando' | 'terminando' | 'escrevendo'

export interface FalaReuniaoNotch {
  /** do microfone (a pessoa) ou do som da chamada (os outros) */
  eu: boolean
  texto: string
}

export interface ReuniaoNotch {
  estado: EstadoReuniaoNotch
  titulo: string
  /** segundos desde o começo */
  decorrido: number
  /** o volume de agora, de 0 a 10 */
  nivel: number
  /** se o som da chamada está chegando; sem ele, só a voz da pessoa entra */
  chamada: boolean
  falas: FalaReuniaoNotch[]
}

/**
 * Um convite para gravar: uma reunião da agenda que vai começar, ou uma chamada que o Mac notou
 * (o microfone em uso por outro app). Fica no notch até a pessoa gravar ou dispensar.
 */
export type MotivoConviteNotch = 'agenda' | 'chamada' | 'fim'

export interface ConviteNotch {
  id: string
  motivo: MotivoConviteNotch
  titulo: string
  /** a linha de baixo: a hora, quantas pessoas */
  detalhe?: string
  /** se dá para entrar na chamada daqui (o evento tem link) */
  link: boolean
  /** o app da chamada notada (Zoom, Google Chrome): dá para não perguntar mais por ele */
  app?: string
}

/** Um app usando o microfone agora: o id do pacote (us.zoom.xos) e o nome que a pessoa vê. */
export interface AppNoMicrofone {
  id: string
  nome: string
}

/** Electron → ajudante. */
export type EntradaNotch =
  | { v: 1; tipo: 'estado'; time: AgenteNotch[]; pedeVoce: number }
  | { v: 1; tipo: 'pedidos'; lista: PedidoNotch[] }
  | { v: 1; tipo: 'execucoes'; lista: ExecucaoNotch[] }
  | { v: 1; tipo: 'reacao'; agente: string; reacao: ReacaoNotch; texto: string }
  | { v: 1; tipo: 'decisao'; id: string; resultado: ResultadoDecisaoNotch }
  | ({ v: 1; tipo: 'braco' } & BracoNotch)
  | { v: 1; tipo: 'fala'; n: number; estado: EstadoFalaNotch; texto?: string }
  /** em quais telas o notch aparece: o número de cada tela no sistema; null, em todas */
  | { v: 1; tipo: 'telas'; ids: number[] | null }
  /** o Broto da pessoa (#788): vem do servidor, o notch só obedece */
  | { v: 1; tipo: 'prefs'; olhosSeguem: boolean; reacoes: 'todas' | 'poucas' | 'nenhuma'; escala?: number }
  /** o braço direito mudou (outro workspace ou outro agente): a conversa era com o de antes */
  | { v: 1; tipo: 'esquecer' }
  /** a reunião gravando agora; null, nenhuma */
  | { v: 1; tipo: 'reuniao'; reuniao: ReuniaoNotch | null }
  /** o convite para gravar; null, nenhum */
  | { v: 1; tipo: 'convite'; convite: ConviteNotch | null }
  | { v: 1; tipo: 'encerrar' }

/** Ajudante → Electron. */
export type SaidaNotch =
  | { v: 1; tipo: 'pronto'; versoes: number[] }
  | { v: 1; tipo: 'permitir'; id: string; versao: string }
  | { v: 1; tipo: 'recusar'; id: string; versao: string }
  | { v: 1; tipo: 'abrir'; id: string | null }
  /** a resposta a uma pergunta: o índice da opção escolhida */
  | { v: 1; tipo: 'responder'; id: string; opcao: number }
  /** o que a pessoa escreveu para o braço direito; sem destino: quem decide para onde vai é o app */
  | { v: 1; tipo: 'falar'; n: number; texto: string }
  /** gravar uma reunião: a do convite (`id`) ou uma nova (null); `entrar` abre a chamada junto */
  | { v: 1; tipo: 'gravar'; id: string | null; entrar: boolean }
  | { v: 1; tipo: 'terminar' }
  /** abrir no app a reunião gravando */
  | { v: 1; tipo: 'abrirReuniao' }
  | { v: 1; tipo: 'esconder' }
  | { v: 1; tipo: 'dispensar'; id: string }
  /**
   * o microfone deste Mac está em uso: o app decide se é uma chamada. `apps` diz quais (sem o
   * próprio broto); sem ela, só se está ou não.
   */
  | { v: 1; tipo: 'microfone'; emUso: boolean; apps?: AppNoMicrofone[] }
  /** não perguntar mais pelo app da chamada deste convite */
  | { v: 1; tipo: 'ignorar'; id: string }
  | { v: 1; tipo: 'erro'; motivo: MotivoErroNotch; recebida?: number }

export type MotivoErroNotch = 'versao_desconhecida' | 'invalida' | 'longa'

export type LeituraNotch<T> =
  | { ok: true; mensagem: T }
  | { ok: false; motivo: MotivoErroNotch; recebida?: number }

const ID = /^[A-Za-z0-9_.:-]{1,128}$/
const VERSAO = /^[A-Za-z0-9_-]{1,64}$/
const ESTADOS: readonly string[] = ['trabalhando', 'esperando', 'dormindo']
const RISCOS: readonly string[] = ['baixo', 'medio', 'alto']
const REACOES: readonly string[] = ['pedido', 'entrega', 'falha']
const RESULTADOS: readonly string[] = ['feita', 'mudou', 'erro']
const TIPOS_PEDIDO: readonly string[] = ['aprovacao', 'pergunta', 'abrir']
const ESTADOS_FALA: readonly string[] = ['enviando', 'respondeu', 'recusada', 'erro']
const ESTADOS_REUNIAO: readonly string[] = ['gravando', 'terminando', 'escrevendo']
const MOTIVOS_CONVITE: readonly string[] = ['agenda', 'chamada', 'fim']

type Obj = Record<string, unknown>

const ehObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x)
const ehId = (x: unknown): x is string => typeof x === 'string' && ID.test(x)
const ehVersao = (x: unknown): x is string => typeof x === 'string' && VERSAO.test(x)
/** Texto curto de uma linha: sem caractere de controle (quebra de linha, tab, escape de terminal). */
function semControle(x: string): boolean {
  for (let i = 0; i < x.length; i++) {
    const c = x.charCodeAt(i)
    if (c < 0x20 || c === 0x7f) return false
  }
  return true
}

/** Tamanho em unidades UTF-16, igual ao `utf16.count` do lado Swift. */
const ehTexto = (x: unknown, max: number): x is string =>
  typeof x === 'string' && x.length > 0 && x.length <= max && semControle(x)
const ehInteiro = (x: unknown, max: number): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= max

/** Só os campos esperados: campo a mais derruba a mensagem (nada passa escondido). */
function soCampos(o: Obj, campos: string[]): boolean {
  return Object.keys(o).every((k) => campos.includes(k))
}

function ehAgente(x: unknown): x is AgenteNotch {
  return (
    ehObj(x) &&
    soCampos(x, ['id', 'nome', 'estado', 'cor']) &&
    (x.cor === undefined ||
      (typeof x.cor === 'string' && (CORES_AGENTE_NOTCH as readonly string[]).includes(x.cor))) &&
    ehId(x.id) &&
    ehTexto(x.nome, LIMITES_NOTCH.nome) &&
    typeof x.estado === 'string' &&
    ESTADOS.includes(x.estado)
  )
}

const ehCor = (x: unknown) =>
  x === undefined || (typeof x === 'string' && (CORES_AGENTE_NOTCH as readonly string[]).includes(x))

function ehPedido(x: unknown): x is PedidoNotch {
  if (
    !ehObj(x) ||
    !soCampos(x, ['id', 'versao', 'agente', 'texto', 'risco', 'tipo', 'opcoes', 'cor']) ||
    !ehId(x.id) ||
    !ehVersao(x.versao) ||
    !ehTexto(x.agente, LIMITES_NOTCH.nome) ||
    !ehTexto(x.texto, LIMITES_NOTCH.texto) ||
    typeof x.risco !== 'string' ||
    !RISCOS.includes(x.risco) ||
    !ehCor(x.cor)
  )
    return false
  const tipo = x.tipo ?? 'aprovacao'
  if (typeof tipo !== 'string' || !TIPOS_PEDIDO.includes(tipo)) return false
  // só a pergunta tem opções, e sempre tem
  if (tipo !== 'pergunta') return x.opcoes === undefined
  return (
    Array.isArray(x.opcoes) &&
    x.opcoes.length > 0 &&
    x.opcoes.length <= LIMITES_NOTCH.opcoes &&
    x.opcoes.every((o) => ehTexto(o, LIMITES_NOTCH.opcao))
  )
}

function ehExecucao(x: unknown): x is ExecucaoNotch {
  return (
    ehObj(x) &&
    soCampos(x, ['id', 'agente', 'passo']) &&
    ehId(x.id) &&
    ehTexto(x.agente, LIMITES_NOTCH.nome) &&
    ehTexto(x.passo, LIMITES_NOTCH.passo)
  )
}

const ehLista = <T>(x: unknown, max: number, item: (y: unknown) => y is T): x is T[] =>
  Array.isArray(x) && x.length <= max && x.every(item)

function ehFalaReuniao(x: unknown): x is FalaReuniaoNotch {
  return (
    ehObj(x) &&
    soCampos(x, ['eu', 'texto']) &&
    typeof x.eu === 'boolean' &&
    ehTexto(x.texto, LIMITES_NOTCH.texto)
  )
}

function ehReuniao(x: unknown): x is ReuniaoNotch {
  return (
    ehObj(x) &&
    soCampos(x, ['estado', 'titulo', 'decorrido', 'nivel', 'chamada', 'falas']) &&
    typeof x.estado === 'string' &&
    ESTADOS_REUNIAO.includes(x.estado) &&
    ehTexto(x.titulo, LIMITES_NOTCH.nome) &&
    ehInteiro(x.decorrido, LIMITES_NOTCH.decorrido) &&
    ehInteiro(x.nivel, LIMITES_NOTCH.nivel) &&
    typeof x.chamada === 'boolean' &&
    ehLista(x.falas, LIMITES_NOTCH.falasReuniao, ehFalaReuniao)
  )
}

function ehConvite(x: unknown): x is ConviteNotch {
  return (
    ehObj(x) &&
    soCampos(x, ['id', 'motivo', 'titulo', 'detalhe', 'link', 'app']) &&
    ehId(x.id) &&
    typeof x.motivo === 'string' &&
    MOTIVOS_CONVITE.includes(x.motivo) &&
    ehTexto(x.titulo, LIMITES_NOTCH.nome) &&
    (x.detalhe === undefined || ehTexto(x.detalhe, LIMITES_NOTCH.nome)) &&
    (x.app === undefined || ehTexto(x.app, LIMITES_NOTCH.nome)) &&
    typeof x.link === 'boolean'
  )
}

const ehAppNoMicrofone = (x: unknown): x is AppNoMicrofone =>
  ehObj(x) && soCampos(x, ['id', 'nome']) && ehId(x.id) && ehTexto(x.nome, LIMITES_NOTCH.nome)

/** Lê o envelope: tamanho, JSON, objeto e versão. A versão é conferida antes de qualquer campo. */
function envelope(linha: string): LeituraNotch<Obj> {
  if (linha.length > LINHA_MAX_NOTCH) return { ok: false, motivo: 'longa' }
  let dado: unknown
  try {
    dado = JSON.parse(linha)
  } catch {
    return { ok: false, motivo: 'invalida' }
  }
  if (!ehObj(dado)) return { ok: false, motivo: 'invalida' }
  if (typeof dado.v !== 'number' || !Number.isInteger(dado.v)) return { ok: false, motivo: 'invalida' }
  if (dado.v !== VERSAO_NOTCH) return { ok: false, motivo: 'versao_desconhecida', recebida: dado.v }
  if (typeof dado.tipo !== 'string') return { ok: false, motivo: 'invalida' }
  return { ok: true, mensagem: dado }
}

/** Lê uma linha que o Electron manda ao ajudante. */
export function leEntradaNotch(linha: string): LeituraNotch<EntradaNotch> {
  const e = envelope(linha)
  if (!e.ok) return e
  const m = e.mensagem
  const valida = (() => {
    switch (m.tipo) {
      case 'estado':
        return (
          soCampos(m, ['v', 'tipo', 'time', 'pedeVoce']) &&
          ehLista(m.time, LIMITES_NOTCH.time, ehAgente) &&
          ehInteiro(m.pedeVoce, 9999)
        )
      case 'pedidos':
        return soCampos(m, ['v', 'tipo', 'lista']) && ehLista(m.lista, LIMITES_NOTCH.pedidos, ehPedido)
      case 'execucoes':
        return soCampos(m, ['v', 'tipo', 'lista']) && ehLista(m.lista, LIMITES_NOTCH.execucoes, ehExecucao)
      case 'reacao':
        return (
          soCampos(m, ['v', 'tipo', 'agente', 'reacao', 'texto']) &&
          ehTexto(m.agente, LIMITES_NOTCH.nome) &&
          typeof m.reacao === 'string' &&
          REACOES.includes(m.reacao) &&
          ehTexto(m.texto, LIMITES_NOTCH.texto)
        )
      case 'decisao':
        return (
          soCampos(m, ['v', 'tipo', 'id', 'resultado']) &&
          ehId(m.id) &&
          typeof m.resultado === 'string' &&
          RESULTADOS.includes(m.resultado)
        )
      case 'braco':
        return (
          soCampos(m, ['v', 'tipo', 'nome', 'cor', 'trabalhando']) &&
          ehTexto(m.nome, LIMITES_NOTCH.nome) &&
          ehCor(m.cor) &&
          ehInteiro(m.trabalhando, 9999)
        )
      case 'fala':
        return (
          soCampos(m, ['v', 'tipo', 'n', 'estado', 'texto']) &&
          ehInteiro(m.n, LIMITES_NOTCH.n) &&
          (m.n as number) > 0 &&
          typeof m.estado === 'string' &&
          ESTADOS_FALA.includes(m.estado) &&
          // o texto só vem com a resposta; nos outros estados, nem a mensagem do servidor
          (m.estado === 'respondeu' ? ehTexto(m.texto, LIMITES_NOTCH.fala) : m.texto === undefined)
        )
      case 'telas':
        return (
          soCampos(m, ['v', 'tipo', 'ids']) &&
          'ids' in m &&
          (m.ids === null ||
            (Array.isArray(m.ids) && m.ids.length <= 16 && m.ids.every((x) => ehInteiro(x, 4_294_967_295))))
        )
      case 'prefs':
        return (
          soCampos(m, ['v', 'tipo', 'olhosSeguem', 'reacoes', 'escala']) &&
          typeof m.olhosSeguem === 'boolean' &&
          typeof m.reacoes === 'string' &&
          ['todas', 'poucas', 'nenhuma'].includes(m.reacoes) &&
          (m.escala === undefined || (typeof m.escala === 'number' && m.escala >= 0.8 && m.escala <= 1.3))
        )
      case 'reuniao':
        return soCampos(m, ['v', 'tipo', 'reuniao']) && (m.reuniao === null || ehReuniao(m.reuniao))
      case 'convite':
        return soCampos(m, ['v', 'tipo', 'convite']) && (m.convite === null || ehConvite(m.convite))
      case 'esquecer':
      case 'encerrar':
        return soCampos(m, ['v', 'tipo'])
      default:
        return false
    }
  })()
  return valida ? { ok: true, mensagem: m as unknown as EntradaNotch } : { ok: false, motivo: 'invalida' }
}

/** Lê uma linha que o ajudante manda ao Electron. */
export function leSaidaNotch(linha: string): LeituraNotch<SaidaNotch> {
  const e = envelope(linha)
  if (!e.ok) return e
  const m = e.mensagem
  const valida = (() => {
    switch (m.tipo) {
      case 'pronto':
        return (
          soCampos(m, ['v', 'tipo', 'versoes']) &&
          Array.isArray(m.versoes) &&
          m.versoes.length > 0 &&
          m.versoes.length <= 8 &&
          m.versoes.every((x) => ehInteiro(x, 1000))
        )
      case 'permitir':
      case 'recusar':
        return soCampos(m, ['v', 'tipo', 'id', 'versao']) && ehId(m.id) && ehVersao(m.versao)
      case 'abrir':
        return soCampos(m, ['v', 'tipo', 'id']) && (m.id === null || ehId(m.id))
      case 'responder':
        return (
          soCampos(m, ['v', 'tipo', 'id', 'opcao']) &&
          ehId(m.id) &&
          ehInteiro(m.opcao, LIMITES_NOTCH.opcoes - 1)
        )
      case 'falar':
        return (
          soCampos(m, ['v', 'tipo', 'n', 'texto']) &&
          ehInteiro(m.n, LIMITES_NOTCH.n) &&
          (m.n as number) > 0 &&
          ehTexto(m.texto, LIMITES_NOTCH.falar)
        )
      case 'gravar':
        return (
          soCampos(m, ['v', 'tipo', 'id', 'entrar']) &&
          'id' in m &&
          (m.id === null || ehId(m.id)) &&
          typeof m.entrar === 'boolean'
        )
      case 'terminar':
      case 'abrirReuniao':
      case 'esconder':
        return soCampos(m, ['v', 'tipo'])
      case 'dispensar':
        return soCampos(m, ['v', 'tipo', 'id']) && ehId(m.id)
      case 'microfone':
        return (
          soCampos(m, ['v', 'tipo', 'emUso', 'apps']) &&
          typeof m.emUso === 'boolean' &&
          (m.apps === undefined ||
            (Array.isArray(m.apps) && m.apps.length <= 8 && m.apps.every(ehAppNoMicrofone)))
        )
      case 'ignorar':
        return soCampos(m, ['v', 'tipo', 'id']) && ehId(m.id)
      case 'erro':
        return (
          soCampos(m, ['v', 'tipo', 'motivo', 'recebida']) &&
          (m.motivo === 'versao_desconhecida' || m.motivo === 'invalida' || m.motivo === 'longa') &&
          (m.recebida === undefined || (typeof m.recebida === 'number' && Number.isInteger(m.recebida)))
        )
      default:
        return false
    }
  })()
  return valida ? { ok: true, mensagem: m as unknown as SaidaNotch } : { ok: false, motivo: 'invalida' }
}

/** Escreve uma mensagem como linha, com `v` sempre primeiro. */
export function escreveNotch(m: EntradaNotch | SaidaNotch): string {
  const { v, tipo, ...resto } = m
  return `${JSON.stringify({ v, tipo, ...resto })}\n`
}

/** Ferramentas que nunca se aprovam no notch, seja qual for o risco que o pedido trouxe. */
const SO_NO_APP_NOTCH = /^(cofre_|rodar_comando$)/

/**
 * Pedido que só se aprova no app, nunca no notch (#655): risco alto, ação que não volta, tudo do
 * cofre e comando no terminal. Recusar pode vir de qualquer lugar. O app de computador usa a
 * mesma regra para mostrar "abrir o app" no lugar de Permitir; o servidor recusa com 403.
 */
export function aprovaSoNoApp(ap: { risco: string; irreversivel?: boolean; ferramenta: string }): boolean {
  return ap.risco === 'alto' || Boolean(ap.irreversivel) || SO_NO_APP_NOTCH.test(ap.ferramenta)
}
