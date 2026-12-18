import {
  type Agente,
  AJUSTES_PADRAO,
  type Aprovacao,
  type Aviso,
  type CargoTime,
  type Conexao,
  type ContaIa,
  type Conversa,
  type Convite,
  type Delegacao,
  type Entrega,
  type Escopo,
  type Evento,
  type Execucao,
  type FerramentaApp,
  type Habilidade,
  type ItemCofre,
  type Maquina,
  type Memoria,
  type Mensagem,
  type MensagemAgendada,
  type Mudanca,
  type PaginaWiki,
  type Participante,
  type Proposta,
  type Reuniao,
  type Rotina,
  type Sessao,
  type Setor,
  type Tarefa,
  type TrechoReuniao,
  type Workspace,
} from '@broto/tipos'

export const MIN = 60_000

export const HORA = 60 * MIN

export const DIA = 24 * HORA

export const agora = () => Date.now()

export const espera = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

let seq = 0

export const novoId = (p: string) => `${p}${(++seq).toString(36)}${Math.random().toString(36).slice(2, 6)}`

export class ErroPedido extends Error {
  constructor(
    readonly status: number,
    msg: string,
    readonly extra: Record<string, unknown> = {},
  ) {
    super(msg)
  }
}

export function codigoDemo(codigo: unknown) {
  const c = String(codigo ?? '').replace(/\s/g, '')
  if (!c) throw new ErroPedido(401, 'Digite o código do seu app autenticador.', { precisaCodigo: true })
  if (!/^\d{6}$/.test(c))
    throw new ErroPedido(401, 'Esse código não confere. Use o mais recente.', { precisaCodigo: true })
}

export interface PessoaD {
  id: string
  nome: string
  email: string
  cargo: 'dono' | 'admin' | 'membro'
  cargos: string[]
  setores?: string[]
  escopo?: Escopo | null
  foto?: string | null
  idioma?: 'pt-BR' | 'en' | 'es'
  doisFatores?: boolean
  criadoEm: number
}

export const eu: PessoaD = {
  id: 'p-enrick',
  nome: 'Enrick Santos',
  email: 'enrick@broto.chat',
  cargo: 'dono',
  cargos: [],
  criadoEm: agora() - 40 * DIA,
}

export const pessoas: PessoaD[] = [
  eu,
  {
    id: 'p-marina',
    nome: 'Marina Costa',
    email: 'marina@broto.chat',
    cargo: 'admin',
    cargos: [],
    criadoEm: agora() - 30 * DIA,
  },
  {
    id: 'p-caio',
    nome: 'Caio Lima',
    email: 'caio@broto.chat',
    cargo: 'membro',
    cargos: ['ct-lider'],
    criadoEm: agora() - 12 * DIA,
  },
  {
    id: 'p-julia',
    nome: 'Júseiva Reis',
    email: 'julia@broto.chat',
    cargo: 'membro',
    cargos: ['ct-vendas'],
    criadoEm: agora() - 8 * DIA,
  },
]

export const membrosDemo = () =>
  pessoas.map(({ id, nome, email, cargo, cargos, setores: s, escopo }) => ({
    id,
    nome,
    email,
    cargo,
    cargos,
    setores: s ?? [],
    escopo: escopo ?? null,
  }))

export const convites: Convite[] = []

export const sessoesDemo: Sessao[] = [
  {
    id: 's-este',
    tipo: 'navegador',
    nome: 'Este navegador',
    criadoEm: agora() - 3 * DIA,
    usadoEm: agora(),
    expiraEm: agora() + 27 * DIA,
    atual: true,
  },
  {
    id: 's-celular',
    tipo: 'navegador',
    nome: 'Safari no iOS',
    criadoEm: agora() - 9 * DIA,
    usadoEm: agora() - 20 * HORA,
    expiraEm: agora() + 21 * DIA,
    atual: false,
  },
]

export const ws: Workspace = {
  id: 'broto',
  nome: 'Time Broto',
  criadoEm: agora() - 40 * DIA,
  ajustes: { ...AJUSTES_PADRAO },
}

export const agentes: Agente[] = []

export const setores: Setor[] = []

export const cargosTime: CargoTime[] = [
  {
    id: 'ct-lider',
    workspaceId: 'broto',
    nome: 'Líder de área',
    cor: 'violet',
    descricao: 'Organiza a equipe e aprova o trabalho dos agentes da área',
    permissoes: ['equipe.organizar', 'agentes.aprovar', 'custos.ver'],
    criadoEm: agora() - 20 * DIA,
  },
  {
    id: 'ct-vendas',
    workspaceId: 'broto',
    nome: 'Vendas',
    cor: 'orange',
    descricao: 'Fala com os agentes de vendas e conecta o CRM',
    permissoes: ['apps.conectar'],
    criadoEm: agora() - 8 * DIA,
  },
]

export const conversas: (Conversa & { lidaEm: number })[] = []

export const participantes = new Map<string, Participante[]>()

export const mensagens: Mensagem[] = []

export const execucoes: Execucao[] = []

export const delegacoes: Delegacao[] = []

export const aprovacoes: Aprovacao[] = []

export const mudancasDemo: Mudanca[] = []

export const propostasDemo: Proposta[] = []

export const tarefas: Tarefa[] = []

export const rotinas: Rotina[] = []

export const entregas: Entrega[] = []

export const eventos: Evento[] = []

export const discos = new Map<string, Map<string, string>>()

export const memorias: Memoria[] = []

export const habilidades: Habilidade[] = []

export const agendadas: MensagemAgendada[] = []

