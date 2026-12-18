import {
  ACESSOS_PADRAO,
  type Acesso,
  type Agente,
  AJUSTES_PADRAO,
  type Aprovacao,
  type Aviso,
  aplicaModelo,
  CATALOGO_APPS,
  type CargoTime,
  type Conexao,
  type ContaIa,
  type Conversa,
  type Convite,
  categoriaDe,
  custo,
  DELEGACAO_ABERTA,
  type Delegacao,
  decide as decideAutonomia,
  descreveQuandoGithub,
  type Entrega,
  type Escopo,
  type Evento,
  type Execucao,
  type FerramentaApp,
  GRUPOS_FERRAMENTAS,
  HABILIDADES_PRONTAS,
  type Habilidade,
  type ItemCofre,
  type ItemGestao,
  inicioDoMes,
  limiteDe,
  type Maquina,
  type Memoria,
  type Mensagem,
  type MensagemAgendada,
  type Mudanca,
  type PaginaWiki,
  type Parte,
  type Participante,
  type Passo,
  POLITICA_VAZIA,
  PROVEDORES,
  type Proposta,
  pontuaNota,
  QUEM_FALA_PADRAO,
  REGRAS_CEREBRO_PADRAO,
  type Reuniao,
  type Risco,
  type Rotina,
  type Sessao,
  type Setor,
  SSO_PADRAO,
  somaUsoPorPessoa,
  type Tarefa,
  TODAS_PERMISSOES,
  type TrechoReuniao,
  verificaPorRegras,
  type Workspace,
} from '@broto/tipos'
import { descreve, proxima } from '@broto/tipos/cron'
import { falasAntigasDoGeral } from './conversaLonga'
import { AREAS } from './rotas/indice'

export const MIN = 60_000
export const HORA = 60 * MIN
export const DIA = 24 * HORA
export const agora = () => Date.now()
const espera = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
let seq = 0
export const novoId = (p: string) => `${p}${(++seq).toString(36)}${Math.random().toString(36).slice(2, 6)}`

export class ErroPedido extends Error {
  constructor(
    readonly status: number,
    msg: string,
    /** campos a mais no corpo do erro (ex.: precisaCodigo) */
    readonly extra: Record<string, unknown> = {},
  ) {
    super(msg)
  }
}

/** Na demonstração qualquer código de 6 números serve; sem código, pede como o servidor (#597). */
function codigoDemo(codigo: unknown) {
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
  /** cargos do time */
  cargos: string[]
  /** setores de que faz parte e o que vê (null: o padrão do workspace) */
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
// ?saiu abre a demonstração já fora da conta, na tela de entrar
let logado = typeof location === 'undefined' || !new URLSearchParams(location.search).has('saiu')
export const convites: Convite[] = []
const sessoesDemo: Sessao[] = [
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

/** A mesma gestão do motor, em memória: aplica um item e guarda antes e depois no histórico. */
export function aplicaDemo(
  item: ItemGestao,
  autor: { tipo: 'pessoa' | 'agente'; id: string },
  propostaId: string | null,
  motivo = '',
) {
  const base = {
    id: novoId('mu'),
    workspaceId: ws.id,
    autorTipo: autor.tipo,
    autorId: autor.id,
    emNomeDe: eu.id,
    execucaoId: null,
    propostaId,
    motivo,
    desfeitaEm: null,
    desfeitaPor: null,
    criadoEm: agora(),
  }
  let m: Mudanca
  if (item.tipo === 'criar_agente') {
    const { autonomia, ...resto } = item.dados
    const a = criaAgente({ ...resto, responsavelId: eu.id })
    if (autonomia) a.autonomia = { ...a.autonomia, ...autonomia }
    avisa({ tipo: 'agente', agente: a })
    m = {
      ...base,
      alvoTipo: 'agente',
      alvoId: a.id,
      alvoNome: a.nome,
      acao: 'criar',
      antes: null,
      depois: item.dados,
    }
  } else if (item.tipo === 'alterar_agente') {
    const a = agente(item.agenteId)
    if (!a) throw new ErroPedido(404, 'Agente não encontrado.')
    const d: Record<string, unknown> = { ...item.dados }
    if (item.dados.autonomia) d.autonomia = { ...a.autonomia, ...item.dados.autonomia }
    const antes = Object.fromEntries(Object.keys(d).map((k) => [k, a[k as keyof Agente]]))
    Object.assign(a, d)
    avisa({ tipo: 'agente', agente: a })
    m = { ...base, alvoTipo: 'agente', alvoId: a.id, alvoNome: a.nome, acao: 'alterar', antes, depois: d }
  } else if (item.tipo === 'alterar_ajustes') {
    const antes = Object.fromEntries(
      Object.keys(item.dados).map((k) => [k, ws.ajustes[k as keyof typeof ws.ajustes]]),
    )
    Object.assign(ws.ajustes, item.dados)
    m = {
      ...base,
      alvoTipo: 'workspace',
      alvoId: ws.id,
      alvoNome: ws.nome,
      acao: 'alterar',
      antes,
      depois: item.dados,
    }
  } else if (item.tipo === 'criar_rotina') {
    const r = criaRotina({ agenteId: item.agenteId, ...item.dados })
    avisa({ tipo: 'rotina', rotina: r })
    m = {
      ...base,
      alvoTipo: 'rotina',
      alvoId: r.id,
      alvoNome: r.nome,
      acao: 'criar',
      antes: null,
      depois: item.dados,
    }
  } else m = aplicaEquipeDemo(item, base)
  mudancasDemo.unshift(m)
  avisa({ tipo: 'mudanca', mudanca: m })
  return m
}

/** Pessoas, cargos, setores e apps na demonstração (o resto só na versão instalada). */
function aplicaEquipeDemo(
  item: ItemGestao,
  base: Omit<Mudanca, 'alvoTipo' | 'alvoId' | 'alvoNome' | 'acao' | 'antes' | 'depois'>,
): Mudanca {
  const so = (o: object, ks: string[]) =>
    Object.fromEntries(ks.map((k) => [k, (o as Record<string, unknown>)[k]]))
  if (item.tipo === 'convidar_pessoa') {
    const cv: Convite = {
      id: novoId('cv'),
      workspaceId: ws.id,
      email: item.dados.email,
      cargo: item.dados.cargo,
      token: novoId('t'),
      criadoPor: eu.id,
      criadoEm: agora(),
      aceitoEm: null,
    }
    convites.unshift(cv)
    avisa({ tipo: 'membros' })
    return {
      ...base,
      alvoTipo: 'convite',
      alvoId: cv.id,
      alvoNome: cv.email,
      acao: 'criar',
      antes: null,
      depois: { ...item.dados },
    }
  }
  if (item.tipo === 'alterar_pessoa') {
    const pe = pessoas.find((x) => x.id === item.pessoaId)
    if (!pe) throw new ErroPedido(404, 'Pessoa não encontrada.')
    const antes = so({ ...pe, setores: pe.setores ?? [], escopo: pe.escopo ?? null }, Object.keys(item.dados))
    Object.assign(pe, item.dados)
    avisa({ tipo: 'membros' })
    return {
      ...base,
      alvoTipo: 'pessoa',
      alvoId: pe.id,
      alvoNome: pe.nome,
      acao: 'alterar',
      antes,
      depois: { ...item.dados },
    }
  }
  if (item.tipo === 'criar_cargo') {
    const ct: CargoTime = {
      id: novoId('ct'),
      workspaceId: ws.id,
      nome: item.dados.nome,
      cor: item.dados.cor ?? 'bleu',
      descricao: item.dados.descricao ?? '',
      permissoes: item.dados.permissoes ?? [],
      criadoEm: agora(),
    }
    cargosTime.push(ct)
    avisa({ tipo: 'cargoTime', cargo: ct })
    return {
      ...base,
      alvoTipo: 'cargo',
      alvoId: ct.id,
      alvoNome: ct.nome,
      acao: 'criar',
      antes: null,
      depois: { ...item.dados },
    }
  }
  if (item.tipo === 'alterar_cargo') {
    const ct = cargosTime.find((x) => x.id === item.cargoId)
    if (!ct) throw new ErroPedido(404, 'Cargo não encontrado.')
    const antes = so(ct, Object.keys(item.dados))
    Object.assign(ct, item.dados)
    avisa({ tipo: 'cargoTime', cargo: ct })
    return {
      ...base,
      alvoTipo: 'cargo',
      alvoId: ct.id,
      alvoNome: ct.nome,
      acao: 'alterar',
      antes,
      depois: { ...item.dados },
    }
  }
  if (item.tipo === 'criar_setor') {
    const st: Setor = {
      id: novoId('se'),
      workspaceId: ws.id,
      nome: item.dados.nome,
      cor: item.dados.cor ?? 'ouro',
      responsavelId: item.dados.responsavelId ?? eu.id,
      substitutoId: item.dados.substitutoId ?? null,
      supervisorId: null,
      autonomia: { modo: null, regras: [], temporario: null },
      ordem: setores.length,
      criadoEm: agora(),
    }
    setores.push(st)
    avisa({ tipo: 'setor', setor: st })
    return {
      ...base,
      alvoTipo: 'setor',
      alvoId: st.id,
      alvoNome: st.nome,
      acao: 'criar',
      antes: null,
      depois: { ...item.dados },
    }
  }
  if (item.tipo === 'alterar_conexao') {
    const cx = conexoes.find((x) => x.id === item.conexaoId)
    if (!cx) throw new ErroPedido(404, 'App não encontrado.')
    const antes = {
      ...(item.dados.nome ? { nome: cx.nome } : {}),
      ...(item.dados.ligada !== undefined ? { ligada: cx.estado !== 'desligada' } : {}),
    }
    if (item.dados.nome) cx.nome = item.dados.nome
    if (item.dados.ligada !== undefined) cx.estado = item.dados.ligada ? 'ligada' : 'desligada'
    avisa({ tipo: 'conexao', conexao: cx })
    return {
      ...base,
      alvoTipo: 'conexao',
      alvoId: cx.id,
      alvoNome: cx.nome,
      acao: 'alterar',
      antes,
      depois: { ...item.dados },
    }
  }
  throw new ErroPedido(409, 'Na demonstração isto só vale na versão instalada.')
}
export const tarefas: Tarefa[] = []
export const rotinas: Rotina[] = []
export const entregas: Entrega[] = []
export const eventos: Evento[] = []
/** o "computador" de cada agente: caminho → conteúdo */
const discos = new Map<string, Map<string, string>>()
export const memorias: Memoria[] = []
export const habilidades: Habilidade[] = []
export const agendadas: MensagemAgendada[] = []

export const reunioesDemo: Reuniao[] = []
export const trechosDemo: TrechoReuniao[] = []
{
  const inicio = agora() - DIA - 3 * HORA
  const r: Reuniao = {
    id: 'reuniao-1',
    workspaceId: ws.id,
    pessoaId: eu.id,
    titulo: 'Planejamento do lançamento',
    notasInicio: '',
    serie: null,
    inicio,
    fim: inicio + 32 * 60_000,
    estado: 'pronta',
    notas: '- data do lançamento\n- quem escreve o anúncio',
    resumo:
      'Alinhamento da data e das tarefas do lançamento da nova versão.\n\n### Data\n- Data do lançamento: quinta-feira, 10h, depois da revisão de quarta.\n  - Se a revisão atrasar, passa para a segunda seguinte.\n\n### Anúncio\n- Quem escreve o anúncio: a Seiva, a partir das notas da versão.\n  - Texto curto no blog e no canal #geral.\n\n### Decisões\n- O lançamento não espera o app de celular.\n\n### Próximos passos\n- [ ] Seiva: rascunho do anúncio (quarta)\n- [ ] Beto: revisão final da versão (quarta)\n- [ ] Você: aprovar o texto (quinta, 9h)',
    modelo: 'geral',
    erro: null,
    evento: {
      id: 'demo-lancamento',
      provedor: 'google',
      link: 'https://meet.google.com/abc-defg-hij',
      participantes: [
        { nome: 'Você', email: 'voce@exemplo.com' },
        { nome: 'Beto', email: 'beto@exemplo.com' },
        { nome: 'Carla', email: 'carla@exemplo.com' },
      ],
    },
    criadaEm: inicio,
  }
  reunioesDemo.push(r)
  const falas: [TrechoReuniao['quem'], number, string][] = [
    ['eu', 4, 'Bom dia, pessoal. Hoje a ideia é fechar a data do lançamento e quem escreve o anúncio.'],
    ['outros', 11, 'Pela revisão, quinta-feira às dez funciona, se a gente revisar na quarta.'],
    ['outros', 19, 'E se a revisão atrasar, passa para a segunda seguinte.'],
    ['eu', 27, 'Fechado. O app de celular entra junto?'],
    ['outros', 33, 'Não, o lançamento não espera o celular, ele vem depois.'],
    [
      'eu',
      41,
      'Combinado. A Seiva rascunha o anúncio a partir das notas da versão e eu aprovo na quinta cedo.',
    ],
  ]
  for (const [quem, s, texto] of falas)
    trechosDemo.push({
      id: `t-${s}`,
      reuniaoId: r.id,
      quem,
      inicioMs: s * 1000,
      fimMs: s * 1000 + 6000,
      texto,
    })
}
// contas de IA de exemplo: duas contas Claude e uma chave (a demonstração não faz login de verdade)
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

/** Contratos conferidos nos projetos de exemplo, para o painel de operação. */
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

/** Ferramentas de exemplo de cada app (na demonstração não há servidor MCP de verdade). */
const f = (nome: string, titulo: string, soLeitura: boolean, destrutiva = false): FerramentaApp => ({
  nome,
  titulo,
  descricao: titulo,
  parametros: { type: 'object', properties: {} },
  soLeitura,
  destrutiva,
  // como num servidor de verdade: a definição tem impressão, e só com ela algo vale como leitura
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

export function criaConexao(app: string, d: Partial<Conexao> = {}): Conexao {
  const m = CATALOGO_APPS.find((x) => x.id === app)
  const nome = d.nome ?? m?.nome ?? 'App'
  const base = (app === 'mcp' ? nome : app)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 24)
  let slug = base || 'app'
  for (let i = 2; conexoes.some((c) => c.slug === slug); i++) slug = `${base}${i}`
  const c: Conexao = {
    id: novoId('cx'),
    workspaceId: ws.id,
    app,
    nome,
    slug,
    transporte: m?.transporte ?? 'http',
    url: m?.url ?? '',
    args: m?.args ?? [],
    autenticacao: m?.autenticacao ?? 'nenhuma',
    estado: 'ligada',
    erro: null,
    ferramentas: FERRAMENTAS_DEMO[app] ?? FERRAMENTAS_DEMO.mcp ?? [],
    criadoEm: agora(),
    atualizadoEm: agora(),
    ...d,
    cabecalhos: d.cabecalhos ?? [],
  }
  conexoes.push(c)
  return c
}

const conexaoDoApp = (a: Agente, app: string) =>
  conexoes.find(
    (c) => c.app === app && c.estado === 'ligada' && (a.acessos[`app:${c.id}`] ?? 'nenhum') !== 'nenhum',
  )

// ---- tempo real

const ouvintes = new Set<(a: Aviso) => void>()
export const avisa = (a: Aviso) => {
  for (const o of ouvintes) o(structuredClone(a))
}

/** EventSource de mentira: entrega os avisos do servidor em memória. */
export class FonteDemo {
  onerror: ((e: Event) => void) | null = null
  private ls = new Map<string, Set<(e: MessageEvent) => void>>()
  private ouvinte = (a: Aviso) => this.dispara('aviso', a)
  constructor(_url: string) {
    ouvintes.add(this.ouvinte)
    setTimeout(() => this.dispara('pronto', {}), 30)
  }
  addEventListener(tipo: string, f: (e: MessageEvent) => void) {
    if (!this.ls.has(tipo)) this.ls.set(tipo, new Set())
    this.ls.get(tipo)?.add(f)
  }
  removeEventListener(tipo: string, f: (e: MessageEvent) => void) {
    this.ls.get(tipo)?.delete(f)
  }
  close() {
    ouvintes.delete(this.ouvinte)
  }
  private dispara(tipo: string, dados: unknown) {
    const ev = new MessageEvent(tipo, { data: JSON.stringify(dados) })
    for (const f of this.ls.get(tipo) ?? []) f(ev)
  }
}

// ---- repositórios

export function registra(
  tipo: string,
  resumo: string,
  ator: { tipo: Evento['atorTipo']; id: string | null },
  dados: Record<string, unknown> = {},
) {
  eventos.unshift({
    id: novoId('ev'),
    workspaceId: ws.id,
    tipo,
    atorTipo: ator.tipo,
    atorId: ator.id,
    iniciador: ator.tipo === 'pessoa' ? 'pessoa' : 'nao_registrado',
    iniciadorId: ator.tipo === 'pessoa' ? ator.id : null,
    resumo,
    dados,
    criadoEm: agora(),
  })
}

export const disco = (agenteId: string) => {
  let d = discos.get(agenteId)
  if (!d) {
    d = new Map()
    discos.set(agenteId, d)
  }
  return d
}

export function criaAgente(d: Partial<Agente> & { nome: string }, criadoEm = agora()): Agente {
  const a: Agente = {
    id: d.id ?? novoId('ag'),
    workspaceId: ws.id,
    nome: d.nome,
    funcao: d.funcao ?? '',
    cor: d.cor ?? 'ouro',
    expressao: d.expressao ?? 'neutre',
    instrucoes: d.instrucoes ?? '',
    provedor: d.provedor ?? 'anthropic',
    modelo: d.modelo ?? 'claude-sonnet-5-5',
    esforco: d.esforco ?? 'medio',
    reserva: d.reserva ?? null,
    acessos: { ...ACESSOS_PADRAO, ...(d.acessos ?? {}) },
    sempreAprovado: d.sempreAprovado ?? [],
    autonomia: d.autonomia ?? { ...POLITICA_VAZIA },
    estado: d.estado ?? 'parado',
    estadoDesde: criadoEm,
    atividade: d.atividade ?? '',
    responsavelId: d.responsavelId === undefined ? eu.id : d.responsavelId,
    setorId: d.setorId ?? null,
    respondeA: d.respondeA ?? null,
    quemFala: d.quemFala ?? QUEM_FALA_PADRAO,
    criadoPor: d.responsavelId ?? eu.id,
    maquinaId: d.maquinaId ?? null,
    pausado: d.pausado ?? false,
    somenteLocal: false,
    modeloReserva: [],
    contaIaId: null,
    politicaTroca: 'perguntar',
    limiteMensal: d.limiteMensal ?? null,
    limiteExecucoes: d.limiteExecucoes ?? null,
    sitesLiberados: d.sitesLiberados ?? null,
    chapeu: d.chapeu ?? 'nenhum',
    arquivado: false,
    criadoEm,
  }
  agentes.push(a)
  return a
}

export const agente = (id: string) => agentes.find((a) => a.id === id) ?? null
export const agentePorNome = (nome: string) =>
  agentes.find((a) => !a.arquivado && a.nome.toLowerCase() === nome.toLowerCase()) ?? null

function defineEstado(a: Agente, estado: Agente['estado'], atividade = '') {
  a.estado = estado
  a.estadoDesde = agora()
  a.atividade = atividade
  avisa({ tipo: 'agente', agente: a })
  if (estado === 'respondeu' || estado === 'falhou') {
    setTimeout(() => {
      if (a.estado === estado) defineEstado(a, 'parado')
    }, 8000)
  }
}

export function criaConversa(
  tipo: Conversa['tipo'],
  nome: string,
  parts: Participante[],
  extra: { id?: string; descricao?: string; agenteId?: string | null; criadoEm?: number } = {},
) {
  const c = {
    id: extra.id ?? novoId('cv'),
    workspaceId: ws.id,
    tipo,
    nome,
    descricao: extra.descricao ?? '',
    agenteId: extra.agenteId ?? null,
    criadoEm: extra.criadoEm ?? agora(),
    lidaEm: agora(),
  }
  conversas.push(c)
  participantes.set(c.id, parts)
  return c
}

export function direta(a: Agente) {
  const c = conversas.find((x) => x.tipo === 'direta' && x.agenteId === a.id)
  if (c) return c
  return criaConversa(
    'direta',
    a.nome,
    [
      { tipo: 'pessoa', id: eu.id },
      { tipo: 'agente', id: a.id },
    ],
    { agenteId: a.id, id: `cv-dm-${a.id}` },
  )
}

export const adicionaParticipante = (conversaId: string, p: Participante) => {
  const l = participantes.get(conversaId) ?? []
  if (!l.some((x) => x.tipo === p.tipo && x.id === p.id)) l.push(p)
  participantes.set(conversaId, l)
}

export function criaMensagem(
  d: Pick<Mensagem, 'conversaId' | 'autorTipo' | 'autorId' | 'texto'> &
    Partial<Pick<Mensagem, 'threadId' | 'partes' | 'execucaoId' | 'criadoEm'>>,
): Mensagem {
  const m: Mensagem = {
    id: novoId('m'),
    threadId: null,
    partes: [],
    execucaoId: null,
    criadoEm: agora(),
    ...d,
  }
  mensagens.push(m)
  return m
}

export function conversaParaLista(c: (typeof conversas)[number]): Conversa {
  const { lidaEm, ...resto } = c
  const topo = mensagens.filter((m) => m.conversaId === c.id && !m.threadId)
  return {
    ...resto,
    ultimaEm: topo.reduce((x, m) => Math.max(x, m.criadoEm), 0) || c.criadoEm,
    naoLidas: topo.filter((m) => m.criadoEm > lidaEm && !(m.autorTipo === 'pessoa' && m.autorId === eu.id))
      .length,
    previa: (() => {
      const u = topo.reduce<Mensagem | null>((x, m) => (!x || m.criadoEm > x.criadoEm ? m : x), null)
      return u ? { texto: u.texto.slice(0, 160), autorTipo: u.autorTipo, autorId: u.autorId } : null
    })(),
  }
}

export function criaExecucao(
  d: Pick<Execucao, 'agenteId' | 'pedido'> &
    Partial<
      Pick<Execucao, 'conversaId' | 'threadId' | 'tarefaId' | 'rotinaId' | 'titulo' | 'criadoEm' | 'pessoaId'>
    >,
): Execucao {
  const e: Execucao = {
    id: novoId('ex'),
    workspaceId: ws.id,
    conversaId: null,
    threadId: null,
    tarefaId: null,
    rotinaId: null,
    titulo: d.titulo ?? resumoDe(d.pedido),
    estado: 'na_fila',
    passos: [],
    tokensEntrada: 0,
    tokensSaida: 0,
    erro: null,
    delegacaoId: null,
    tentativas: 0,
    tentarEm: null,
    provedor: null,
    modelo: null,
    contaId: null,
    criadoEm: agora(),
    atualizadoEm: agora(),
    pessoaId: agente(d.agenteId)?.responsavelId ?? null,
    ...d,
  }
  execucoes.unshift(e)
  return e
}

export const resumoDe = (t: string) => {
  const s = t
    .replace(/@[\p{L}\d_-]+/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
  return s.length > 60 ? `${s.slice(0, 57)}…` : s || 'Pedido'
}

export function criaTarefa(d: Partial<Tarefa> & { titulo: string }): Tarefa {
  const t: Tarefa = {
    id: novoId('tf'),
    workspaceId: ws.id,
    numero: tarefas.reduce((x, y) => Math.max(x, y.numero), 0) + 1,
    descricao: '',
    estado: 'a_fazer',
    agenteId: null,
    criadaPor: eu.id,
    conversaId: null,
    prioridade: 'normal',
    arquivada: false,
    comentarios: [],
    plano: [],
    provas: [],
    progresso: [],
    continuar: true,
    voltas: 0,
    criadoEm: agora(),
    atualizadoEm: agora(),
    ...d,
    prazo: d.prazo ?? null,
  }
  tarefas.push(t)
  return t
}

export function criaRotina(
  d: Partial<Rotina> & Pick<Rotina, 'agenteId' | 'nome' | 'quando' | 'instrucao'>,
): Rotina {
  const r: Rotina = {
    id: novoId('rt'),
    workspaceId: ws.id,
    conversaId: null,
    ativa: true,
    proximaEm:
      d.proximaEm !== undefined || d.quando === 'uma vez' || d.gatilho === 'webhook'
        ? (d.proximaEm ?? null)
        : proxima(d.quando, agora(), ws.ajustes.fuso),
    ultimaEm: null,
    ultimoEstado: null,
    gatilho: 'agenda',
    token: null,
    temEndereco: d.gatilho === 'webhook',
    criadoEm: agora(),
    ...d,
  }
  rotinas.push(r)
  return r
}

export const comDescricao = (r: Rotina) => ({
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

export function criaMemoria(a: Agente, texto: string, origem: Memoria['origem'], criadoEm = agora()) {
  const m: Memoria = {
    id: novoId('me'),
    workspaceId: ws.id,
    agenteId: a.id,
    texto,
    origem,
    estado: 'ativa',
    criadoEm,
  }
  memorias.push(m)
  return m
}

export const paginas: PaginaWiki[] = []

// ---- máquinas e cofre

export const maquinas: Maquina[] = []
export const cofre: ItemCofre[] = []
export const assumidas = new Map<string, string>()

export function criaMaquinaDemo(
  nome: string,
  tipo: Maquina['tipo'],
  ligada: boolean,
  criadoEm = agora(),
): Maquina {
  const mq: Maquina = {
    id: novoId('mq'),
    workspaceId: ws.id,
    nome,
    tipo,
    estado: ligada ? 'ligada' : 'nova',
    sistema: ligada
      ? {
          so: 'Linux',
          host: tipo === 'servidor' ? 'broto-servidor' : 'notebook-enrick',
          cpus: tipo === 'servidor' ? 4 : 8,
          memoriaMb: tipo === 'servidor' ? 8192 : 16384,
          tela: true,
          navegador: true,
          versao: '0.1.0',
        }
      : null,
    ultimoSinal: ligada ? agora() : null,
    erro: null,
    nuvem: null,
    criadoEm,
  }
  maquinas.push(mq)
  return mq
}

export function criaItemCofreDemo(
  d: Partial<ItemCofre> & Pick<ItemCofre, 'tipo' | 'nome'>,
  criadoEm = agora(),
): ItemCofre {
  const it: ItemCofre = {
    id: novoId('cf'),
    workspaceId: ws.id,
    tipo: d.tipo,
    nome: d.nome,
    site: d.site ?? '',
    usuario: d.usuario ?? '',
    descricao: d.descricao ?? '',
    agentes: d.agentes ?? null,
    expiraEm: d.expiraEm ?? null,
    criadoPor: eu.id,
    criadoEm,
    atualizadoEm: criadoEm,
    usadoEm: d.usadoEm ?? null,
  }
  cofre.push(it)
  return it
}

export const nomeDeSlug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)

export function slugLivre(base: string) {
  let s = base || 'pagina'
  for (let i = 2; paginas.some((p) => p.slug === s); i++) s = `${base}-${i}`
  return s
}

export const ordenaPaginas = () =>
  paginas.sort((x, y) => Number(y.fixada) - Number(x.fixada) || y.atualizadoEm - x.atualizadoEm)

export function criaPagina(
  titulo: string,
  corpo: string,
  autor: { tipo: PaginaWiki['autorTipo']; id: string },
  d: Partial<PaginaWiki> = {},
) {
  const p: PaginaWiki = {
    id: novoId('wk'),
    workspaceId: ws.id,
    slug: slugLivre(nomeDeSlug(titulo)),
    titulo,
    corpo,
    autorTipo: autor.tipo,
    autorId: autor.id,
    editorTipo: autor.tipo,
    editorId: autor.id,
    fixada: false,
    sempre: false,
    tipo: 'nota',
    resumo: '',
    tags: [],
    setorId: null,
    estado: 'ativa',
    proposta: null,
    criadoEm: agora(),
    atualizadoEm: agora(),
    revisadaEm: d.atualizadoEm ?? agora(),
    ...d,
  }
  paginas.push(p)
  ordenaPaginas()
  return p
}

export const nomeDeHabilidade = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/^\/+/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)

export function criaHabilidade(d: Partial<Habilidade> & Pick<Habilidade, 'nome' | 'titulo' | 'instrucao'>) {
  const h: Habilidade = {
    id: novoId('hb'),
    workspaceId: ws.id,
    agenteId: null,
    descricao: '',
    usos: 0,
    criadoEm: agora(),
    atualizadoEm: agora(),
    ...d,
  }
  habilidades.push(h)
  return h
}

function criaEntrega(
  a: Agente,
  caminho: string,
  titulo: string,
  conteudo: string,
  execucaoId: string | null,
) {
  disco(a.id).set(caminho, conteudo)
  const e: Entrega = {
    id: novoId('en'),
    workspaceId: ws.id,
    agenteId: a.id,
    execucaoId,
    titulo,
    formato: caminho.split('.').pop() ?? 'md',
    caminho,
    tamanho: new Blob([conteudo]).size,
    fixada: false,
    criadoEm: agora(),
  }
  entregas.unshift(e)
  avisa({ tipo: 'entrega', entrega: e })
  return e
}

// ---- conteúdo dos arquivos

export function arquivoDeEntrega(id: string) {
  const e = entregas.find((x) => x.id === id)
  if (!e) return null
  return { titulo: e.titulo, caminho: e.caminho, conteudo: disco(e.agenteId).get(e.caminho) ?? '' }
}
export function arquivoDeAgente(agenteId: string, caminho: string) {
  const c = disco(agenteId).get(caminho)
  return c === undefined ? null : { titulo: caminho.split('/').pop() ?? caminho, caminho, conteudo: c }
}

// ---- os agentes trabalhando

interface Plano {
  passos: string[]
  /** pede a outro agente e espera a resposta (como o motor de verdade) */
  delega?: { para: Agente; pedido: string }
  /** ação que pede aprovação antes de seguir */
  aprova?: {
    ferramenta: string
    titulo: string
    resumo: string
    risco: Risco
    argumentos: Record<string, unknown>
    nivel?: 'ler' | 'escrever'
  }
  /** o que a ação faz e o texto final */
  conclui: (e: Execucao, a: Agente) => { texto: string; partes?: Parte[] }
  textoAntes?: string
}

export const continuacoes = new Map<string, () => void>()
const paradas = new Set<string>()
const filas = new Map<string, Promise<void>>()

export function enfileira(e: Execucao) {
  const antes = filas.get(e.agenteId) ?? Promise.resolve()
  const proxima = antes.then(() => roda(e)).catch(() => {})
  filas.set(e.agenteId, proxima)
}

function salva(e: Execucao, d: Partial<Execucao>) {
  Object.assign(e, d, { atualizadoEm: agora() })
  avisa({ tipo: 'execucao', execucao: e })
}

function posta(e: Execucao, a: Agente, texto: string, partes: Parte[]) {
  if (!e.conversaId) return
  const m = criaMensagem({
    conversaId: e.conversaId,
    threadId: e.threadId,
    autorTipo: 'agente',
    autorId: a.id,
    texto,
    partes,
    execucaoId: e.id,
  })
  avisa({ tipo: 'mensagem', conversaId: e.conversaId, mensagem: m })
}

async function anda(e: Execucao, a: Agente, textos: string[]) {
  for (const t of textos) {
    if (paradas.has(e.id)) return false
    const p: Passo = { texto: t, estado: 'rodando', em: agora() }
    salva(e, { passos: [...e.passos, p] })
    defineEstado(a, 'trabalhando', t)
    await espera(700 + Math.random() * 700)
    if (paradas.has(e.id)) return false
    salva(e, { passos: e.passos.map((x) => (x === p ? { ...x, estado: 'feito' } : x)) })
  }
  return true
}

async function roda(e: Execucao) {
  const a = agente(e.agenteId)
  if (!a || paradas.has(e.id)) return
  if (a.pausado) {
    const erro = `${a.nome} está pausado. Volte a ligar no perfil dele para continuar.`
    salva(e, { estado: 'falhou', erro })
    posta(e, a, '', [{ tipo: 'erro', texto: erro }])
    return
  }
  salva(e, { estado: 'rodando' })
  marcaDelegacaoDemo(e, 'trabalhando')
  defineEstado(a, 'pensando', e.titulo)
  await espera(900 + Math.random() * 600)
  if (paradas.has(e.id)) return

  const plano = planeja(e, a)
  if (!(await anda(e, a, plano.passos))) return

  if (plano.delega) {
    await delegaDemo(e, a, plano.delega.para, plano.delega.pedido)
    return
  }
  const veredito = plano.aprova ? vereditoDemo(a, plano.aprova) : null
  if (plano.aprova && veredito?.decisao === 'negar') {
    salva(e, {
      passos: [...e.passos, { texto: `${plano.aprova.titulo} (bloqueado)`, estado: 'falhou', em: agora() }],
    })
    termina(
      e,
      a,
      `Não fiz: ${veredito.motivo}. Se precisar, peça a quem cuida da autonomia para mudar a regra.`,
      [],
    )
    return
  }
  const verificado =
    plano.aprova && veredito?.verificar
      ? verificaPorRegras(
          {
            ferramenta: plano.aprova.ferramenta,
            categoria: categoriaDe({
              nome: plano.aprova.ferramenta,
              grupo: GRUPO_DEMO[plano.aprova.ferramenta] ?? '',
            }),
            risco: plano.aprova.risco,
            nivel: plano.aprova.nivel ?? 'escrever',
          },
          `${plano.aprova.ferramenta} ${plano.aprova.resumo}`,
          e.pedido,
        )
      : null
  if (plano.aprova && verificado && !verificado.permitir) {
    salva(e, {
      passos: [
        ...e.passos,
        { texto: `${plano.aprova.titulo} (barrado pelo verificador)`, estado: 'falhou', em: agora() },
      ],
    })
    termina(
      e,
      a,
      `O verificador do modo automático barrou "${plano.aprova.titulo}": ${verificado.motivo}. Não achei outro caminho seguro; se essa ação é mesmo o que você quer, me diga com essas palavras.`,
      [],
    )
    return
  }
  if (plano.aprova && veredito?.decisao === 'perguntar') {
    const ap: Aprovacao = {
      id: novoId('ap'),
      workspaceId: ws.id,
      execucaoId: e.id,
      agenteId: a.id,
      conversaId: e.conversaId,
      ferramenta: plano.aprova.ferramenta,
      argumentos: plano.aprova.argumentos,
      titulo: plano.aprova.titulo,
      resumo: plano.aprova.resumo,
      risco: plano.aprova.risco,
      motivo: veredito.motivo,
      liberavel: veredito.liberavel,
      estado: 'pendente',
      decididaPor: null,
      decididaEm: null,
      criadoEm: agora(),
    }
    aprovacoes.unshift(ap)
    marcaDelegacaoDemo(e, 'precisa_info')
    avisa({ tipo: 'aprovacao', aprovacao: ap })
    salva(e, {
      estado: 'esperando',
      passos: [...e.passos, { texto: ap.titulo, estado: 'esperando', em: agora() }],
    })
    posta(e, a, plano.textoAntes ?? 'Preciso do seu ok para continuar.', [
      { tipo: 'aprovacao', aprovacaoId: ap.id },
    ])
    defineEstado(a, 'esperando', ap.titulo)
    const decisao = await new Promise<'aprovada' | 'recusada'>((r) => {
      continuacoes.set(e.id, () => r(ap.estado === 'aprovada' ? 'aprovada' : 'recusada'))
    })
    continuacoes.delete(e.id)
    if (paradas.has(e.id)) return
    salva(e, {
      estado: 'rodando',
      passos: e.passos.map((x) =>
        x.estado === 'esperando' ? { ...x, estado: decisao === 'aprovada' ? 'feito' : 'falhou' } : x,
      ),
    })
    if (decisao === 'recusada') {
      defineEstado(a, 'pensando', e.titulo)
      await espera(800)
      termina(e, a, 'Tudo bem, não fiz. Se quiser outro caminho, é só pedir.', [])
      return
    }
    defineEstado(a, 'trabalhando', plano.aprova.titulo)
    await espera(1400)
  }
  if (paradas.has(e.id)) return
  const r = plano.conclui(e, a)
  termina(e, a, r.texto, r.partes ?? [])
}

function termina(e: Execucao, a: Agente, texto: string, partes: Parte[]) {
  const entrada = 1800 + Math.round(Math.random() * 5000)
  const saida = 300 + Math.round(Math.random() * 1500)
  const comPassos: Parte[] = e.passos.length
    ? [
        {
          tipo: 'passos',
          itens: e.passos.map((p) => ({ ...p, estado: p.estado === 'rodando' ? 'feito' : p.estado })),
        },
        ...partes,
      ]
    : partes
  posta(e, a, texto, comPassos)
  salva(e, { estado: 'pronta', tokensEntrada: entrada, tokensSaida: saida })
  defineEstado(a, 'respondeu')
  fechaDelegacaoDemo(e, 'concluida', texto)
  if (e.tarefaId) {
    const t = tarefas.find((x) => x.id === e.tarefaId)
    if (t) {
      Object.assign(t, { estado: 'revisao', atualizadoEm: agora() })
      avisa({ tipo: 'tarefa', tarefa: t })
    }
  }
  if (e.rotinaId) {
    const r = rotinas.find((x) => x.id === e.rotinaId)
    if (r) {
      r.ultimoEstado = 'pronta'
      avisa({ tipo: 'rotina', rotina: r })
    }
  }
}

/** A mesma política do motor: workspace, setor do agente e o próprio agente. */
function vereditoDemo(a: Agente, x: NonNullable<Plano['aprova']>) {
  const s = setores.find((st) => st.id === a.setorId)
  return decideAutonomia(
    {
      ferramenta: x.ferramenta,
      categoria: categoriaDe({ nome: x.ferramenta, grupo: GRUPO_DEMO[x.ferramenta] ?? '' }),
      risco: x.risco,
      nivel: x.nivel ?? 'escrever',
      ...(x.ferramenta === 'cofre_pedir' || x.ferramenta === 'pedir_ajuda_na_tela'
        ? { pedePessoa: true }
        : {}),
    },
    {
      workspace: ws.ajustes.autonomia,
      setor: s ? { nome: s.nome, politica: s.autonomia } : null,
      agente: { nome: a.nome, politica: a.autonomia, sempreAprovado: a.sempreAprovado },
    },
  )
}

const GRUPO_DEMO: Record<string, string> = {
  rodar_comando: 'comandos',
  escrever_arquivo: 'arquivos',
  chamar_api: 'web',
  cofre_pedir: 'cofre',
  navegador_preencher: 'computador',
  pedir_ajuda_na_tela: 'computador',
}

// ---- pedidos entre agentes (a mesma vida do motor: enviada, trabalhando, precisa_info, fim)

async function delegaDemo(e: Execucao, de: Agente, para: Agente, pedido: string) {
  const d: Delegacao = {
    id: novoId('dl'),
    workspaceId: ws.id,
    deAgenteId: de.id,
    paraAgenteId: para.id,
    origemExecucaoId: e.id,
    chamadaId: novoId('ch'),
    execucaoId: null,
    conversaId: e.conversaId,
    pedido,
    contexto: `A pessoa pediu: ${e.pedido.slice(0, 200)}`,
    espera: true,
    estado: 'enviada',
    resultado: '',
    erro: null,
    profundidade: 0,
    cadeia: [de.id],
    prazoEm: agora() + 30 * MIN,
    criadoEm: agora(),
    atualizadoEm: agora(),
  }
  delegacoes.unshift(d)
  avisa({ tipo: 'delegacao', delegacao: d })
  salva(e, {
    estado: 'esperando',
    passos: [...e.passos, { texto: `Pedir a ${para.nome}`, estado: 'esperando', em: agora() }],
  })
  posta(e, de, `Vou pedir a ${para.nome}, que cuida disso, e sigo com a resposta.`, [
    { tipo: 'delegacao', delegacaoId: d.id },
  ])
  defineEstado(de, 'trabalhando', `Esperando ${para.nome}`)
  const x = criaExecucao({
    agenteId: para.id,
    conversaId: e.conversaId,
    pedido: `${de.nome} pediu: ${pedido}`,
    titulo: `Pedido de ${de.nome}`,
  })
  x.delegacaoId = d.id
  Object.assign(d, { execucaoId: x.id })
  avisa({ tipo: 'execucao', execucao: x })
  const fim = await new Promise<Delegacao>((r) => {
    esperasDelegacao.set(d.id, r)
    roda(x)
  })
  esperasDelegacao.delete(d.id)
  if (paradas.has(e.id)) return
  salva(e, {
    estado: 'rodando',
    passos: e.passos.map((p) =>
      p.estado === 'esperando' ? { ...p, estado: fim.estado === 'concluida' ? 'feito' : 'falhou' } : p,
    ),
  })
  defineEstado(de, 'pensando', e.titulo)
  await espera(900)
  termina(
    e,
    de,
    fim.estado === 'concluida'
      ? `${para.nome} respondeu. Em resumo: ${fim.resultado.split('\n')[0]?.slice(0, 240) ?? ''}`
      : `${para.nome} não conseguiu (${fim.erro ?? fim.estado}). Quer que eu tente de outro jeito?`,
    [],
  )
}

export const esperasDelegacao = new Map<string, (d: Delegacao) => void>()

function marcaDelegacaoDemo(e: Execucao, estado: 'trabalhando' | 'precisa_info') {
  const d = delegacoes.find((x) => x.id === e.delegacaoId)
  if (!d || !DELEGACAO_ABERTA.includes(d.estado)) return
  Object.assign(d, { estado, atualizadoEm: agora() })
  avisa({ tipo: 'delegacao', delegacao: d })
}

function fechaDelegacaoDemo(e: Execucao, estado: 'concluida' | 'falhou' | 'cancelada', texto: string) {
  const d = delegacoes.find((x) => x.id === e.delegacaoId)
  if (!d || !DELEGACAO_ABERTA.includes(d.estado)) return
  Object.assign(d, estado === 'concluida' ? { estado, resultado: texto } : { estado, erro: texto }, {
    atualizadoEm: agora(),
  })
  avisa({ tipo: 'delegacao', delegacao: d })
  esperasDelegacao.get(d.id)?.(d)
}

const hora = (t: number) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

function planeja(e: Execucao, a: Agente): Plano {
  const pedido = (e.pedido.split(/(?:^|\n)(?:Pedido|Tarefa #\d+|Rotina agendada): /).pop() ?? e.pedido).trim()
  const baixo = pedido.toLowerCase()
  const acesso = (g: string): Acesso => a.acessos[g] ?? 'nenhum'
  const pedeA = pedido.match(
    /^(?:@\w+\s+)?(?:peça|pede|pedir|pergunte|pergunta)\s+(?:ao|à|a|para o|para a)\s+([A-ZÀ-Ú][\wÀ-ú]+)\s+(?:para |que |se )?(.+)$/is,
  )
  const alvoPedido = pedeA?.[1] ? agentes.find((x) => x.nome.toLowerCase() === pedeA[1]?.toLowerCase()) : null
  if (pedeA?.[2] && alvoPedido && alvoPedido.id !== a.id && acesso('conversas') !== 'nenhum')
    return {
      passos: [`Entendi que é com ${alvoPedido.nome}`],
      delega: { para: alvoPedido, pedido: pedeA[2].trim() },
      conclui: () => ({ texto: '' }),
    }
  const sem = (grupo: string, nome: string): Plano => ({
    passos: [],
    conclui: () => ({
      texto: `Não tenho acesso a ${nome}. Se quiser que eu faça isso, libere em **${a.nome} › Acesso › ${GRUPOS_FERRAMENTAS.find((g) => g.id === grupo)?.nome}**.`,
    }),
  })

  if (e.rotinaId) {
    return {
      passos: ['Li as instruções da rotina', 'Juntei o que mudou desde a última vez', 'Escrevi o resumo'],
      conclui: () => ({
        texto: `Rotina feita às ${hora(agora())}.\n\n- 3 tarefas andaram desde ontem (#2 foi para revisão)\n- 1 aprovação ainda espera você\n- Nenhum erro nas rotinas da noite\n\nSe quiser o detalhe de algum item, me chame na thread.`,
      }),
    }
  }

  // ADR 0059: o agente pede a mão da pessoa na tela (entrar numa conta, uma verificação de robô)
  if (/\b(entr[ae]|logue|captcha)\b.*\b(conta|painel)\b/.test(baixo)) {
    return {
      passos: ['Abri o painel no navegador', 'O site pediu para entrar na conta'],
      textoAntes:
        'O painel pede para entrar na conta da empresa, e isso só você pode fazer. Deixei a página de entrada aberta na minha tela.',
      aprova: {
        ferramenta: 'pedir_ajuda_na_tela',
        titulo: 'Preciso de você na tela: Entrar na conta da empresa no painel',
        resumo: '',
        risco: 'baixo',
        argumentos: {
          o_que: 'Entrar na conta da empresa no painel',
          detalhe: 'A página de entrada já está aberta. Se pedir um código, ele chega no seu celular.',
        },
      },
      conclui: () => ({
        texto:
          'Obrigada! Já estou dentro do painel e continuo daqui: olhei a tela de novo e sigo com o que você pediu.',
      }),
    }
  }

  if (/\b(peça|pede|pedir|precisa d[ae])\b.*\b(chave|senha|login|token)\b/.test(baixo)) {
    if (acesso('cofre') === 'nenhum') return sem('cofre', 'o cofre')
    const login = /\b(senha|login)\b/.test(baixo)
    const endereco = pedido.match(/https?:\/\/[^\s)]+/)?.[0]
    const nome = login
      ? endereco
        ? new URL(endereco).host
        : 'Login do site'
      : (pedido.match(/\b[A-Z][A-Z0-9_]{2,}\b/)?.[0] ?? 'CHAVE_API')
    return {
      passos: ['Olhei o cofre', `Não achei ${nome}`],
      textoAntes: `Não tenho ${login ? 'esse login' : 'essa chave'} no cofre. Pode guardar para mim? Vai direto para o cofre; eu não vejo o valor.`,
      aprova: {
        ferramenta: 'cofre_pedir',
        titulo: `Pedir ${login ? 'o login' : 'a chave'} "${nome}"`,
        resumo: '',
        risco: 'medio',
        argumentos: {
          tipo: login ? 'login' : 'chave',
          nome,
          ...(endereco ? { site: endereco } : {}),
          motivo: 'para fazer o que você pediu',
        },
      },
      conclui: () => ({
        texto: `Obrigada! ${nome} está no cofre e eu já posso usar ${login ? 'para entrar no site, digitando na minha tela' : 'nos meus comandos'}, sem ver o valor.`,
      }),
    }
  }

  // o braço direito também cuida de pessoas e cargos: convidar e organizar acessos viram proposta
  if (a.id === ws.ajustes.principalId && /\b(convid|cargo|acesso)/.test(baixo)) {
    const email = pedido.match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0] ?? 'marina@broto.chat'
    const julia = pessoas.find((x) => x.id === 'p-julia')
    return {
      passos: ['Vi quem pode o quê (ver_acessos)', 'Montei a proposta'],
      conclui: () => {
        const pr: Proposta = {
          id: novoId('pr'),
          workspaceId: ws.id,
          agenteId: a.id,
          execucaoId: e.id,
          conversaId: e.conversaId,
          titulo: 'Organizar o acesso do financeiro',
          porque: `Ninguém além de você vê os gastos. Um cargo Financeiro resolve; convido ${email} e dou o cargo de líder à Júseiva, que já aprova o trabalho de vendas.`,
          itens: [
            {
              tipo: 'criar_cargo',
              dados: {
                nome: 'Financeiro',
                cor: 'vert',
                descricao: 'Vê os gastos de todos e a auditoria',
                permissoes: ['custos.ver', 'auditoria.ver'],
              },
            },
            { tipo: 'convidar_pessoa', dados: { email, cargo: 'membro' } },
            ...(julia
              ? [
                  {
                    tipo: 'alterar_pessoa' as const,
                    pessoaId: julia.id,
                    alvo: julia.nome,
                    dados: { cargos: [...julia.cargos, 'ct-lider'] },
                  },
                ]
              : []),
          ],
          estado: 'aberta',
          decididaPor: null,
          decididaEm: null,
          erro: null,
          criadoEm: agora(),
        }
        propostasDemo.unshift(pr)
        avisa({ tipo: 'proposta', proposta: pr })
        return {
          texto:
            'Montei uma proposta: um cargo Financeiro, o convite e mais acesso para a Júseiva. Nada muda até você aplicar, e tudo fica no histórico para desfazer.',
          partes: [{ tipo: 'proposta', propostaId: pr.id }],
        }
      },
    }
  }

  // o braço direito: mudanças no time viram uma proposta para você aplicar
  if (a.id === ws.ajustes.principalId && /\b(crie|cria|criar|monte|contrate)\b.*\bagente/.test(baixo)) {
    const nome =
      pedido.match(/chamad[oa]\s+([A-ZÀ-Ú][\wÀ-ú]+)/)?.[1] ??
      pedido.match(/agente\s+([A-ZÀ-Ú][\wÀ-ú]+)/)?.[1] ??
      'Nina'
    const funcao = pedido.match(/\b(?:de|para)\s+([\wÀ-ú ]{3,30})$/i)?.[1]?.trim() ?? 'Atendimento'
    return {
      passos: ['Vi como o time está (ver_time)', 'Montei a proposta'],
      conclui: () => {
        const pr: Proposta = {
          id: novoId('pr'),
          workspaceId: ws.id,
          agenteId: a.id,
          execucaoId: e.id,
          conversaId: e.conversaId,
          titulo: `Criar ${nome} (${funcao})`,
          porque: `Hoje ninguém cuida de ${funcao.toLowerCase()}. ${nome} começa no modo automático.`,
          itens: [
            {
              tipo: 'criar_agente',
              dados: {
                nome,
                funcao,
                cor: 'turquoise',
                instrucoes: `Você é ${nome}, de ${funcao.toLowerCase()}. Responda curto e resolva sozinho o que der; o que envolver dinheiro, passe para uma pessoa.`,
                autonomia: { modo: 'automatico' },
              },
            },
            {
              tipo: 'alterar_agente',
              agenteId: a.id,
              dados: {
                instrucoes:
                  `${a.instrucoes}\n\n${nome} cuida de ${funcao.toLowerCase()}: mande para ele.`.trim(),
              },
            },
          ],
          estado: 'aberta',
          decididaPor: null,
          decididaEm: null,
          erro: null,
          criadoEm: agora(),
        }
        propostasDemo.unshift(pr)
        avisa({ tipo: 'proposta', proposta: pr })
        return {
          texto: `Montei uma proposta: criar ${nome} para ${funcao.toLowerCase()} e me avisar de mandar esses pedidos para ele. Nada muda até você aplicar.`,
          partes: [{ tipo: 'proposta', propostaId: pr.id }],
        }
      },
    }
  }

  const skill = pedido.match(/^Habilidade \/([a-z0-9-]+)/)?.[1]
  if (skill === 'o-que-ha-de-novo' || /o que h[aá] de novo|novidades|como est[aã]o as coisas/.test(baixo)) {
    return {
      passos: skill
        ? ['Segui /o-que-ha-de-novo', 'Li o que o time fez nas últimas 24 horas']
        : ['Li o que o time fez nas últimas 24 horas'],
      conclui: () => ({ texto: novidades(a) }),
    }
  }

  if (/\b(documente|registre|coloque|escreva|anote|atualize)\b.*\b(wiki|c[ée]rebro)\b/.test(baixo)) {
    if (acesso('wiki') !== 'escrever') return sem('wiki', 'escrever no cérebro')
    const assunto =
      pedido
        .replace(
          /^.*?\b(documente|registre|coloque|escreva|anote|atualize)( n[oa] (wiki|c[ée]rebro))?( que| sobre| o| a)?\s*/i,
          '',
        )
        .replace(/\s*(n[oa]|d[oa]) (wiki|c[ée]rebro).*$/i, '')
        .replace(/[.!]+$/, '') || 'Notas do time'
    const titulo = assunto.charAt(0).toUpperCase() + assunto.slice(1, 60)
    return {
      passos: [`Buscar "${titulo}" no cérebro`, `Registrar "${titulo}" como lição`],
      conclui: () => {
        const existe = paginas.find((p) => p.slug === nomeDeSlug(titulo))
        const corpo = `## O que aconteceu\n\n${pedido}\n\n## Causa\n\n## O que mudou\n\nRegistrado por ${a.nome} em ${new Date().toLocaleDateString('pt-BR')}. Ver [[como-o-time-trabalha]].`
        const p = existe
          ? Object.assign(existe, {
              corpo,
              editorTipo: 'agente' as const,
              editorId: a.id,
              atualizadoEm: agora(),
              revisadaEm: agora(),
            })
          : criaPagina(titulo, corpo, { tipo: 'agente', id: a.id }, { tipo: 'licao', resumo: titulo })
        ordenaPaginas()
        avisa({ tipo: 'pagina', pagina: p })
        registra('wiki.escrita', `${a.nome} escreveu ${p.titulo} na wiki`, { tipo: 'agente', id: a.id })
        return {
          texto: existe
            ? `Atualizei **${p.titulo}** no cérebro. Todo o time (e os outros agentes) já vê.`
            : `Registrei **${p.titulo}** no cérebro, como lição aprendida. Todo o time (e os outros agentes) já vê.`,
          partes: [{ tipo: 'pagina', paginaId: p.id, titulo: p.titulo, nova: !existe }],
        }
      },
    }
  }

  if (/\b(wiki|c[ée]rebro)\b/.test(baixo) || /\b(deploy|guia de estilo|clientes?)\b.*\?/.test(baixo)) {
    if (acesso('wiki') === 'nenhum') return sem('wiki', 'ler o cérebro')
    const termo = (
      pedido.match(/sobre ([^?.!]+)/i)?.[1] ??
      pedido.match(/\b(deploy|estilo|clientes?)\b/i)?.[1] ??
      ''
    )
      .trim()
      .toLowerCase()
    const achadas = termo
      ? paginas
          .filter((p) => p.estado === 'ativa')
          .map((p) => ({ p, n: pontuaNota(p, termo) }))
          .filter((x) => x.n > 0)
          .sort((x, y) => y.n - x.n)
          .map((x) => x.p)
      : paginas
    const p = achadas[0]
    return {
      passos: [
        termo ? `Buscar "${termo}" no cérebro` : 'Ler o índice do cérebro',
        ...(p ? [`Ler ${p.slug}`] : []),
      ],
      conclui: () => ({
        texto: p
          ? `Segundo **${p.titulo}**, no cérebro do time:\n\n${p.corpo
              .split('\n')
              .filter((l) => /^(\s*[-*]|\s*\d+\.)\s/.test(l))
              .slice(0, 5)
              .join('\n')}\n\nQuer que eu atualize alguma coisa nela?`
          : 'Não achei nada sobre isso no cérebro. Quer que eu registre?',
      }),
    }
  }

  if (/\b(lembre que|lembra que|guarde que|memorize|anote que|prefiro|sempre que)\b/.test(baixo)) {
    if (acesso('memoria') === 'nenhum') return sem('memoria', 'memória')
    const fato = pedido
      .replace(/^.*?\b(lembre que|lembra que|guarde que|memorize( que)?|anote que)\s*/i, '')
      .replace(/[.!]+$/, '')
    return {
      passos: ['Guardar na memória'],
      conclui: () => {
        const m = criaMemoria(a, fato.charAt(0).toUpperCase() + fato.slice(1), 'agente')
        avisa({ tipo: 'memoria', memoria: m })
        return {
          texto: 'Anotado. Vou lembrar disso nas próximas conversas.',
          partes: [{ tipo: 'memoria', memoriaId: m.id, texto: m.texto }],
        }
      },
    }
  }

  if (/salv[ae] (isso |isto )?como habilidade|vira(r)? (uma )?habilidade/.test(baixo)) {
    if (acesso('memoria') !== 'escrever') return sem('memoria', 'memória')
    const nome = nomeDeHabilidade(pedido.match(/\/([a-z0-9-]+)/i)?.[1] ?? `jeito-da-${a.nome}`)
    return {
      passos: [`Salvar a habilidade /${nome}`],
      conclui: () => {
        const anterior = mensagens
          .filter((m) => m.conversaId === e.conversaId && m.autorTipo === 'pessoa' && m.texto !== e.pedido)
          .at(-1)
        const h = criaHabilidade({
          nome,
          titulo: nome.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()),
          descricao: `Ensinada a ${a.nome}`,
          instrucao: anterior?.texto ?? pedido,
        })
        avisa({ tipo: 'habilidade', habilidade: h })
        return {
          texto: `Pronto: salvei como **/${h.nome}**. Chame com /${h.nome} em qualquer conversa ou use numa rotina.`,
        }
      },
    }
  }

  const gh = /\b(github|issues?|pull request|pr|commits?)\b/.test(baixo)
    ? conexaoDoApp(a, 'github')
    : undefined
  if (gh) {
    const criar = /\b(crie|criar|abra|abrir|nova)\b/.test(baixo)
    if (criar) {
      const titulo =
        resumoDe(pedido.replace(/^.*?(issue|tarefa)( no github)?( para| sobre)?:?\s*/i, '')) || 'Nova issue'
      return {
        passos: [`${gh.nome}: Buscar issues`],
        textoAntes: `Vou abrir uma issue no ${gh.nome}. Como cria algo lá, preciso do seu ok.`,
        aprova: {
          ferramenta: `${gh.slug}__create_issue`,
          titulo: `${gh.nome}: Criar issue`,
          resumo: `repo: broto-chat/broto-chat\ntítulo: ${titulo}`,
          risco: 'medio',
          argumentos: { repo: 'broto-chat/broto-chat', title: titulo },
        },
        conclui: () => ({
          texto: `Abri a issue **#58 ${titulo}** no broto-chat/broto-chat e marquei com o rótulo \`beta\`.`,
        }),
      }
    }
    return {
      passos: [`${gh.nome}: Buscar issues`, `${gh.nome}: Ler pull request`],
      conclui: () => ({
        texto:
          'No **broto-chat/broto-chat** agora:\n\n- **#57** Composer some atrás do teclado no iPhone · fechada ontem pelo PR #61\n- **#55** Arrastar e soltar no quadro · PR #63 aberto, testes passando\n- **#52** Convites por e-mail · sem dono\n\nO PR #63 está pronto para revisão. Quer que eu comente nele?',
      }),
    }
  }

  const sl = /\bslack\b/.test(baixo) ? conexaoDoApp(a, 'slack') : undefined
  if (sl) {
    if (/\b(mande|mandar|poste|postar|avise|avisar|escreva)\b/.test(baixo)) {
      const texto = pedido.replace(/^.*?(slack)[^:]*:?\s*/i, '').slice(0, 200) || 'Atualização do time'
      return {
        passos: [`${sl.nome}: Ler canal`],
        textoAntes: `Vou mandar no #produto do ${sl.nome}. Como sai em nome do time, preciso do seu ok.`,
        aprova: {
          ferramenta: `${sl.slug}__slack_send_message`,
          titulo: `${sl.nome}: Mandar mensagem`,
          resumo: `canal: #produto\n${texto}`,
          risco: 'medio',
          argumentos: { channel: '#produto', text: texto },
        },
        conclui: () => ({ texto: 'Mandei no #produto do Slack. Duas pessoas já reagiram com 👍.' }),
      }
    }
    return {
      passos: [`${sl.nome}: Buscar mensagens`, `${sl.nome}: Ler thread`],
      conclui: () => ({
        texto:
          'No Slack, desde ontem:\n\n- **#produto**: Marina aprovou as cores novas; falta o ícone do app\n- **#suporte**: 3 clientes pediram convite para o beta\n- **DM do Caio**: ainda sem resposta sobre o contrato',
      }),
    }
  }

  const no = /\bnotion\b/.test(baixo) ? conexaoDoApp(a, 'notion') : undefined
  if (no) {
    return {
      passos: [`${no.nome}: Buscar no Notion`, `${no.nome}: Ler página`],
      conclui: () => ({
        texto:
          'Achei no Notion a página **Roadmap do beta** (editada ontem pela Marina). Os três marcos: aprovações no celular, convites por e-mail e conexões com apps. Quer que eu atualize o status lá?',
      }),
    }
  }

  if (skill === 'ata' || skill === 'plano-da-semana') {
    const titulo = skill === 'ata' ? 'Ata da reunião' : 'Plano da semana'
    const caminho = `${skill}.md`
    const conteudo =
      skill === 'ata'
        ? `# Ata da reunião\n\n${a.nome} · ${new Date().toLocaleDateString('pt-BR')}\n\n## Decisões\n\n- Beta fecha na sexta\n- Ouro só para "precisa de você"\n\n## Responsáveis\n\n| Quem | O quê | Até |\n|---|---|---|\n| Teo | Arrastar e soltar | quinta |\n| Bia | Teste no celular | sexta |\n\n## Pendências\n\n- Convites por e-mail\n`
        : documento(titulo, 'Organize a semana', a)
    return {
      passos: [`Segui /${skill}`, 'Li as tarefas e as conversas', `Escrevi ${caminho}`],
      conclui: (ex) => {
        const en = criaEntrega(a, caminho, titulo, conteudo, ex.id)
        return {
          texto: `Feito, seguindo /${skill}.`,
          partes: [
            {
              tipo: 'entrega',
              entregaId: en.id,
              titulo: en.titulo,
              formato: 'md',
              resumo: 'Pronto para revisar.',
            },
          ],
        }
      },
    }
  }

  if (skill) {
    const h = habilidades.find((x) => x.nome === skill)
    return {
      passos: [
        `Segui /${skill}`,
        ...(h?.instrucao
          .split('\n')
          .filter(Boolean)
          .slice(0, 3)
          .map((l) => l.replace(/^\d+\.\s*/, '')) ?? []),
      ],
      conclui: () => ({
        texto: `Segui **${h?.titulo ?? skill}** passo a passo. ${h?.descricao ? `${h.descricao}.` : ''}\n\n_Na demonstração o resultado é ilustrativo; com um provedor de IA ligado, o agente faz de verdade._`,
      }),
    }
  }

  if (/\b(rode|roda|rodar|execute|executar|comando|instale|instalar|deploy|build|testes?)\b/.test(baixo)) {
    if (acesso('comandos') === 'nenhum') return sem('comandos', 'o terminal')
    const comando =
      pedido.match(/`([^`]+)`/)?.[1] ??
      (/\btestes?\b/.test(baixo) ? 'bun test' : /deploy/.test(baixo) ? 'bun run deploy' : 'bun run build')
    return {
      passos: ['Abri a pasta do projeto', `Preparei o comando ${comando}`],
      textoAntes: `Vou rodar \`${comando}\` no meu computador. Como roda programas, preciso do seu ok.`,
      aprova: {
        ferramenta: 'rodar_comando',
        titulo: `Rodar ${comando}`,
        resumo: `${comando}\n(na pasta do agente)`,
        risco: 'alto',
        argumentos: { comando },
      },
      conclui: () => ({
        texto: /test/.test(comando)
          ? `Rodei \`${comando}\`. Tudo passou:\n\n\`\`\`\n 36 pass\n 0 fail\n 102 expect() calls\nRan 36 tests across 5 files. [612ms]\n\`\`\``
          : `Rodei \`${comando}\` sem erro:\n\n\`\`\`\n$ ${comando}\nvite v7.2.6 building for production...\n✓ 214 modules transformed.\ndist/index.html   0.62 kB\ndist/assets/index.js  241.18 kB │ gzip: 74.02 kB\n✓ built in 1.84s\n\`\`\``,
      }),
    }
  }

  if (
    /\b(relat[oó]rio|documento|escreva|escrever|resumo|plano|proposta|ata|briefing|roteiro|arquivo)\b/.test(
      baixo,
    )
  ) {
    if (acesso('arquivos') !== 'escrever') return sem('arquivos', 'escrita de arquivos')
    const assunto =
      resumoDe(pedido)
        .replace(
          /^(por favor,?\s*)?(me\s+)?(escreva|escrever|escreve|faça|faz|crie|cria|monte|monta|prepare|prepara|mande|manda)\s+(um|uma|o|a)?\s*/i,
          '',
        )
        .replace(/[.?!…]+$/, '') || 'documento'
    const titulo = assunto.charAt(0).toUpperCase() + assunto.slice(1)
    const slug = assunto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40)
    const caminho = `${slug || 'documento'}.md`
    const conteudo = documento(titulo, pedido, a)
    return {
      passos: ['Entendi o pedido', 'Juntei o contexto da conversa e das tarefas', `Escrevi ${caminho}`],
      aprova: {
        ferramenta: 'escrever_arquivo',
        titulo: `Escrever ${caminho}`,
        resumo: `${conteudo.slice(0, 160)}…`,
        risco: 'baixo' as Risco,
        argumentos: { caminho },
      },
      conclui: (ex) => {
        const en = criaEntrega(a, caminho, titulo, conteudo, ex.id)
        return {
          texto: 'Pronto. Deixei o documento como entrega aqui embaixo; ele também fica no meu computador.',
          partes: [
            {
              tipo: 'entrega',
              entregaId: en.id,
              titulo: en.titulo,
              formato: en.formato,
              resumo: 'Resumo, o que mudou e os próximos passos.',
            },
          ],
        }
      },
    }
  }

  if (/\b(pesquis\w*|concorrent\w*|mercado|compare|comparar|benchmark)\b/.test(baixo)) {
    if (acesso('web') === 'nenhum') return sem('web', 'internet')
    return {
      passos: [
        'Busquei fontes recentes',
        'Abri nimbo.dev/precos',
        'Abri orbita.dev/docs',
        'Cruzei o que cada um oferece',
      ],
      conclui: () => ({
        texto:
          'Resumo do que encontrei:\n\n- **Nimbo** cobra por assento e por agente ativo; forte em canais e aprovações.\n- **Orbita** roda local primeiro, com computador por agente; fraco em trabalho em equipe.\n- **Construct** foca em automações agendadas; a conversa é secundária.\n\nO espaço livre é juntar as três coisas: conversa de time, computador local e rotinas. Quer que eu transforme isso num documento?',
      }),
    }
  }

  if (/\btarefa\b/.test(baixo)) {
    if (acesso('tarefas') !== 'escrever') return sem('tarefas', 'tarefas')
    const titulo = pedido.replace(/^.*?tarefa( para)?:?\s*/i, '').slice(0, 80) || pedido
    return {
      passos: ['Criei a tarefa no quadro'],
      conclui: (ex) => {
        const t = criaTarefa({
          titulo: titulo.charAt(0).toUpperCase() + titulo.slice(1),
          agenteId: a.id,
          conversaId: ex.conversaId,
        })
        avisa({ tipo: 'tarefa', tarefa: t })
        return { texto: `Criei a tarefa **#${t.numero}** e deixei comigo. Está em Trabalho › Tarefas.` }
      },
    }
  }

  if (/\b(lembr\w*|retorno|volte|depois|amanh[ãa])\b/.test(baixo)) {
    if (acesso('tarefas') !== 'escrever') return sem('tarefas', 'rotinas')
    const em = /amanh/.test(baixo)
      ? new Date(new Date().setHours(9, 0, 0, 0) + DIA).getTime()
      : agora() + HORA
    return {
      passos: ['Marquei um retorno'],
      conclui: (ex) => {
        const r = criaRotina({
          agenteId: a.id,
          nome: `Retorno: ${resumoDe(pedido)}`,
          quando: 'uma vez',
          instrucao: pedido,
          conversaId: ex.conversaId,
          proximaEm: em,
        })
        avisa({ tipo: 'rotina', rotina: r })
        return { texto: `Combinado. Volto ${/amanh/.test(baixo) ? 'amanhã às 09:00' : `às ${hora(em)}`}.` }
      },
    }
  }

  if (/\b(pasta|arquivos|computador)\b/.test(baixo)) {
    const lista = [...disco(a.id).keys()].sort()
    return {
      passos: ['Listei minha pasta'],
      conclui: () => ({
        texto: lista.length
          ? `Isto é o que tenho no meu computador:\n\n${lista.map((l) => `- \`${l}\``).join('\n')}`
          : 'Minha pasta ainda está vazia.',
      }),
    }
  }

  const outro = [...pedido.matchAll(/@([\p{L}\d_-]+)/gu)]
    .map((m) => agentePorNome(m[1] ?? ''))
    .find((x) => x && x.id !== a.id)
  if (outro && acesso('conversas') === 'escrever') {
    return {
      passos: [`Chamei ${outro.nome}`],
      conclui: () => ({
        texto: `Passei para ${outro.nome}, que cuida de ${outro.funcao.toLowerCase() || 'isso'}. Ela responde aqui mesmo.`,
      }),
    }
  }

  return {
    passos: [],
    conclui: () => ({ texto: respostaLivre(a, pedido) }),
  }
}

function novidades(a: Agente) {
  const desde = agora() - DIA
  const nome = (id: string) => agente(id)?.nome ?? '?'
  const pend = aprovacoes.filter((x) => x.estado === 'pendente')
  const feitas = execucoes.filter((x) => x.criadoEm >= desde && x.estado === 'pronta' && x.agenteId !== a.id)
  const rodando = execucoes.filter((x) => x.estado === 'rodando' && x.agenteId !== a.id)
  const ents = entregas.filter((x) => x.criadoEm >= desde)
  const porAgente = new Map<string, number>()
  for (const x of feitas) porAgente.set(x.agenteId, (porAgente.get(x.agenteId) ?? 0) + 1)
  const linhas: string[] = []
  if (pend.length)
    linhas.push(`**Esperando você:** ${pend.map((x) => `${nome(x.agenteId)} (${x.titulo})`).join(', ')}.`)
  if (porAgente.size)
    linhas.push(
      `**Feito nas últimas 24 h:** ${[...porAgente].map(([id, n]) => `${nome(id)} ${n} ${n === 1 ? 'pedido' : 'pedidos'}`).join(', ')}.`,
    )
  if (ents.length)
    linhas.push(
      `**Entregas:** ${ents
        .slice(0, 4)
        .map((x) => x.titulo)
        .join(', ')}.`,
    )
  if (rodando.length)
    linhas.push(`**Agora:** ${rodando.map((x) => `${nome(x.agenteId)} em ${x.titulo}`).join(', ')}.`)
  return linhas.length
    ? linhas.map((l) => `- ${l}`).join('\n')
    : 'Tudo calmo: ninguém trabalhou nas últimas 24 horas.'
}

function respostaLivre(a: Agente, pedido: string) {
  const f = a.funcao.toLowerCase()
  if (/^(oi|olá|ola|bom dia|boa tarde|boa noite|e aí)\b/i.test(pedido.trim()))
    return `Oi! Aqui é ${a.nome}, de ${f || 'tudo um pouco'}. Posso escrever documentos, criar tarefas, marcar retornos${a.acessos.comandos !== 'nenhum' ? ', rodar comandos' : ''} e chamar colegas. O que você precisa?`
  return `Entendi: "${resumoDe(pedido)}". ${
    f.includes('dev')
      ? 'Posso abrir uma tarefa, escrever um plano técnico ou rodar os testes. Por onde começo?'
      : f.includes('pesquisa')
        ? 'Posso pesquisar fontes e montar um comparativo. Quer que eu comece?'
        : f.includes('finan')
          ? 'Posso montar um relatório com os números da semana. Quer?'
          : 'Posso transformar isso num documento, numa tarefa ou num lembrete. O que fica melhor?'
  }\n\n_Esta é a versão de demonstração: os agentes seguem roteiros, sem IA de verdade._`
}

function documento(titulo: string, pedido: string, a: Agente) {
  const data = new Date().toLocaleDateString('pt-BR')
  return `# ${titulo}\n\n${a.nome} · ${data}\n\nPedido: ${pedido}\n\n## Resumo\n\nO broto.chat avançou nas três frentes da semana: o motor dos agentes ficou estável, as telas principais estão prontas e o primeiro uso funciona sem nenhuma chave de IA.\n\n## O que mudou\n\n- Aprovações agora param a execução e retomam do mesmo ponto\n- Rotinas aceitam cron e retornos de uma vez só\n- Entregas aparecem como cartão na conversa\n\n## Próximos passos\n\n- Convite por e-mail para o time\n- Conectores (Slack, Gmail)\n- Memória de longo prazo dos agentes\n`
}

// ---- dados de exemplo

export function criaSetorDemo(
  nome: string,
  cor: string,
  responsavelId: string | null,
  criadoEm = agora(),
): Setor {
  const s: Setor = {
    id: novoId('st'),
    workspaceId: ws.id,
    nome,
    cor,
    responsavelId,
    substitutoId: null,
    supervisorId: null,
    autonomia: { ...POLITICA_VAZIA },
    ordem: setores.length,
    criadoEm,
  }
  setores.push(s)
  return s
}

function semeia() {
  const t0 = agora()
  const seiva = criaAgente(
    {
      id: 'ag-seiva',
      nome: 'Seiva',
      funcao: 'Braço direito',
      cor: 'ouro',
      expressao: 'heureux',
      instrucoes:
        'Ajude no que for preciso. Organize a semana, escreva documentos curtos e chame o colega certo quando o pedido for de outra área.',
      provedor: 'anthropic',
      modelo: 'claude-sonnet-5-5',
    },
    t0 - 40 * DIA,
  )
  const teo = criaAgente(
    {
      id: 'ag-teo',
      nome: 'Teo',
      funcao: 'Dev',
      cor: 'bleu',
      expressao: 'curieux',
      instrucoes:
        'Cuide do código do broto.chat. Rode os testes antes de dizer que terminou. Nunca faça push sem pedir.',
      provedor: 'claude-code',
      modelo: 'padrão',
      esforco: 'alto',
      acessos: { comandos: 'escrever', web: 'ler' },
      sempreAprovado: [],
      reserva: { provedor: 'anthropic', modelo: 'claude-sonnet-5-5' },
    },
    t0 - 35 * DIA,
  )
  const ana = criaAgente(
    {
      id: 'ag-ana',
      nome: 'Ana',
      funcao: 'Pesquisa',
      cor: 'violet',
      expressao: 'fier',
      instrucoes: 'Pesquise concorrentes e referências. Cite sempre as fontes e separe fato de opinião.',
      provedor: 'anthropic',
      modelo: 'claude-opus-5-5',
      esforco: 'alto',
      acessos: { web: 'escrever' },
    },
    t0 - 30 * DIA,
  )
  const rui = criaAgente(
    {
      id: 'ag-rui',
      nome: 'Rui',
      funcao: 'Financeiro',
      cor: 'vert',
      expressao: 'attentif',
      instrucoes: 'Acompanhe custos de IA e assinaturas. Toda sexta, mande o resumo da semana em #geral.',
      provedor: 'ollama',
      modelo: 'qwen2.5',
      acessos: { web: 'nenhum' },
    },
    t0 - 20 * DIA,
  )
  const bia = criaAgente(
    {
      id: 'ag-bia',
      nome: 'Bia',
      funcao: 'QA',
      cor: 'rose',
      expressao: 'timide',
      instrucoes:
        'Teste cada tela nova no celular e no computador. Abra uma tarefa para cada problema, com o passo a passo.',
      provedor: 'openai',
      modelo: 'gpt-5-mini',
      acessos: { comandos: 'ler' },
    },
    t0 - 10 * DIA,
  )
  const max = criaAgente(
    {
      id: 'ag-max',
      nome: 'Max',
      funcao: 'Vendas',
      cor: 'orange',
      expressao: 'excite',
      instrucoes: 'Prepare propostas e acompanhe os contatos do mês.',
      provedor: 'anthropic',
      modelo: 'claude-haiku-5-5',
      estado: 'dormindo',
    },
    t0 - 6 * DIA,
  )

  ws.ajustes.principalId = seiva.id

  // a equipe: dois setores, cada um com quem cuida, e a hierarquia dos agentes
  const setorProduto = criaSetorDemo('Produto', 'violet', eu.id, t0 - 25 * DIA)
  setorProduto.substitutoId = 'p-marina'
  setorProduto.supervisorId = teo.id
  const operacoes = criaSetorDemo('Operações', 'vert', 'p-marina', t0 - 18 * DIA)
  for (const a of [teo, ana, bia]) a.setorId = setorProduto.id
  for (const a of [rui, max]) a.setorId = operacoes.id
  bia.respondeA = teo.id
  ana.respondeA = teo.id
  teo.respondeA = seiva.id
  max.respondeA = rui.id
  rui.responsavelId = 'p-marina'
  rui.criadoPor = 'p-marina'
  bia.responsavelId = 'p-caio'
  bia.criadoPor = 'p-caio'
  max.responsavelId = 'p-julia'
  max.criadoPor = 'p-julia'
  max.quemFala = { todos: false, cargos: ['ct-vendas'], pessoas: [] }

  // autonomia: o workspace equilibrado; Operações autônoma (dinheiro e mensagens seguem pedindo
  // ok, pela regra do workspace); Ana ainda cuidadosa; Seiva liberada até o fim do dia; Max nunca apaga
  ws.ajustes.autonomia = {
    modo: 'arriscado',
    teto: 'autonomo',
    regras: [
      { alvo: 'cat:dinheiro', decisao: 'perguntar' },
      { alvo: 'cat:mensagens', decisao: 'perguntar' },
    ],
    temporario: null,
    expiraEm: 1440,
  }
  operacoes.autonomia = { modo: 'autonomo', regras: [], temporario: null }

  // quem vê o quê: membros veem os próprios setores; Júseiva, de vendas, só os agentes dela
  ws.ajustes.visibilidade = 'setores'
  ws.ajustes.sso = {
    ...SSO_PADRAO,
    ativo: false,
    emissor: 'https://login.microsoftonline.com/estudionorte/v2.0',
    clienteId: '8f1c2d3e-broto',
    dominios: ['estudionorte.com.br'],
    exigir: false,
    provisionar: true,
    cargoPadrao: 'membro',
    grupos: [{ grupo: 'time-produto', cargoTimeId: null, setorId: setorProduto.id }],
  }
  for (const pe of pessoas) {
    if (pe.id === 'p-caio') pe.setores = [setorProduto.id]
    if (pe.id === 'p-marina') pe.setores = [operacoes.id]
    if (pe.id === 'p-julia') pe.escopo = 'proprio'
  }
  ana.autonomia = { modo: 'escrita', regras: [], temporario: null }
  const fimDoDia = new Date()
  fimDoDia.setHours(23, 59, 0, 0)
  seiva.autonomia = { modo: null, regras: [], temporario: { modo: 'autonomo', ate: fimDoDia.getTime() } }
  max.autonomia = { modo: null, regras: [{ alvo: 'cat:apagar', decisao: 'negar' }], temporario: null }

  // máquinas: o próprio servidor e um notebook conectado
  const doServidor = criaMaquinaDemo('Este servidor', 'servidor', true, t0 - 20 * DIA)
  const notebook = criaMaquinaDemo('Notebook do Enrick', 'conectada', true, t0 - 9 * DIA)
  teo.maquinaId = notebook.id
  ana.maquinaId = doServidor.id
  seiva.maquinaId = doServidor.id
  criaItemCofreDemo(
    {
      tipo: 'chave',
      nome: 'GITHUB_TOKEN',
      descricao: 'Token do GitHub para push e PRs',
      agentes: [teo.id],
      usadoEm: t0 - 3 * HORA,
    },
    t0 - 18 * DIA,
  )
  criaItemCofreDemo(
    {
      tipo: 'login',
      nome: 'Painel da Stripe',
      site: 'https://dashboard.stripe.com',
      usuario: 'financeiro@broto.chat',
      descricao: 'Só leitura de relatórios',
      agentes: [rui.id],
    },
    t0 - 12 * DIA,
  )
  criaItemCofreDemo(
    { tipo: 'chave', nome: 'OPENAI_API_KEY', descricao: 'Para scripts de teste', expiraEm: t0 + 5 * DIA },
    t0 - 7 * DIA,
  )
  ana.sitesLiberados = ['nimbo.dev', 'orbita.dev', 'github.com']
  rui.reserva = { provedor: 'anthropic', modelo: 'claude-haiku-5-5' }

  // memória: o que cada um já sabe
  criaMemoria(seiva, 'Enrick prefere respostas curtas, em tópicos', 'pessoa', t0 - 30 * DIA)
  criaMemoria(seiva, 'O beta fecha na sexta; prioridade é aprovação e celular', 'agente', t0 - 2 * DIA)
  criaMemoria(seiva, 'Caio cuida do contrato com a Acme', 'agente', t0 - 26 * HORA)
  criaMemoria(teo, 'Nunca fazer push sem pedir', 'pessoa', t0 - 34 * DIA)
  criaMemoria(teo, 'Os testes rodam com bun test, na raiz do projeto', 'agente', t0 - 20 * DIA)
  criaMemoria(teo, 'Ouro é só para "precisa de você"; botão principal é neutro', 'agente', t0 - 3 * DIA)
  criaMemoria(ana, 'Sempre citar a fonte com link', 'pessoa', t0 - 29 * DIA)
  criaMemoria(ana, 'Separar fato de opinião em seções diferentes', 'agente', t0 - 12 * DIA)
  criaMemoria(rui, 'Custos em reais, com duas casas', 'pessoa', t0 - 19 * DIA)

  ws.ajustes.cerebro = {
    ...aplicaModelo(REGRAS_CEREBRO_PADRAO, 'desenvolvimento'),
    nuncaGuardar: ['salário'],
  }
  criaPagina(
    'Como o time trabalha',
    '# Como o time trabalha\n\nO **broto.chat** junta pessoas e agentes nas mesmas conversas.\n\n## Quem faz o quê\n\n- **Seiva** é o braço direito: organiza a semana e responde "o que há de novo"\n- **Teo** cuida do código e dos testes\n- **Ana** pesquisa e sempre cita a fonte\n- **Rui** acompanha custos e boletos\n- **Bia** testa no celular antes de cada entrega\n\n## Combinados\n\n- Pedidos que mexem fora do computador do agente pedem o seu ok\n- Toda entrega vai para a Biblioteca, com o arquivo e quem fez\n- Antes de perguntar, o agente lê esta wiki\n\nVeja também [[guia-de-estilo]] e [[deploy-do-beta]].',
    { tipo: 'pessoa', id: eu.id },
    {
      fixada: true,
      sempre: true,
      tipo: 'empresa',
      resumo: 'Quem faz o quê entre pessoas e agentes, e os combinados do time',
      tags: ['time'],
      criadoEm: t0 - 38 * DIA,
      atualizadoEm: t0 - 2 * DIA,
    },
  )
  criaPagina(
    'Guia de estilo',
    '# Guia de estilo\n\n> Escreva como quem fala com um colega, não como um manual.\n\n- Frases curtas. Resultado primeiro, detalhes depois.\n- Sem jargão quando a pessoa não programa.\n- Datas por extenso: _sexta, 12 de dezembro_.\n- Valores em reais, com duas casas.\n\n## Nas mensagens\n\n- Comece pelo que mudou\n- Use listas para três itens ou mais\n- Nunca diga "como uma IA"',
    { tipo: 'pessoa', id: 'p-marina' },
    {
      tipo: 'empresa',
      resumo: 'Frases curtas, resultado primeiro, sem jargão, valores em reais',
      tags: ['escrita'],
      criadoEm: t0 - 30 * DIA,
      atualizadoEm: t0 - 9 * DIA,
    },
  )
  criaPagina(
    'Deploy do beta',
    '# Deploy do beta\n\nO beta sai **às sextas**, depois que a Bia aprova o teste no celular.\n\n1. `bun test` na raiz, tudo verde\n2. `bun run build`\n3. Bia roda /teste-no-celular\n4. Teo publica e posta em #lancamento\n\nSe algo quebrar, volte a versão anterior e avise em #geral. Quem responde pelo beta: Enrick.',
    { tipo: 'agente', id: teo.id },
    {
      tipo: 'runbook',
      resumo: 'Sai às sextas, depois do teste no celular; volta a versão se quebrar',
      tags: ['deploy', 'beta'],
      setorId: setorProduto.id,
      editorTipo: 'pessoa',
      editorId: eu.id,
      criadoEm: t0 - 15 * DIA,
      atualizadoEm: t0 - 3 * HORA,
      proposta: {
        titulo: 'Deploy do beta',
        resumo: 'Sai às sextas, depois do teste no celular e do build verde no CI',
        corpo:
          '## Quando usar\n\nToda sexta, para publicar o beta.\n\n## Passo a passo\n\n1. `bun test` na raiz, tudo verde\n2. `bun run build`\n3. Esperar o CI ficar verde\n4. Bia roda /teste-no-celular\n5. Teo publica e posta em #lancamento\n\n## Como saber que deu certo\n\nA versão nova aparece em Ajustes › Sobre.\n\n## Se der errado\n\nVolte a versão anterior e avise em #geral.',
        motivo: 'Na última sexta o build passou local e quebrou no CI; vale esperar o CI.',
        agenteId: teo.id,
        em: t0 - 50 * MIN,
      },
    },
  )
  criaPagina(
    'Clientes',
    '# Clientes\n\n- **Estúdio Norte**: fala com a Seiva; prefere resumo às segundas\n- **Caio (contrato)**: retorno marcado; revisar cláusula de renovação\n- **Padaria Flor**: orçamento com o Rui, em reais\n\nAtualizada pela Seiva a partir das conversas. Detalhes de cada um em [[como-o-time-trabalha]].',
    { tipo: 'agente', id: seiva.id },
    {
      tipo: 'cliente',
      resumo: 'Estúdio Norte, Padaria Flor e o contrato do Caio: o que combinamos',
      tags: ['clientes'],
      criadoEm: t0 - 6 * DIA,
      atualizadoEm: t0 - 26 * HORA,
    },
  )
  criaPagina(
    'Ações de risco pedem ok',
    '## Regra\n\nTodo agente pede o ok de uma pessoa antes de mexer fora do próprio computador: mandar e-mail, publicar, pagar, apagar.\n\n## Por que existe\n\nUm agente pode entender errado. O ok custa segundos e evita o estrago.\n\n## Onde vale\n\nTodos os agentes e todas as conversas.\n\n## Se for quebrada\n\nAlgo sai em nome do time sem ninguém ver. Ver [[sqlite-local-primeiro]].',
    { tipo: 'pessoa', id: eu.id },
    {
      tipo: 'regra',
      resumo: 'Fora do computador do agente, só com o ok de uma pessoa',
      tags: ['aprovacao'],
      criadoEm: t0 - 33 * DIA,
      atualizadoEm: t0 - 10 * DIA,
    },
  )
  criaPagina(
    'SQLite local primeiro',
    '## Contexto\n\nQueríamos que o broto.chat rodasse num notebook sem instalar banco.\n\n## Decisão\n\nSQLite num arquivo só, no lugar do Postgres.\n\n## Alternativas\n\nPostgres no Docker: mais um passo para quem instala.\n\n## Consequências\n\nUm processo só; para vários servidores, voltar a pensar.',
    { tipo: 'pessoa', id: eu.id },
    {
      tipo: 'adr',
      resumo: 'Banco num arquivo só para instalar sem nada',
      tags: ['banco'],
      criadoEm: t0 - 36 * DIA,
      atualizadoEm: t0 - 36 * DIA,
    },
  )
  criaPagina(
    'Composer some atrás do teclado',
    '## Sintoma\n\nNo iPhone, com uma thread aberta, o campo de mensagem ficava atrás do teclado.\n\n## Causa raiz\n\nO rodapé não respeitava a área segura da tela.\n\n## Correção\n\n`padding-bottom: max(12px, env(safe-area-inset-bottom))`.\n\n## Como evitar\n\nTeste no celular antes de toda sexta, ver [[deploy-do-beta]].',
    { tipo: 'agente', id: bia.id },
    {
      tipo: 'bug',
      resumo: 'Área segura do iPhone escondia o campo com thread aberta',
      tags: ['celular'],
      setorId: setorProduto.id,
      criadoEm: t0 - 2 * DIA,
      atualizadoEm: t0 - 2 * DIA,
    },
  )
  criaPagina(
    'Testes do celular são manuais',
    '## Descrição\n\nO teste no celular depende da Bia rodar na mão.\n\n## Impacto\n\nToda sexta trava se ela estiver ocupada.\n\n## Sugestão\n\nAutomatizar com Playwright em 390 px.\n\n## Situação\n\nAberta.',
    { tipo: 'agente', id: teo.id },
    {
      tipo: 'divida',
      resumo: 'Sexta depende de teste manual; automatizar em 390 px',
      tags: ['testes'],
      criadoEm: t0 - 5 * DIA,
      atualizadoEm: t0 - 5 * DIA,
    },
  )
  criaPagina(
    'Anthropic',
    '## Para que serve\n\nO cérebro de quase todos os agentes.\n\n## Como liga\n\nChave em ANTHROPIC_API_KEY, guardada no cofre.\n\n## Mapeamento\n\nOpus para pesquisa, Sonnet para o dia a dia, Haiku para vendas.\n\n## Problemas conhecidos\n\nLimite de uso por minuto em horário de pico.',
    { tipo: 'pessoa', id: eu.id },
    {
      tipo: 'integracao',
      resumo: 'Cérebro dos agentes; chave no cofre; limite por minuto no pico',
      tags: ['ia'],
      criadoEm: t0 - 200 * DIA,
      atualizadoEm: t0 - 200 * DIA,
    },
  )
  criaPagina(
    'Entrega',
    '## Significado\n\nUm arquivo que um agente terminou e deixou na Biblioteca.\n\n## Exemplo\n\n"A Ana fez a entrega do radar de concorrentes."',
    { tipo: 'agente', id: seiva.id },
    {
      tipo: 'glossario',
      resumo: 'Arquivo pronto que um agente deixa na Biblioteca',
      criadoEm: t0 - 20 * DIA,
      atualizadoEm: t0 - 20 * DIA,
    },
  )
  criaPagina(
    'Teto de gasto por agente',
    '## Regra\n\nNenhum agente passa de US$ 30 por mês sem alguém aumentar o limite.\n\n## Por que existe\n\nEm novembro a Ana gastou o dobro numa pesquisa que entrou em laço.\n\n## Onde vale\n\nTodos os agentes com modelo pago.\n\n## Se for quebrada\n\nA conta do mês estoura sem ninguém perceber.',
    { tipo: 'agente', id: rui.id },
    {
      tipo: 'regra',
      estado: 'sugerida',
      resumo: 'Limite de US$ 30 por agente no mês',
      tags: ['custos'],
      setorId: operacoes.id,
      criadoEm: t0 - 40 * MIN,
      atualizadoEm: t0 - 40 * MIN,
    },
  )

  // habilidades do time
  for (const [i, h] of HABILIDADES_PRONTAS.slice(0, 3).entries())
    criaHabilidade({ ...h, usos: [14, 6, 3][i] ?? 0, criadoEm: t0 - 40 * DIA })
  criaHabilidade({
    nome: 'custos-da-semana',
    titulo: 'Custos da semana',
    descricao: 'Ensinada ao Rui',
    instrucao:
      '1. Some o custo de IA por agente nos últimos 7 dias.\n2. Compare com a semana anterior.\n3. Escreva custos-semana.md com a tabela e onde economizar.\n4. Poste o resumo em #geral.',
    agenteId: rui.id,
    usos: 4,
    criadoEm: t0 - 18 * DIA,
  })
  criaHabilidade({
    nome: 'teste-no-celular',
    titulo: 'Teste no celular',
    descricao: 'Roteiro da Bia para cada tela nova',
    instrucao:
      '1. Abra a tela no iPhone e no Android.\n2. Teste teclado, rolagem e área segura.\n3. Abra uma tarefa por problema, com passos e print.',
    agenteId: bia.id,
    usos: 9,
    criadoEm: t0 - 9 * DIA,
  })

  // apps conectados: GitHub para o Teo e a Bia, Slack e Notion para todos
  const github = criaConexao('github', { id: 'cx-github', criadoEm: t0 - 25 * DIA })
  const slack = criaConexao('slack', { criadoEm: t0 - 20 * DIA })
  const notion = criaConexao('notion', { criadoEm: t0 - 8 * DIA })
  criaConexao('linear', {
    criadoEm: t0 - 2 * HORA,
    estado: 'precisa-entrar',
    erro: 'Entre na sua conta para ligar esta conexão.',
    ferramentas: [],
  })
  for (const ag of [seiva, teo, ana, rui, bia, max]) {
    ag.acessos[`app:${slack.id}`] = 'escrever'
    ag.acessos[`app:${notion.id}`] = ag === rui ? 'ler' : 'escrever'
    if (ag === teo || ag === bia || ag === seiva)
      ag.acessos[`app:${github.id}`] = ag === bia ? 'ler' : 'escrever'
  }

  const todos: Participante[] = pessoas.map((p) => ({ tipo: 'pessoa', id: p.id }))
  const geral = criaConversa(
    'canal',
    'geral',
    [...todos, ...[seiva, rui].map((a) => ({ tipo: 'agente' as const, id: a.id }))],
    {
      id: 'cv-geral',
      descricao: 'Todo mundo do time',
      criadoEm: t0 - 40 * DIA,
    },
  )
  const produto = criaConversa(
    'canal',
    'produto',
    [...todos, ...[seiva, teo, ana, bia].map((a) => ({ tipo: 'agente' as const, id: a.id }))],
    { id: 'cv-produto', descricao: 'Decisões do produto e do design', criadoEm: t0 - 30 * DIA },
  )
  const lancamento = criaConversa(
    'canal',
    'lancamento',
    [...todos, { tipo: 'agente', id: max.id }, { tipo: 'agente', id: ana.id }],
    {
      id: 'cv-lancamento',
      descricao: 'Plano de lançamento do beta',
      criadoEm: t0 - 8 * DIA,
    },
  )

  const m = (
    conversaId: string,
    autor: PessoaD | Agente,
    texto: string,
    atras: number,
    extra: { partes?: Parte[]; threadId?: string } = {},
  ) =>
    criaMensagem({
      conversaId,
      autorTipo: 'workspaceId' in autor ? 'agente' : 'pessoa',
      autorId: autor.id,
      texto,
      criadoEm: t0 - atras,
      partes: extra.partes ?? [],
      threadId: extra.threadId ?? null,
    })
  const passos = (atras: number, ...t: string[]): Parte => ({
    tipo: 'passos',
    itens: t.map((x, i) => ({ texto: x, estado: 'feito', em: t0 - atras + i * 4000 })),
  })
  const [marina, caio] = [pessoas[1] as PessoaD, pessoas[2] as PessoaD]
  // menções a você (aparecem na caixa de entrada)
  m(
    produto.id,
    marina,
    '@Enrick consegue decidir a cor do botão principal até amanhã? O Teo precisa para fechar o PR.',
    3 * HORA,
  )
  m(
    produto.id,
    bia,
    '@Enrick terminei o teste no iPhone: o composer ainda some atrás do teclado quando a conversa tem thread aberta. Deixei os passos na tarefa #4.',
    50 * MIN,
  )
  // uma pergunta com opções que espera você (ADR 0086)
  m(produto.id, max, 'Preparei duas versões do anúncio do beta. Qual vai para o blog?', 25 * MIN, {
    partes: [
      {
        tipo: 'escolhas',
        pergunta: 'Qual versão do anúncio vai para o blog?',
        opcoes: ['A, mais curta', 'B, com o vídeo', 'Nenhuma ainda'],
      },
    ],
  })

  // execuções passadas (para o uso e o histórico)
  const historico = (
    a: Agente,
    titulo: string,
    atras: number,
    estado: Execucao['estado'] = 'pronta',
    conversaId: string | null = null,
  ) => {
    const e = criaExecucao({ agenteId: a.id, pedido: titulo, titulo, conversaId, criadoEm: t0 - atras })
    Object.assign(e, {
      estado,
      tokensEntrada: 15_000 + Math.round(Math.random() * 90_000),
      tokensSaida: 2_000 + Math.round(Math.random() * 24_000),
      // quem pediu: em geral quem cuida do agente, às vezes outra pessoa do time
      pessoaId:
        Math.random() < 0.7
          ? (a.responsavelId ?? eu.id)
          : (['p-enrick', 'p-marina', 'p-caio', 'p-julia'][Math.floor(Math.random() * 4)] ?? eu.id),
      atualizadoEm: t0 - atras + 40_000,
      passos: [{ texto: 'Feito', estado: estado === 'falhou' ? 'falhou' : 'feito', em: t0 - atras }],
      ...(estado === 'falhou' ? { erro: 'O Ollama não respondeu em 60 s.' } : {}),
    })
    return e
  }
  const tarefasDia = [
    ['Resumo da manhã', 'Ata da reunião', 'Organizar a agenda', 'Responder o Caio', 'Plano do beta'],
    [
      'Revisar PR do composer',
      'Corrigir teste do motor',
      'Rodar o build',
      'Tela de rotinas',
      'Atualizar dependências',
    ],
    ['Comparar preços', 'Radar de concorrentes', 'Ler docs do Orbita', 'Fontes sobre aprovações'],
    ['Fechar custos do dia', 'Conferir assinaturas'],
    ['Testar tela de tarefas', 'Teste noturno do celular', 'Conferir tema claro'],
    ['Proposta Acme', 'Lista de contatos do beta'],
  ]
  for (let d = 0; d < 7; d++) {
    for (const [i, a] of [seiva, teo, ana, rui, bia, max].entries()) {
      const vezes = [3, 4, 2, 1, 2, 1][i] ?? 1
      for (let k = 0; k < vezes; k++) {
        if (a === max && d < 2) continue
        historico(
          a,
          tarefasDia[i]?.[(d * 3 + k) % (tarefasDia[i]?.length ?? 1)] ?? 'Pedido',
          d * DIA + (k + 1) * 2 * HORA + i * 7 * MIN,
          a === rui && d === 3 ? 'falhou' : 'pronta',
        )
      }
    }
  }

  // limites por pessoa: o Caio perto do dele, para a governança ter o que mostrar
  const gastoCaio = usoDaPessoa('p-caio').gasto
  ws.ajustes.limites = {
    padrao: 40,
    porCargo: { 'ct-vendas': 25 },
    porPessoa: { 'p-caio': Math.max(0.5, Math.round((gastoCaio / 0.86) * 100) / 100) },
    noLimite: 'parar',
    aviso80: true,
  }
  // quem pediu ajuda a quem hoje (as linhas tracejadas do mapa)
  for (const [de, para, vezes] of [
    [seiva, teo, 2],
    [teo, bia, 3],
    [ana, seiva, 1],
    [max, rui, 1],
  ] as const)
    for (let i = 0; i < vezes; i++)
      registra(
        'agente.chamou',
        `${de.nome} pediu ajuda a ${para.nome}`,
        { tipo: 'agente', id: de.id },
        { para: para.id },
      )

  // #geral
  m(
    geral.id,
    eu,
    'Bom dia, time! Semana de fechar o beta. Prioridade é o fluxo de aprovação e o celular.',
    2 * DIA + 3 * HORA,
  )
  m(geral.id, marina, 'Combinado. Vou revisar as telas de configurações hoje.', 2 * DIA + 2.8 * HORA)
  const custos = criaEntrega(
    rui,
    'custos-semana.md',
    'Custos de IA da semana',
    '# Custos de IA da semana\n\nRui · sexta\n\n| Agente | Execuções | Custo |\n|---|---|---|\n| Teo | 28 | R$ 41,20 |\n| Seiva | 21 | R$ 18,90 |\n| Ana | 14 | R$ 33,10 |\n| Bia | 14 | R$ 6,40 |\n| Rui | 7 | R$ 0,00 (Ollama) |\n\nTotal: R$ 99,60, 12% abaixo da semana passada.\n\n## Onde economizar\n\n- Ana usa o modelo maior até em buscas simples\n- Teo roda o build completo a cada teste\n',
    null,
  )
  custos.criadoEm = t0 - 1 * DIA - 5 * HORA
  // mais entregas de dias anteriores, para a Biblioteca ter o que o time produziu de verdade
  const antigas: [Agente, string, string, string, number][] = [
    [
      ana,
      'pesquisa/concorrentes.md',
      'Radar de concorrentes',
      '# Radar de concorrentes\n\nOrbita, Nimbo e Coucou: preços, apps e o que cada um faz melhor.\n',
      2,
    ],
    [
      ana,
      'pesquisa/precos.csv',
      'Preços dos concorrentes',
      'produto,plano,preco\nOrbita,Pro,20\nNimbo,Time,15\n',
      3,
    ],
    [
      teo,
      'notas/arquitetura-maquinas.md',
      'Como as máquinas ligam',
      '# Máquinas\n\nA máquina liga para o servidor por WebSocket.\n',
      4,
    ],
    [teo, 'scripts/limpa-cache.sh', 'Script para limpar o cache', '#!/bin/sh\nrm -rf .cache\n', 5],
    [
      bia,
      'qa/roteiro-celular.md',
      'Roteiro de testes no celular',
      '# Roteiro\n\n1. Abrir a conversa\n2. Mandar uma mensagem com o teclado aberto\n',
      6,
    ],
    [
      seiva,
      'atas/reuniao-produto.md',
      'Ata da reunião de produto',
      '# Ata\n\nDecidimos fechar o beta na sexta.\n',
      7,
    ],
    [
      max,
      'vendas/proposta-acme.md',
      'Proposta para a Acme',
      '# Proposta\n\nPlano Time para 12 pessoas.\n',
      9,
    ],
    [
      rui,
      'financeiro/assinaturas.csv',
      'Assinaturas do mês',
      'servico,valor\nAnthropic,320\nOpenAI,85\n',
      11,
    ],
  ]
  for (const [a, caminho, titulo, conteudo, dias] of antigas) {
    const en = criaEntrega(a, caminho, titulo, conteudo, null)
    en.criadoEm = t0 - dias * DIA - 3 * HORA
  }
  entregas.sort((x, y) => Number(y.fixada) - Number(x.fixada) || y.criadoEm - x.criadoEm)
  m(
    geral.id,
    rui,
    'Resumo de custos da semana: **R$ 99,60**, 12% abaixo da semana passada. A Ana é quem mais gasta por execução.',
    DIA + 5 * HORA,
    {
      partes: [
        passos(
          DIA + 5 * HORA,
          'Li o uso dos últimos 7 dias',
          'Calculei o custo por agente',
          'Escrevi custos-semana.md',
        ),
        {
          tipo: 'entrega',
          entregaId: custos.id,
          titulo: custos.titulo,
          formato: 'md',
          resumo: 'Total de R$ 99,60, com custo por agente e onde economizar.',
        },
      ],
    },
  )
  const fio = m(geral.id, caio, '@Seiva consegue juntar as decisões da reunião de ontem numa ata?', 5 * HORA)
  m(geral.id, seiva, 'Claro. Escrevi a ata com as 4 decisões e os responsáveis.', 5 * HORA - 2 * MIN, {
    threadId: fio.id,
    partes: [
      passos(
        5 * HORA,
        'Li as mensagens de ontem',
        'Separei decisões e responsáveis',
        'Escrevi ata-reuniao.md',
      ),
    ],
  })
  m(geral.id, caio, 'Perfeito, valeu!', 5 * HORA - 6 * MIN, { threadId: fio.id })
  disco(seiva.id).set(
    'ata-reuniao.md',
    '# Ata da reunião\n\n## Decisões\n\n- Beta fecha na sexta\n- Ouro só para "precisa de você"\n- Celular entra no beta\n- Convites ficam para depois\n',
  )
  m(
    geral.id,
    marina,
    'Subi as novas cores no Figma. Ouro só para o que precisa de você, como combinamos.',
    40 * MIN,
  )

  // #produto
  m(produto.id, eu, '@Ana pesquisa como Nimbo, Orbita e Construct mostram as aprovações?', 3 * DIA)
  m(
    produto.id,
    ana,
    'Pesquisei os três. O Nimbo é o mais claro: cartão na conversa com aprovar, recusar e aprovar sempre. O Orbita mostra só no painel lateral, fácil de perder.',
    3 * DIA - 6 * MIN,
    {
      partes: [
        passos(3 * DIA, 'Abri Nimbo', 'Abri orbita.dev', 'Abri construct.computer', 'Comparei os fluxos'),
      ],
    },
  )
  m(
    produto.id,
    marina,
    'Vamos de cartão na conversa + bloco "Precisa de você" no topo da lista.',
    3 * DIA - 30 * MIN,
  )
  m(
    produto.id,
    bia,
    'Testei o composer no celular: o botão de enviar some atrás do teclado no iPhone. Abri a tarefa #3.',
    7 * HORA,
    {
      partes: [
        passos(7 * HORA, 'Abri o app no iPhone 15', 'Reproduzi o problema 3 vezes', 'Criei a tarefa #3'),
      ],
    },
  )
  m(
    produto.id,
    teo,
    'Corrigi com `env(safe-area-inset-bottom)`. Mudança pequena, aqui o antes e depois:',
    3 * HORA,
    {
      partes: [
        {
          tipo: 'mudanca',
          titulo: 'Composer respeita a área segura',
          antes: 'padding-bottom: 12px',
          depois: 'padding-bottom: max(12px, env(safe-area-inset-bottom))',
          motivo: 'No iPhone o teclado cobria o botão de enviar.',
        },
      ],
    },
  )

  // pedidos entre agentes: um que voltou, um em andamento, um que venceu
  const pede = (
    de: Agente,
    para: Agente,
    pedido: string,
    atras: number,
    fim: Partial<Delegacao>,
    conversaId: string | null,
  ) => {
    const d: Delegacao = {
      id: novoId('dl'),
      workspaceId: ws.id,
      deAgenteId: de.id,
      paraAgenteId: para.id,
      origemExecucaoId: novoId('ex'),
      chamadaId: novoId('ch'),
      execucaoId: null,
      conversaId,
      pedido,
      contexto: '',
      espera: true,
      estado: 'concluida',
      resultado: '',
      erro: null,
      profundidade: 0,
      cadeia: [de.id],
      prazoEm: t0 - atras + 30 * MIN,
      criadoEm: t0 - atras,
      atualizadoEm: t0 - atras + 4 * MIN,
      ...fim,
    }
    delegacoes.push(d)
    return d
  }
  const d1 = pede(
    teo,
    bia,
    'Rodar o teste no celular da build 0.9.3 e dizer se o composer aparece com o teclado aberto',
    6 * HORA,
    {
      resultado: 'Testei no iPhone 15 e no Pixel 8: o composer fica visível com o teclado. Nada a corrigir.',
    },
    produto.id,
  )
  m(produto.id, teo, 'Pedi à Bia o teste no celular antes de soltar a 0.9.3.', 6 * HORA, {
    partes: [{ tipo: 'delegacao', delegacaoId: d1.id }],
  })
  m(
    produto.id,
    bia,
    'Testei no iPhone 15 e no Pixel 8: o composer fica visível com o teclado.',
    6 * HORA - 4 * MIN,
  )
  m(produto.id, teo, 'Perfeito, a Bia confirmou. Pode subir a 0.9.3.', 6 * HORA - 5 * MIN)
  const d2 = pede(
    seiva,
    rui,
    'Somar o gasto de IA da semana por agente e apontar quem passou do teto',
    25 * MIN,
    { estado: 'trabalhando', prazoEm: t0 + 20 * MIN, atualizadoEm: t0 - 2 * MIN },
    geral.id,
  )
  m(geral.id, seiva, 'Pedi ao Rui o gasto da semana; trago o resumo assim que ele responder.', 25 * MIN, {
    partes: [{ tipo: 'delegacao', delegacaoId: d2.id }],
  })
  pede(
    max,
    ana,
    'Levantar o preço dos três concorrentes para a proposta da Padaria Flor',
    2 * DIA,
    { estado: 'expirou', erro: 'sem resposta em 30 min', atualizadoEm: t0 - 2 * DIA + 30 * MIN },
    lancamento.id,
  )
  pede(
    seiva,
    teo,
    'Resumir o que mudou no motor esta semana para a ata',
    1 * DIA,
    {
      resultado:
        'Três mudanças: aprovações retomam do mesmo ponto, rotinas aceitam cron e entregas viram cartão.',
    },
    geral.id,
  )
  pede(
    teo,
    ana,
    'Ver como os concorrentes mostram o pedido de ok',
    3 * DIA,
    {
      resultado: 'Nimbo mostra o motivo, Orbita só o comando. Recomendo mostrar o motivo.',
      atualizadoEm: t0 - 3 * DIA + 9 * MIN,
    },
    produto.id,
  )
  delegacoes.sort((a, b) => b.criadoEm - a.criadoEm)

  // #lancamento
  m(lancamento.id, eu, 'Plano: beta fechado com 20 times na primeira semana.', 2 * DIA)
  m(
    lancamento.id,
    max,
    'Separei uma lista de 32 times que pediram acesso. Quer que eu escreva o convite?',
    2 * DIA - 20 * MIN,
  )

  // diretas
  const dLia = direta(seiva)
  dLia.criadoEm = t0 - 40 * DIA
  m(
    dLia.id,
    seiva,
    `Oi, Enrick! Eu sou a Seiva. Posso escrever documentos, organizar tarefas, marcar retornos e chamar outros agentes. Por onde começamos?`,
    40 * DIA,
  )
  // o braço direito: já mudou algo a pedido (com desfazer) e tem uma proposta esperando
  m(dLia.id, eu, 'Deixe o Max no modo automático, ele está pedindo ok para tudo', 3 * HORA)
  {
    const mu = aplicaDemo(
      { tipo: 'alterar_agente', agenteId: max.id, dados: { autonomia: { modo: 'automatico' } } },
      { tipo: 'agente', id: seiva.id },
      null,
      'pedia ok para cada e-mail; o verificador barra o que fugir do pedido',
    )
    mu.criadoEm = t0 - 3 * HORA + MIN
    m(
      dLia.id,
      seiva,
      'Pronto: o Max agora está no modo automático. Se não gostar, dá para desfazer aqui mesmo.',
      3 * HORA - MIN,
      {
        partes: [
          passos(3 * HORA, 'Vi como o Max está (ver_agente)', 'Mudei a autonomia do Max'),
          {
            tipo: 'mudanca',
            titulo: 'autonomia de Max',
            antes: 'herda do workspace (Equilibrado)',
            depois: 'Automático',
            motivo: mu.motivo,
            mudancaId: mu.id,
          },
        ],
      },
    )
  }
  m(dLia.id, eu, 'O Rui está gastando muito com relatórios simples. O que dá para fazer?', 50 * MIN)
  {
    const pr: Proposta = {
      id: novoId('pr'),
      workspaceId: ws.id,
      agenteId: seiva.id,
      execucaoId: null,
      conversaId: dLia.id,
      titulo: 'Baixar o custo do Rui',
      porque:
        'O Rui roda no modelo maior para tudo. Os relatórios de custo são repetitivos: um modelo menor e uma rotina semanal no lugar de pedidos avulsos resolvem.',
      itens: [
        {
          tipo: 'alterar_agente',
          agenteId: rui.id,
          dados: { modelo: 'claude-haiku-5-5', esforco: 'baixo', limiteMensal: 40 },
        },
        {
          tipo: 'criar_rotina',
          agenteId: rui.id,
          dados: {
            nome: 'Custos da semana',
            quando: '0 9 * * 1',
            instrucao: 'Feche os custos da semana e poste o resumo em #geral.',
          },
        },
      ],
      estado: 'aberta',
      decididaPor: null,
      decididaEm: null,
      erro: null,
      criadoEm: t0 - 48 * MIN,
    }
    propostasDemo.unshift(pr)
    m(dLia.id, seiva, 'Montei uma proposta com duas mudanças. Nada muda até você aplicar.', 48 * MIN, {
      partes: [
        passos(50 * MIN, 'Vi o gasto do Rui no mês', 'Li as rotinas e o modelo dele'),
        { tipo: 'proposta', propostaId: pr.id },
      ],
    })
  }
  m(dLia.id, eu, 'Me lembre amanhã de revisar o contrato com o Caio', 26 * HORA)
  m(dLia.id, seiva, 'Combinado. Volto amanhã às 09:00.', 26 * HORA - MIN, {
    partes: [passos(26 * HORA, 'Marquei um retorno')],
  })
  const plano = criaEntrega(
    seiva,
    'plano-da-semana.md',
    'Plano da semana',
    documento('Plano da semana', 'Organize a semana do beta', seiva),
    null,
  )
  plano.criadoEm = t0 - 3 * HORA
  plano.fixada = true
  m(dLia.id, eu, 'Organize a semana do beta num plano', 3 * HORA + 2 * MIN)
  m(dLia.id, seiva, 'Pronto. O plano está aqui embaixo, com o que já mudou e os próximos passos.', 3 * HORA, {
    partes: [
      passos(
        3 * HORA,
        'Li as tarefas abertas',
        'Juntei as decisões de #produto',
        'Escrevi plano-da-semana.md',
      ),
      {
        tipo: 'entrega',
        entregaId: plano.id,
        titulo: plano.titulo,
        formato: 'md',
        resumo: 'Três frentes da semana e o que vem depois do beta.',
      },
    ],
  })
  const memoBeta = memorias.find((x) => x.texto.startsWith('O beta fecha'))
  m(dLia.id, eu, 'Lembre que o beta fecha na sexta e a prioridade é aprovação e celular', 2 * DIA + 5 * MIN)
  if (memoBeta)
    m(dLia.id, seiva, 'Anotado. Vou lembrar disso nas próximas conversas.', 2 * DIA, {
      partes: [
        passos(2 * DIA, 'Guardar na memória'),
        { tipo: 'memoria', memoriaId: memoBeta.id, texto: memoBeta.texto },
      ],
    })
  dLia.lidaEm = t0 - 3 * HORA - MIN

  const dTeo = direta(teo)
  m(dTeo.id, eu, 'Teo, implementa o arrastar e soltar no quadro de tarefas e roda os testes', 25 * MIN)
  disco(teo.id).set('broto-chat/README.md', '# broto.chat\n\nOnde seus agentes brotam.\n')
  disco(teo.id).set('broto-chat/package.json', '{\n  "name": "broto-chat",\n  "private": true\n}\n')
  disco(teo.id).set(
    'notas/arrastar-e-soltar.md',
    '# Arrastar e soltar\n\n- usar a API nativa de drag\n- coluna destaca ao passar por cima\n- teclado: setas movem o cartão\n',
  )
  disco(teo.id).set(
    'notas/decisoes.md',
    '# Decisões técnicas\n\n- SQLite local primeiro\n- SSE em vez de WebSocket\n',
  )

  const dAna = direta(ana)
  m(dAna.id, eu, 'Ana, puxa os preços atuais do Nimbo pela API pública deles', 12 * MIN)
  disco(ana.id).set('fontes.md', '# Fontes\n\n- nimbo.dev/precos\n- orbita.dev/docs\n- construct.computer\n')

  const dRui = direta(rui)
  m(dRui.id, rui, 'Ajustei minha rotina de custos para sexta às 17h, como você pediu.', 2 * DIA, {
    partes: [
      {
        tipo: 'mudanca',
        titulo: 'Rotina "Custos da semana"',
        antes: 'toda segunda às 09:00',
        depois: 'toda sexta às 17:00',
        motivo: 'Pedido do Enrick em #geral.',
      },
    ],
  })
  m(dRui.id, rui, '', 4 * DIA, {
    partes: [{ tipo: 'erro', texto: 'O Ollama não respondeu em 60 s. Ele está rodando em localhost:11434?' }],
  })
  dRui.lidaEm = t0

  const dBia = direta(bia)
  m(dBia.id, bia, 'Terminei a rodada de testes no celular: 2 problemas, os dois viraram tarefa.', 6 * HORA)
  dBia.lidaEm = t0 - 7 * HORA

  const dMax = direta(max)
  m(dMax.id, max, 'Oi! Sou o Max, de vendas. Preparo propostas e acompanho contatos.', 6 * DIA)
  dMax.lidaEm = t0

  for (const f of falasAntigasDoGeral<PessoaD | Agente>([marina, caio, seiva, rui, eu], DIA, HORA))
    m(geral.id, f.autor, f.texto, f.atras)

  for (const c of [geral, produto, lancamento]) c.lidaEm = t0 - 6 * HORA
  geral.lidaEm = t0 - 4 * HORA

  // tarefas
  const tf = (titulo: string, estado: Tarefa['estado'], a: Agente | null, atras: number, descricao = '') => {
    const t = criaTarefa({
      titulo,
      estado,
      agenteId: a?.id ?? null,
      descricao,
      criadoEm: t0 - atras,
      atualizadoEm: t0 - atras / 2,
    })
    return t
  }
  tf(
    'Escrever o convite do beta',
    'a_fazer',
    max,
    2 * DIA,
    'Tom direto, 3 parágrafos, com o link de cadastro.',
  )
  Object.assign(tarefas[tarefas.length - 1] as Tarefa, {
    prazo: new Date(t0 + 2 * DIA).setHours(0, 0, 0, 0),
    prioridade: 'alta',
    comentarios: [
      {
        id: 'cm1',
        autorTipo: 'pessoa',
        autorId: 'p-marina',
        texto: 'Use o tom da página de cadastro.',
        em: t0 - DIA,
      },
    ],
  })
  tf('Revisar textos das telas vazias', 'a_fazer', null, DIA)
  tf(
    'Botão de enviar some atrás do teclado no iPhone',
    'feita',
    teo,
    7 * HORA,
    'Passos: abrir conversa no iPhone 15, tocar no composer, o botão some.',
  )
  const quadro = tf(
    'Arrastar e soltar no quadro de tarefas',
    'fazendo',
    teo,
    30 * MIN,
    'Com teclado também. Rodar os testes antes de mandar.',
  )
  // tarefa longa: o Teo planejou, já fez e conferiu dois itens e segue sozinho
  Object.assign(quadro, {
    voltas: 2,
    plano: [
      {
        id: '1',
        texto: 'Ler como o quadro guarda a ordem',
        feito: true,
        verificacao: 'li o código e os 4 testes do quadro',
      },
      {
        id: '2',
        texto: 'Arrastar com o mouse entre colunas',
        feito: true,
        verificacao: 'arrastei 5 cartões; a ordem volta igual depois de recarregar',
      },
      { id: '3', texto: 'Mover com o teclado (espaço e setas)', feito: false, verificacao: '' },
      { id: '4', texto: 'Rodar os testes e abrir o PR', feito: false, verificacao: '' },
    ],
    progresso: [
      { em: t0 - 40 * MIN, texto: 'Ordem salva por posição; li os testes do quadro.' },
      { em: t0 - 12 * MIN, texto: 'Arrastar com mouse pronto e conferido. Falta teclado e testes.' },
    ],
  })
  tf('Comparar preços dos concorrentes', 'fazendo', ana, 15 * MIN)
  tf('Relatório de custos de outubro', 'revisao', rui, 3 * DIA)
  tf('Testar a tela de rotinas no celular', 'a_fazer', bia, 5 * HORA)
  tf('Ata da reunião de produto', 'feita', seiva, 5 * HORA)
  const planoBeta = tf('Plano da semana do beta', 'revisao', seiva, 3 * HORA)
  Object.assign(planoBeta, {
    provas: [
      {
        id: 'pv-1',
        tipo: 'estados',
        titulo: 'Como o plano anda, do ponto de vista de quem usa',
        texto:
          'Rascunho -> Em revisão: Seiva entrega\nEm revisão -> Aprovado: você aprova\nEm revisão -> Rascunho: você pede ajuste',
        em: t0 - 2 * HORA,
      },
      {
        id: 'pv-2',
        tipo: 'saida',
        titulo: 'O contrato do projeto passou',
        texto: 'plano-beta · 4c1e9a2\n12 regras em dia\npassou  lint\npassou  testes',
        em: t0 - 2 * HORA,
      },
    ],
  })

  // rotinas
  const rt = (
    a: Agente,
    nome: string,
    quando: string,
    instrucao: string,
    conversaId: string | null,
    ultima?: number,
  ) => {
    const r = criaRotina({ agenteId: a.id, nome, quando, instrucao, conversaId, criadoEm: t0 - 20 * DIA })
    if (ultima) Object.assign(r, { ultimaEm: t0 - ultima, ultimoEstado: 'pronta' })
    return r
  }
  rt(
    seiva,
    'Resumo da manhã',
    '30 8 * * 1-5',
    'Resuma o que andou desde ontem e o que precisa de mim hoje.',
    dLia.id,
    11 * HORA,
  )
  rt(
    rui,
    'Custos da semana',
    '0 17 * * 5',
    'Some o custo de IA por agente e poste em #geral.',
    geral.id,
    DIA + 5 * HORA,
  )
  rt(
    bia,
    'Teste noturno do celular',
    '0 22 * * *',
    'Abra as telas principais no celular e registre o que quebrou.',
    dBia.id,
    20 * HORA,
  )
  rt(ana, 'Radar de concorrentes', '0 10 * * 1', 'Veja novidades de Nimbo, Orbita e Construct.', produto.id)
  const desligada = rt(
    max,
    'Follow-up de contatos',
    '0 14 * * 2,4',
    'Lembre dos contatos sem resposta há 3 dias.',
    dMax.id,
  )
  desligada.ativa = false
  desligada.proximaEm = null
  criaRotina({
    agenteId: max.id,
    nome: 'Novo contato no site',
    quando: 'webhook',
    gatilho: 'webhook',
    token: 'k3J9qPz2vX8mR4tL6wYc1nB5',
    proximaEm: null,
    instrucao: 'Leia o contato que chegou do formulário do site e prepare uma resposta.',
    conversaId: lancamento.id,
    ultimaEm: t0 - 5 * HORA,
    ultimoEstado: 'pronta',
  })
  // um retorno que dispara durante a visita
  criaRotina({
    agenteId: seiva.id,
    nome: 'Retorno: conferir se o Caio respondeu sobre o contrato',
    quando: 'uma vez',
    instrucao: 'Confira se o Caio respondeu sobre o contrato',
    conversaId: dLia.id,
    proximaEm: t0 + 3 * MIN,
  })

  // trabalho em curso: Teo implementando, Ana esperando aprovação
  const eTeo = criaExecucao({
    agenteId: teo.id,
    pedido: 'Implementa o arrastar e soltar no quadro de tarefas e roda os testes',
    titulo: 'Arrastar e soltar no quadro',
    conversaId: dTeo.id,
    tarefaId: quadro.id,
    criadoEm: t0 - 24 * MIN,
  })
  eTeo.estado = 'rodando'
  eTeo.passos = [
    { texto: 'Li Trabalho.tsx e o estilo do quadro', estado: 'feito', em: t0 - 23 * MIN },
    { texto: 'Escrevi o arrastar com a API nativa', estado: 'feito', em: t0 - 15 * MIN },
    { texto: 'Adicionei o teclado: setas movem o cartão', estado: 'rodando', em: t0 - 4 * MIN },
  ]
  teo.estado = 'trabalhando'
  teo.atividade = 'Adicionei o teclado: setas movem o cartão'
  teo.estadoDesde = t0 - 24 * MIN

  const eAna = criaExecucao({
    agenteId: ana.id,
    pedido: 'Puxa os preços atuais do Nimbo pela API pública deles',
    titulo: 'Preços do Nimbo',
    conversaId: dAna.id,
    criadoEm: t0 - 11 * MIN,
  })
  eAna.estado = 'esperando'
  eAna.passos = [
    { texto: 'Achei a documentação da API', estado: 'feito', em: t0 - 11 * MIN },
    { texto: 'Chamar api.nimbo.dev/v1/planos', estado: 'esperando', em: t0 - 10 * MIN },
  ]
  const apAna: Aprovacao = {
    id: novoId('ap'),
    workspaceId: ws.id,
    execucaoId: eAna.id,
    agenteId: ana.id,
    conversaId: dAna.id,
    ferramenta: 'chamar_api',
    argumentos: { url: 'https://api.nimbo.dev/v1/planos', metodo: 'GET' },
    titulo: 'Chamar api.nimbo.dev/v1/planos',
    resumo: 'GET https://api.nimbo.dev/v1/planos\nsem corpo, sem credenciais',
    risco: 'medio',
    motivo: 'Modo cuidadoso de Ana (muda algo)',
    liberavel: true,
    estado: 'pendente',
    decididaPor: null,
    decididaEm: null,
    criadoEm: t0 - 10 * MIN,
  }
  aprovacoes.push(apAna)
  m(dAna.id, ana, 'Achei a API pública. Vou chamar um endereço de fora, então preciso do seu ok.', 10 * MIN, {
    partes: [{ tipo: 'aprovacao', aprovacaoId: apAna.id }],
  }).execucaoId = eAna.id
  ana.estado = 'esperando'
  ana.atividade = apAna.titulo
  ana.estadoDesde = t0 - 10 * MIN

  // auditoria
  const ev = (tipo: string, resumo: string, atras: number, ator: PessoaD | Agente) =>
    eventos.push({
      id: novoId('ev'),
      workspaceId: ws.id,
      tipo,
      atorTipo: 'workspaceId' in ator ? 'agente' : 'pessoa',
      atorId: ator.id,
      iniciador: 'workspaceId' in ator ? 'nao_registrado' : 'pessoa',
      iniciadorId: 'workspaceId' in ator ? null : ator.id,
      resumo,
      dados: {},
      criadoEm: t0 - atras,
    })
  ev('aprovacao.pedida', 'Pediu: Chamar api.nimbo.dev/v1/planos', 10 * MIN, ana)
  ev('tarefa.movida', 'Moveu #4 para Fazendo', 24 * MIN, teo)
  ev('agente.alterado', 'Mudou acessos de Teo', 2 * HORA, eu)
  ev('aprovacao.aprovada', 'Aprovou: Rodar bun test', 7 * HORA, marina)
  ev('entrega.criada', 'Entregou Custos de IA da semana', DIA + 5 * HORA, rui)
  ev('rotina.alterada', 'Mudou o horário de Custos da semana', 2 * DIA, rui)
  ev('aprovacao.recusada', 'Recusou: Apagar pasta dist/', 3 * DIA, eu)
  ev('agente.criado', 'Criou o agente Max', 6 * DIA, eu)
  ev('agente.criado', 'Criou a agente Bia', 10 * DIA, marina)
  ev('pessoa.entrou', 'Caio Lima entrou no workspace', 12 * DIA, caio)
  ev('segredo.salvo', 'Salvou ANTHROPIC_API_KEY', 39 * DIA, eu)
  ev('workspace.criado', 'Criou o workspace Time Broto', 40 * DIA, eu)
  eventos.sort((a, b) => b.criadoEm - a.criadoEm)

  // o Teo continua de onde parou
  setTimeout(async () => {
    const ok = await anda(eTeo, teo, ['Rodei os testes do quadro', 'Conferi no celular'])
    if (!ok) return
    const conteudo =
      '# Arrastar e soltar\n\nTeo · hoje\n\n- Cartões arrastam entre colunas com a API nativa\n- Setas movem o cartão com o teclado\n- A coluna destaca ao passar por cima\n\nTestes: 36 passaram, 0 falharam.\n'
    const en = criaEntrega(teo, 'notas/entrega-arrastar.md', 'Arrastar e soltar no quadro', conteudo, eTeo.id)
    termina(
      eTeo,
      teo,
      'Pronto: o quadro aceita arrastar e soltar, com teclado também. Os 36 testes passaram. Deixei a tarefa em revisão.',
      [
        {
          tipo: 'entrega',
          entregaId: en.id,
          titulo: en.titulo,
          formato: 'md',
          resumo: 'O que mudou no quadro e o resultado dos testes.',
        },
      ],
    )
  }, 9000)
  filas.set(teo.id, espera(16_000))
  // a Ana espera a decisão
  filas.set(
    ana.id,
    new Promise<void>((fim) => {
      continuacoes.set(eAna.id, async () => {
        continuacoes.delete(eAna.id)
        const aprovada = apAna.estado === 'aprovada'
        salva(eAna, {
          estado: 'rodando',
          passos: eAna.passos.map((p) =>
            p.estado === 'esperando' ? { ...p, estado: aprovada ? 'feito' : 'falhou' } : p,
          ),
        })
        defineEstado(ana, 'trabalhando', aprovada ? 'Lendo a resposta da API' : 'Procurando outro caminho')
        await espera(1600)
        termina(
          eAna,
          ana,
          aprovada
            ? 'A API respondeu. Planos atuais do Nimbo:\n\n- **Grátis**: 1 agente, 100 execuções/mês\n- **Time**: R$ 49 por pessoa, agentes ilimitados\n- **Empresa**: sob consulta, com SSO\n\nQuer que eu compare com o nosso plano no documento de preços?'
            : 'Tudo bem, não chamei a API. Posso ler a página de preços pública no lugar, se preferir.',
          [],
        )
        fim()
      })
    }),
  )
}

semeia()

// agendador: retornos e rotinas vencidas
setInterval(() => {
  for (const r of rotinas) {
    if (!r.ativa || !r.proximaEm || r.proximaEm > agora()) continue
    disparaRotina(r)
  }
}, 5000)

export function disparaRotina(r: Rotina, manual = false) {
  const a = agente(r.agenteId)
  if (!a) return
  const conversaId = r.conversaId ?? direta(a).id
  const e = criaExecucao({
    agenteId: a.id,
    pedido: `Rotina agendada: ${r.instrucao}`,
    titulo: r.nome,
    conversaId,
    rotinaId: r.id,
  })
  r.ultimaEm = agora()
  if (r.quando === 'uma vez') {
    if (!manual) {
      r.ativa = false
      r.proximaEm = null
    }
    if (/caio|contrato/i.test(r.instrucao)) {
      // retorno com resposta própria
      e.rotinaId = null
      e.pedido = 'Rotina agendada: confira o contrato'
    }
  } else if (!manual) r.proximaEm = proxima(r.quando, agora() + MIN, ws.ajustes.fuso)
  avisa({ tipo: 'rotina', rotina: r })
  avisa({ tipo: 'execucao', execucao: e })
  if (/caio|contrato/i.test(r.instrucao)) {
    filas.set(
      a.id,
      (filas.get(a.id) ?? Promise.resolve()).then(async () => {
        salva(e, { estado: 'rodando' })
        defineEstado(a, 'pensando', r.nome)
        await espera(1200)
        if (!(await anda(e, a, ['Li as mensagens do Caio em #geral']))) return
        termina(
          e,
          a,
          'Voltei, como combinado: o Caio ainda não respondeu sobre o contrato. Quer que eu mande um lembrete para ele em #geral?',
          [],
        )
        r.ultimoEstado = 'pronta'
        avisa({ tipo: 'rotina', rotina: r })
      }),
    )
    return
  }
  enfileira(e)
}

// ---- a API

type Corpo = Record<string, unknown>
export interface Pedido {
  metodo: string
  partes: string[]
  busca: URLSearchParams
  corpo: Corpo
}

export type Resposta = [number, unknown]

export type Area = (p: Pedido) => Resposta | undefined

export const exige = <T>(x: T | null | undefined, msg = 'Não encontrado.'): T => {
  if (x === null || x === undefined) throw new ErroPedido(404, msg)
  return x
}

export function painel() {
  return {
    workspace: ws,
    cargo: eu.cargo,
    permissoes: TODAS_PERMISSOES,
    escopo: 'tudo' as const,
    membros: membrosDemo(),
    setores: [...setores].sort((a, b) => a.ordem - b.ordem),
    cargosTime,
    meuUso: usoDaPessoa(eu.id),
    agentes: agentes.filter((a) => !a.arquivado),
    conversas: conversas
      .map(conversaParaLista)
      .sort((a, b) => a.tipo.localeCompare(b.tipo) || a.nome.localeCompare(b.nome)),
    aprovacoes: aprovacoes.filter((a) => a.estado === 'pendente'),
    propostas: propostasDemo.filter((x) => x.estado === 'aberta'),
    habilidades: [...habilidades].sort((a, b) => b.usos - a.usos || a.titulo.localeCompare(b.titulo)),
    conexoes,
    provedores: PROVEDORES,
    grupos: GRUPOS_FERRAMENTAS,
    maquinas,
  }
}

export function precoDemo(agenteId: string, entrada: number, saida: number) {
  const a = agente(agenteId)
  return a ? (custo(a.provedor, a.modelo, entrada, saida, ws.ajustes.precos) ?? 0) : 0
}
export function donoDemo(agenteId: string) {
  return agente(agenteId)?.responsavelId ?? null
}

export function usoDaPessoa(pessoaId: string) {
  const m = membrosDemo().find((x) => x.id === pessoaId)
  const desde = inicioDoMes()
  const u = somaUsoPorPessoa(
    execucoes.filter((e) => e.criadoEm >= desde),
    precoDemo,
    donoDemo,
  ).find((x) => x.pessoaId === pessoaId)
  const lim = m ? limiteDe(m, ws.ajustes.limites) : { valor: null, origem: 'padrao' as const }
  return {
    gasto: u?.gasto ?? 0,
    pedidos: u?.pedidos ?? 0,
    limite: lim.valor,
    origem: lim.origem,
    noLimite: ws.ajustes.limites.noLimite,
  }
}

function conta() {
  if (!logado) return { pessoa: null, primeiroAcesso: false }
  const { cargo: _, ...pessoa } = eu
  return { pessoa, workspaces: [{ ...ws, cargo: eu.cargo }] }
}

export function para(e: Execucao) {
  if (['pronta', 'falhou', 'parada'].includes(e.estado)) return e
  paradas.add(e.id)
  salva(e, { estado: 'parada' })
  fechaDelegacaoDemo(e, 'cancelada', 'uma pessoa parou o trabalho')
  for (const ap of aprovacoes) {
    if (ap.execucaoId === e.id && ap.estado === 'pendente') {
      Object.assign(ap, { estado: 'recusada', decididaEm: agora() })
      avisa({ tipo: 'aprovacao', aprovacao: ap })
    }
  }
  const a = agente(e.agenteId)
  if (a) defineEstado(a, 'parado')
  continuacoes.delete(e.id)
  return e
}

const atualizacaoDemo = {
  modo: 'vps' as const,
  atual: '0.2.0',
  nova: {
    versao: '0.3.0',
    notas:
      '## Novidades\n- Integrações: apps de fora escrevem nos canais\n- Agentes conversam e perguntam com opções\n- Contas Claude por login, com rodízio',
    endereco: 'https://github.com/broto-chat/broto-chat/releases',
    publicadaEm: null,
  },
  procurouEm: Date.now() - 40 * 60_000,
  erro: null,
  automatica: true,
  podeAplicar: true,
  comando: null,
  atualizandoDesde: null,
  resultado: null,
}

function trata(p: Pedido): [number, unknown] {
  const [r0, r1, r2] = p.partes
  const b = p.corpo
  const m = p.metodo

  if (r0 === 'health') return [200, { ok: true, versao: 'demo' }]
  // ADR 0058: na demonstração, um servidor de VPS com uma versão nova esperando
  if (r0 === 'servidor' && r1 === 'atualizacao') {
    if (r2 === 'aplicar') throw new ErroPedido(409, 'Na demonstração não há servidor para atualizar.')
    if (m === 'PATCH') atualizacaoDemo.automatica = b.automatica === true
    if (r2 === 'procurar') atualizacaoDemo.procurouEm = agora()
    return [200, atualizacaoDemo]
  }
  if (r0 === 'sso' && r1 === 'descobrir') {
    const d = (p.busca.get('email') ?? '').split('@')[1]?.toLowerCase() ?? ''
    return [
      200,
      ws.ajustes.sso.ativo && ws.ajustes.sso.dominios.includes(d)
        ? [{ id: ws.id, nome: ws.nome, exigir: ws.ajustes.sso.exigir }]
        : [],
    ]
  }
  if (r0 === 'convite') {
    const cv = exige(
      convites.find((x) => x.token === r1 && !x.aceitoEm),
      'Este convite já foi usado ou foi cancelado.',
    )
    if (r2 === 'aceitar') {
      cv.aceitoEm = agora()
      return [200, { workspaceId: ws.id, workspaces: [{ ...ws, cargo: eu.cargo }] }]
    }
    return [200, { workspace: ws.nome, email: cv.email, cargo: cv.cargo }]
  }
  if (r0 === 'workspaces' && m === 'POST')
    throw new ErroPedido(409, 'Na demonstração há um workspace só. Instale o broto.chat para ter vários.')
  if (r0 === 'conta') {
    if (!r1 && m === 'PATCH') {
      if (typeof b.nome === 'string' && b.nome.trim()) eu.nome = b.nome.trim()
      if (b.foto !== undefined) eu.foto = (b.foto as string | null) ?? null
      if (b.idioma) eu.idioma = b.idioma as PessoaD['idioma']
      return [200, conta().pessoa]
    }
    if (!r1) return [200, conta()]
    if (r1 === 'senha') {
      if (String(b.nova ?? '').length < 8)
        throw new ErroPedido(400, 'a senha precisa de pelo menos 8 caracteres')
      // com 2FA ligado, trocar a senha também pede o código (#597)
      if (eu.doisFatores) codigoDemo(b.codigo)
      let tokensApagados = 0
      for (let i = sessoesDemo.length - 1; i >= 0; i--) {
        const s = sessoesDemo[i]
        if (!s || s.atual) continue
        if (s.tipo === 'navegador' || b.apagarTokens === true) {
          if (s.tipo === 'token') tokensApagados++
          sessoesDemo.splice(i, 1)
        }
      }
      const tokensMantidos = sessoesDemo.filter((s) => s.tipo === 'token').length
      return [200, { ok: true, tokensApagados, tokensMantidos }]
    }
    if (r1 === 'sessoes') {
      if (m === 'DELETE') {
        const i = sessoesDemo.findIndex((x) => x.id === r2)
        if (i < 0) throw new ErroPedido(404, 'Sessão não encontrada.')
        sessoesDemo.splice(i, 1)
        return [200, { ok: true }]
      }
      return [200, sessoesDemo]
    }
    if (r1 === 'tokens') {
      const token = `brt_demo${Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => (x % 36).toString(36)).join('')}`
      sessoesDemo.push({
        id: novoId('tk'),
        tipo: 'token',
        nome: String(b.nome ?? 'Token'),
        criadoEm: agora(),
        usadoEm: null,
        expiraEm: null,
        atual: false,
      })
      return [201, { token }]
    }
    if (r1 === 'dois-fatores') {
      if (r2 === 'iniciar') {
        const segredo = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP'
        return [
          200,
          { segredo, link: `otpauth://totp/broto.chat:${eu.email}?secret=${segredo}&issuer=broto.chat` },
        ]
      }
      if (r2 === 'ligar') {
        if (eu.doisFatores)
          throw new ErroPedido(409, 'O 2FA já está ligado. Desligue antes de trocar o autenticador.')
        if (!/^\d{6}$/.test(String(b.codigo ?? '').replace(/\s/g, '')))
          throw new ErroPedido(400, 'Digite os 6 números do app.')
        eu.doisFatores = true
        return [200, conta().pessoa]
      }
      if (r2 === 'desligar') {
        codigoDemo(b.codigo)
        eu.doisFatores = false
        return [200, conta().pessoa]
      }
    }
    if (r1 === 'esqueci') {
      return [
        202,
        {
          ok: true,
          texto: 'Se esse e-mail tiver conta, chega um link para criar uma senha nova.',
          email: true,
        },
      ]
    }
    if (r1 === 'redefinir') {
      if (b.token === 'vencido') throw new ErroPedido(400, 'Esse link venceu ou já foi usado. Peça outro.')
      return [200, { ok: true }]
    }
    if (r1 === 'sair') {
      logado = false
      return [200, { ok: true }]
    }
    if (r1 === 'entrar' || r1 === 'cadastro') {
      logado = true
      return [r1 === 'cadastro' ? 201 : 200, conta()]
    }
  }
  if (r0 !== 'w') throw new ErroPedido(404, 'Não encontrado.')
  if (!logado) throw new ErroPedido(401, 'Entre na sua conta.')
  if (r1 !== ws.id) throw new ErroPedido(404, 'Workspace não encontrado.')

  for (const area of AREAS) {
    const r = area(p)
    if (r) return r
  }
  throw new ErroPedido(404, 'Não encontrado.')
}

/** Responde a um pedido /api/... como o servidor de verdade. */
export async function responde(metodo: string, url: string, corpoTxt: string | null): Promise<Response> {
  const u = new URL(url, 'http://demo')
  const partes = u.pathname
    .replace(/^\/api\/?/, '')
    .split('/')
    .filter(Boolean)
    .map(decodeURIComponent)
  let corpo: Corpo = {}
  try {
    corpo = corpoTxt ? (JSON.parse(corpoTxt) as Corpo) : {}
  } catch {
    // corpo inválido: fica vazio
  }
  await espera(60 + Math.random() * 120)
  try {
    const [status, dados] = trata({ metodo: metodo.toUpperCase(), partes, busca: u.searchParams, corpo })
    return new Response(JSON.stringify(dados), { status, headers: { 'content-type': 'application/json' } })
  } catch (e) {
    const status = e instanceof ErroPedido ? e.status : 500
    const msg = e instanceof ErroPedido ? e.message : 'Algo deu errado do nosso lado.'
    if (!(e instanceof ErroPedido)) console.error(e)
    const extra = e instanceof ErroPedido ? e.extra : {}
    return new Response(JSON.stringify({ erro: msg, ...extra }), {
      status,
      headers: { 'content-type': 'application/json' },
    })
  }
}