export const reunioesDemo: Reuniao[] = []

export const trechosDemo: TrechoReuniao[] = []

export const contaDemo = (o: Partial<ContaIa> & Pick<ContaIa, 'id' | 'provedor' | 'apelido'>): ContaIa => ({
  workspaceId: 'w-demo',
  email: '',
  plano: '',
  ordem: 0,
  estado: 'ativa',
  limiteAte: null,
  ultimos4: '',
  criadoPor: null,
  criadoEm: Date.now() - 20 * 86_400_000,
  atualizadoEm: Date.now(),
  removidaEm: null,
  ...o,
})

export const contasIa: ContaIa[] = [
  contaDemo({
    id: 'ci-1',
    provedor: 'claude-code',
    apelido: 'Claude do trabalho',
    email: 'enrick@broto.chat',
    plano: 'max',
    ordem: 0,
  }),
  contaDemo({
    id: 'ci-2',
    provedor: 'claude-code',
    apelido: 'Claude pessoal',
    email: 'enrick@gmail.com',
    plano: 'pro',
    ordem: 1,
    estado: 'limite',
    limiteAte: Date.now() + 2 * 3_600_000,
  }),
  contaDemo({ id: 'ci-3', provedor: 'anthropic', apelido: 'API do time', ordem: 2 }),
]

export const conexoes: Conexao[] = []

export const caixaEstado = { vistaEm: agora() - 5 * HORA, arquivadas: [] as string[] }

export const verificacoesDeExemplo = [
  ...Array.from({ length: 18 }, (_, i) => ({
    criadoEm: agora() - i * 5 * HORA,
    dados: {
      repositorio: 'time-broto/site',
      ok: i % 6 !== 2,
      portoesFalhos: i % 6 === 2 ? ['testes'] : [],
      regras: 0,
    },
  })),
  ...Array.from({ length: 7 }, (_, i) => ({
    criadoEm: agora() - (i + 1) * 9 * HORA,
    dados: { repositorio: 'time-broto/app', ok: i % 3 !== 0, portoesFalhos: [], regras: i % 3 === 0 ? 1 : 0 },
  })),
]

export const f = (nome: string, titulo: string, soLeitura: boolean, destrutiva = false): FerramentaApp => ({
  nome,
  titulo,
  descricao: titulo,
  parametros: { type: 'object', properties: {} },
  soLeitura,
  destrutiva,
  impressao: `demo-${nome}`,
})

export const FERRAMENTAS_DEMO: Record<string, FerramentaApp[]> = {
  github: [
    f('search_issues', 'Buscar issues', true),
    f('get_pull_request', 'Ler pull request', true),
    f('list_commits', 'Listar commits', true),
    f('create_issue', 'Criar issue', false),
    f('add_issue_comment', 'Comentar na issue', false),
    f('merge_pull_request', 'Fazer merge do pull request', false, true),
  ],
  slack: [
    f('slack_search_public', 'Buscar mensagens', true),
    f('slack_read_channel', 'Ler canal', true),
    f('slack_read_thread', 'Ler thread', true),
    f('slack_send_message', 'Mandar mensagem', false),
    f('slack_add_reaction', 'Reagir', false),
  ],
  notion: [
    f('notion-search', 'Buscar no Notion', true),
    f('notion-fetch', 'Ler página', true),
    f('notion-create-pages', 'Criar página', false),
    f('notion-update-page', 'Editar página', false),
  ],
  linear: [f('list_issues', 'Listar issues', true), f('create_issue', 'Criar issue', false)],
  atlassian: [
    f('searchJiraIssuesUsingJql', 'Buscar no Jira', true),
    f('createJiraIssue', 'Criar issue', false),
  ],
  asana: [f('asana_search_tasks', 'Buscar tarefas', true), f('asana_create_task', 'Criar tarefa', false)],
  sentry: [f('search_issues', 'Buscar erros', true), f('get_issue_details', 'Ler erro', true)],
  context7: [
    f('resolve-library-id', 'Achar biblioteca', true),
    f('get-library-docs', 'Ler documentação', true),
  ],
  playwright: [
    f('browser_navigate', 'Abrir página', false),
    f('browser_snapshot', 'Ler a página', true),
    f('browser_click', 'Clicar', false),
    f('browser_type', 'Digitar', false),
  ],
  arquivos: [
    f('list_directory', 'Listar pasta', true),
    f('read_text_file', 'Ler arquivo', true),
    f('write_file', 'Escrever arquivo', false),
  ],
  mcp: [f('consultar', 'Consultar', true), f('registrar', 'Registrar', false)],
}

export const ouvintes = new Set<(a: Aviso, id: string) => void>()
export const recargas = new Set<(motivo: string) => void>()
// como no servidor de verdade: cada aviso sai numerado, com a época desta demonstração
let numeroAviso = 0

export const avisa = (a: Aviso) => {
  const id = `de000000.${++numeroAviso}`
  for (const o of ouvintes) o(structuredClone(a), id)
}

/** Simula o servidor que não consegue retomar (reiniciou, queda longa): a tela relê o que mostra. */
export function pedeRecarregue(motivo = 'outro-servidor') {
  for (const r of recargas) r(motivo)
}

export const paginas: PaginaWiki[] = []

export const maquinas: Maquina[] = []

export const cofre: ItemCofre[] = []

export const assumidas = new Map<string, string>()

export const continuacoes = new Map<string, () => void>()

export const paradas = new Set<string>()

export const filas = new Map<string, Promise<void>>()

export const esperasDelegacao = new Map<string, (d: Delegacao) => void>()
