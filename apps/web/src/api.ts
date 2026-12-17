import type {
  AcaoDeReuniao,
  Agente,
  AjustesWorkspace,
  AppCatalogo,
  Aprovacao,
  CabecalhoConexao,
  Cargo,
  CargoTime,
  ChatTelegram,
  Conexao,
  ContaIa,
  Conversa,
  Convite,
  Delegacao,
  Entrega,
  Escopo,
  EstadoAtualizacao,
  EstadoTela,
  Evento,
  ExcecaoCanal,
  Execucao,
  GRUPOS_FERRAMENTAS,
  Habilidade,
  Integracao,
  ItemCaixa,
  ItemCofre,
  ItemDeFora,
  ItemDoPlano,
  LadoDaFala,
  Maquina,
  Memoria,
  Mensagem,
  MensagemAgendada,
  ModeloReuniao,
  ModeloVozLocal,
  MotorVoz,
  Mudanca,
  OrdemRegistrada,
  PacoteDeTime,
  PaginaWiki,
  PainelOperacao,
  Participante,
  PerguntaReuniao,
  Permissao,
  Pessoa,
  PROVEDORES,
  Preferencias,
  Proposta,
  Provedor,
  RegrasCerebro,
  RespostaLaco,
  RespostaSaude,
  ResumoAntes,
  ResumoDeReuniao,
  ResumoDeUsos,
  Reuniao,
  Rotina,
  SaudeServidor,
  Sessao,
  Setor,
  SituacaoAgenda,
  SituacaoVoz,
  Tarefa,
  TrechoReuniao,
  UsoDeConexao,
  Workspace,
} from '@broto/tipos'
import { rascunhos } from './telas/rascunhoNoAparelho'

export class ErroApi extends Error {
  constructor(
    readonly status: number,
    msg: string,
    /** o corpo da resposta (ex.: precisaCodigo na entrada com dois fatores) */
    readonly dados?: Record<string, unknown>,
    /** segundos do Retry-After, quando o servidor pede para esperar (429) */
    readonly espera?: number,
  ) {
    super(msg)
  }
}

/** O que a troca de senha devolve: quantos tokens pessoais saíram e quantos continuam valendo. */
export interface SenhaTrocada {
  ok: true
  tokensApagados?: number
  tokensMantidos?: number
}

/** O que a pessoa lê quando uma decisão de aprovação falha. */
export const FALHA_DECISAO = 'Não deu para registrar sua decisão. Tente de novo.'

/**
 * Erro ao decidir uma aprovação. No 409 o pedido mudou ou já foi decidido: recarrega o cartão
 * (o painel) para a pessoa ver a versão nova e mostra o texto do servidor (#557).
 */
export function erroDaDecisao(e: unknown, recarregar: () => unknown, padrao = FALHA_DECISAO) {
  if (e instanceof ErroApi && e.status === 409) {
    recarregar()
    return e.message
  }
  return padrao
}

/** O app do GitHub do workspace (ADR 0037, 0054). */
export type EstadoGithubApp = {
  estado: 'nao_criado' | 'criado' | 'instalado' | 'erro'
  podeConectar: boolean
  motivo: string | null
  app: { id: number; slug: string } | null
  instalacao: { id: number; conta: string } | null
  erro: string | null
}

// ---- disco do servidor cheio (507): a tela de bloqueio (ui/DiscoCheio) escuta este evento

export const EVENTO_DISCO_CHEIO = 'broto:disco-cheio'

export type EstadoDisco = { travado: boolean; livre: number | null; destravaCom?: number }

/** O servidor recusou por disco cheio (507): a tela abre na hora, sem esperar o aviso. */
export function avisaDiscoCheio(disco: unknown) {
  const d = (disco ?? {}) as Partial<EstadoDisco>
  window.dispatchEvent(
    new CustomEvent<EstadoDisco>(EVENTO_DISCO_CHEIO, {
      detail: {
        travado: true,
        livre: typeof d.livre === 'number' ? d.livre : null,
        ...(d.destravaCom ? { destravaCom: d.destravaCom } : {}),
      },
    }),
  )
}

async function pede<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  const r = await fetch(`/api${caminho}`, {
    method: metodo,
    headers: corpo === undefined ? {} : { 'content-type': 'application/json' },
    ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
    credentials: 'same-origin',
  })
  const dados = r.headers.get('content-type')?.includes('json') ? await r.json() : await r.text()
  if (!r.ok) {
    // disco do servidor cheio: a tela de bloqueio abre na hora
    if (r.status === 507) avisaDiscoCheio((dados as { disco?: unknown })?.disco)
    const espera = Number(r.headers.get('retry-after'))
    throw new ErroApi(
      r.status,
      (dados as { erro?: string })?.erro ?? 'Não deu certo. Tente de novo.',
      typeof dados === 'object' && dados ? (dados as Record<string, unknown>) : undefined,
      Number.isFinite(espera) && espera > 0 ? espera : undefined,
    )
  }
  return dados as T
}

export type WsComCargo = Workspace & { cargo: Cargo }
export interface Conta {
  pessoa: Pessoa | null
  workspaces?: WsComCargo[]
  primeiroAcesso?: boolean
  /** o servidor está em http fora da máquina e esta pessoa é dona (#460) */
  semHttps?: boolean
}
export interface Membro {
  id: string
  nome: string
  email: string
  cargo: Cargo
  /** cargos do time */
  cargos: string[]
  /** setores de que faz parte */
  setores: string[]
  /** o que vê; null: o padrão do workspace */
  escopo: Escopo | null
}
export interface MeuUso {
  gasto: number
  pedidos: number
  limite: number | null
  origem: 'pessoa' | 'cargo' | 'padrao' | 'dono'
  noLimite: 'parar' | 'avisar'
}
export interface UsoDaPessoa {
  pessoaId: string
  pedidos: number
  gasto: number
  gastoMes: number
  agentes: { agenteId: string; pedidos: number }[]
  limite: number | null
  origem: MeuUso['origem']
  cuidaDe: string[]
  criou: number
}
export interface UsoEquipe {
  desde: number
  todos: boolean
  pessoas: UsoDaPessoa[]
  agora: {
    id: string
    agenteId: string
    pessoaId: string | null
    titulo: string
    estado: Execucao['estado']
    conversaId: string | null
    desde: number
  }[]
}
export interface MapaEquipe {
  canais: { id: string; nome: string; agentes: string[] }[]
  ajudas: { de: string; para: string; vezes: number }[]
}
export type MudancaLote = { id: string } & Partial<
  Pick<Agente, 'setorId' | 'responsavelId' | 'respondeA' | 'provedor' | 'modelo' | 'pausado'>
>
export interface Caixa {
  itens: ItemCaixa[]
  vistaEm: number
}
/** Um item do resumo de volta: só o que basta para listar; o resto mora na Caixa. */
export interface ItemResumo {
  chave: string
  tipo: ItemCaixa['tipo']
  titulo: string
  autor: string
  em: number
}
export interface ResumoDeVolta {
  mostrar: boolean
  /** quanto tempo a pessoa ficou fora (ms) */
  fora: number
  grupos: { esperando: ItemResumo[]; falhou: ItemResumo[]; feito: ItemResumo[] }
  total: number
}
export interface Painel {
  workspace: Workspace
  cargo: Cargo
  membros: Membro[]
  permissoes: Permissao[]
  /** o que esta pessoa vê (tudo, os setores dela ou só os seus agentes) */
  escopo: Escopo
  setores: Setor[]
  cargosTime: CargoTime[]
  meuUso: MeuUso
  agentes: Agente[]
  conversas: Conversa[]
  aprovacoes: Aprovacao[]
  /** propostas do braço direito esperando uma pessoa */
  propostas: Proposta[]
  habilidades: Habilidade[]
  conexoes: Conexao[]
  /** apps de fora que escrevem nos canais (só o nome, para as mensagens) */
  integracoes?: { id: string; nome: string }[]
  maquinas: Maquina[]
  provedores: typeof PROVEDORES
  grupos: typeof GRUPOS_FERRAMENTAS
}
/** a rotina como a lista mostra; `aviso`: por que a rotina do GitHub não está lendo os eventos */
/** a mensagem agendada como a tela vê: com onde ela vai sair */
export type Agendada = MensagemAgendada & { onde: string }
export type RotinaD = Rotina & { descricao: string; aviso?: string }
export interface PreviaTime {
  de: 'broto' | 'bundle'
  origem: { app: string; ref: string; nome: string }
  pacote: PacoteDeTime
  itens: ItemDoPlano[]
  deFora: ItemDeFora[]
  cerebro: { provedor: Provedor; modelo: string }
}
export interface Inicio {
  aprovacoes: Aprovacao[]
  ativas: Execucao[]
  entregas: Entrega[]
  rotinas: RotinaD[]
}
export interface Provedores {
  segredos: { nome: string; guardado: boolean; noAmbiente: boolean }[]
  ollama: { url: string; ligado: boolean; modelos: string[] }
  claudeCode: { instalado: boolean }
}
export interface NovaConexao {
  app: string
  nome?: string
  transporte?: Conexao['transporte']
  url?: string
  args?: string[]
  /** `automatico`: entra aberto e, se o servidor pedir conta, passa para OAuth */
  autenticacao?: Conexao['autenticacao'] | 'automatico'
  /** cabeçalhos extras (os valores vão para o cofre) */
  cabecalhos?: CabecalhoConexao[]
  token?: string
  /** modo de token do app do catálogo (ex.: Atlassian `pessoal` ou `servico`) */
  modoToken?: string
  email?: string
  clienteId?: string
  clienteSegredo?: string
  agentes?: string[]
}
/** O que ocupa a pasta de dados do servidor, e o disco dele. */
export interface OcupacaoServidor {
  partes: { id: string; nome: string; bytes: number }[]
  copiasAntigas: number
  completo: boolean
  disco: { livre: number; total: number } | null
}
export interface Ligacao {
  conexao: Conexao
  /** OAuth: endereço para a pessoa entrar na conta */
  entrar: string | null
}
export interface UsoDia {
  dia: string
  agenteId: string
  execucoes: number
  entrada: number
  saida: number
}
export type DadosHabilidade = Pick<Habilidade, 'nome' | 'titulo' | 'descricao' | 'instrucao' | 'agenteId'>
export interface Arquivo {
  nome: string
  pasta: boolean
  tamanho: number
}

const w = (ws: string, resto = '') => `/w/${ws}${resto}`

/** Os provedores de nuvem onde dá para criar uma máquina, e se a chave deles já está no cofre. */
export interface Nuvens {
  /** este servidor tem endereço público (a VPS precisa chegar nele) */
  publico: boolean
  provedores: {
    id: string
    nome: string
    chave: string
    regioes: { id: string; nome: string }[]
    tamanhos: { id: string; nome: string }[]
    temChave: boolean
  }[]
}

/** Uma mensagem achada na busca do workspace (ADR 0067). */
export interface AchadoMensagem {
  id: string
  conversaId: string
  threadId: string | null
  autorTipo: Mensagem['autorTipo']
  autorId: string | null
  criadoEm: number
  trecho: string
}

/** Prévia de um link nas mensagens (ADR 0063). */
export interface PreviaLink {
  url: string
  site: string
  titulo: string
  descricao?: string
}

export const api = {
  /** pública: o painel da tela de login mostra com que servidor a pessoa está falando */
  infoServidor: () =>
    pede<{ ok: boolean; app: string; versao: string; publico: string | null }>('GET', '/health'),
  conta: () => pede<Conta>('GET', '/conta'),
  /** ADR 0058: versão nova do servidor, só para quem é dono do servidor (403 para os outros) */
  atualizacao: () => pede<EstadoAtualizacao>('GET', '/servidor/atualizacao'),
  procuraAtualizacao: () => pede<EstadoAtualizacao>('POST', '/servidor/atualizacao/procurar'),
  aplicaAtualizacao: () => pede<EstadoAtualizacao>('POST', '/servidor/atualizacao/aplicar'),
  /** #483: saúde do servidor (cópia, HTTPS, disco, máquinas); 403 para quem não administra */
  saudeServidor: (ws: string) => pede<SaudeServidor>('GET', w(ws, '/servidor/saude')),
  /** cópia do banco agora, na pasta de cópias do servidor (só o dono do servidor) */
  copiaServidor: () => pede<{ destino: string }>('POST', '/servidor/copia'),
  discoServidor: () => pede<OcupacaoServidor>('GET', '/servidor/disco'),
  apagaCopiasAntigas: () =>
    pede<{ apagadas: number; bytes: number }>('POST', '/servidor/disco/copias-antigas'),
  /** #480: o que há de novo na versão em uso e se esta pessoa já viu */
  notasVersao: () => pede<{ versao: string; notas: string[]; visto: boolean }>('GET', '/conta/notas-versao'),
  vistoNotasVersao: () => pede<{ ok: boolean }>('POST', '/conta/notas-versao/visto'),
  mudaAtualizacao: (automatica: boolean) =>
    pede<EstadoAtualizacao>('PATCH', '/servidor/atualizacao', { automatica }),
  /** #537: o app conta um erro seu ao workspace (sem dado pessoal) */
  relataErro: (ws: string, d: { tipo: string; mensagem: string; onde?: string }) =>
    pede<{ ok: boolean }>('POST', w(ws, '/erros'), d),
  cadastro: (d: { nome: string; email: string; senha: string; workspace?: string; convite?: string }) =>
    pede<Conta>('POST', '/conta/cadastro', d),
  entrar: (d: { email: string; senha: string; codigo?: string }) => pede<Conta>('POST', '/conta/entrar', d),
  sair: () => pede('POST', '/conta/sair'),
  /** #717: pede o link de senha nova; a resposta é a mesma para qualquer e-mail (`email: false` = servidor sem e-mail) */
  esqueciSenha: (email: string) =>
    pede<{ ok: boolean; texto: string; email: boolean }>('POST', '/conta/esqueci', { email }),
  /** #717: gasta o link de uso único; não abre sessão */
  redefineSenha: (token: string, senha: string) =>
    pede<{ ok: boolean }>('POST', '/conta/redefinir', { token, senha }),
  /** #356: entrada sem senha no próprio computador; desligada por padrão no servidor */
  entradaLocalDisponivel: () => pede<{ disponivel: boolean }>('GET', '/conta/entrar-neste-computador'),
  entraNesteComputador: (bilhete: string) =>
    pede<Conta>('POST', '/conta/entrar-neste-computador', { bilhete }),
  mudaConta: (d: { nome?: string; foto?: string | null; idioma?: Pessoa['idioma'] }) =>
    pede<Pessoa>('PATCH', '/conta', d),
  /** com 2FA ligado o servidor pede `codigo`; `apagarTokens` apaga os tokens pessoais junto (#597) */
  mudaSenha: (atual: string, nova: string, extra: { codigo?: string; apagarTokens?: boolean } = {}) =>
    pede<SenhaTrocada>('POST', '/conta/senha', { atual, nova, ...extra }),
  /** #481: bilhete de 2 min e uso único para parear o celular por QR (só sessão de navegador) */
  emiteParearCelular: () =>
    pede<{ bilhete: string; url: string; validadeS: number }>('POST', '/conta/parear-celular'),
  /** #481: o celular gasta o bilhete e abre a própria sessão */
  /** #1049: quem vai entrar com este QR, sem gastar o bilhete */
  veParearCelular: (bilhete: string) =>
    pede<{ nome: string; dispositivo: string; restaS: number }>('POST', '/conta/parear-celular/ver', {
      bilhete,
    }),
  entraParearCelular: (bilhete: string) => pede<Conta>('POST', '/conta/parear-celular/entrar', { bilhete }),
  sessoes: () => pede<Sessao[]>('GET', '/conta/sessoes'),
  fechaSessao: (id: string) => pede('DELETE', `/conta/sessoes/${id}`),
  criaToken: (nome: string) =>
    pede<{ token: string; urlInsegura?: boolean }>('POST', '/conta/tokens', { nome }),
  iniciaDoisFatores: () => pede<{ segredo: string; link: string }>('POST', '/conta/dois-fatores/iniciar'),
  ligaDoisFatores: (segredo: string, codigo: string) =>
    pede<Pessoa>('POST', '/conta/dois-fatores/ligar', { segredo, codigo }),
  desligaDoisFatores: (senha: string, codigo: string) =>
    pede<Pessoa>('POST', '/conta/dois-fatores/desligar', { senha, codigo }),
  criaWorkspace: (nome: string) => pede<Workspace>('POST', '/workspaces', { nome }),
  convite: (token: string) =>
    pede<{ workspace: string; email: string; cargo: Cargo }>('GET', `/convite/${token}`),
  aceitaConvite: (token: string) =>
    pede<{ workspaceId: string; workspaces: WsComCargo[] }>('POST', `/convite/${token}/aceitar`),

  pessoas: (ws: string) =>
    pede<{ membros: Membro[]; convites: Convite[]; email: boolean }>('GET', w(ws, '/pessoas')),
  convida: (ws: string, email: string, cargo: 'admin' | 'membro') =>
    pede<{ convite: Convite; link: string; enviado: boolean }>('POST', w(ws, '/convites'), { email, cargo }),
  cancelaConvite: (ws: string, id: string) => pede('DELETE', w(ws, `/convites/${id}`)),
  mudaCargo: (ws: string, pessoa: string, cargo: Cargo) =>
    pede<Membro[]>('PATCH', w(ws, `/membros/${pessoa}`), { cargo }),
  mudaCargosDe: (ws: string, pessoa: string, cargos: string[]) =>
    pede<Membro[]>('PATCH', w(ws, `/membros/${pessoa}`), { cargos }),
  mudaVisao: (ws: string, pessoa: string, d: { setores?: string[]; escopo?: Escopo | null }) =>
    pede<Membro[]>('PATCH', w(ws, `/membros/${pessoa}`), d),
  sso: (ws: string) =>
    pede<{ segredoGuardado: boolean; volta: string; entrar: string }>('GET', w(ws, '/sso')),
  ssoSegredo: (ws: string, valor: string) =>
    pede<{ segredoGuardado: boolean }>('PUT', w(ws, '/sso/segredo'), { valor }),
  ssoTesta: (ws: string, emissor: string) =>
    pede<{ ok: boolean; emissor?: string; erro?: string }>('POST', w(ws, '/sso/testar'), { emissor }),
  scim: (ws: string) =>
    pede<{ url: string; token: { criadoEm: number; usadoEm: number | null } | null }>('GET', w(ws, '/scim')),
  scimToken: (ws: string) => pede<{ token: string; url: string }>('POST', w(ws, '/scim/token')),
  scimRevoga: (ws: string) => pede('DELETE', w(ws, '/scim/token')),
  ssoDescobre: (email: string) =>
    pede<{ id: string; nome: string; exigir: boolean }[]>(
      'GET',
      `/sso/descobrir?email=${encodeURIComponent(email)}`,
    ),
  tiraDoTime: (ws: string, pessoa: string) => pede('DELETE', w(ws, `/membros/${pessoa}`)),
  preferencias: (ws: string) => pede<Preferencias>('GET', w(ws, '/preferencias')),
  salvaPreferencias: (ws: string, p: Preferencias) => pede<Preferencias>('PUT', w(ws, '/preferencias'), p),
  /** O Broto da pessoa (#789, ADR 0048): vale em todos os workspaces, app e notch */
  urlExportar: (ws: string) => `/api${w(ws, '/exportar')}`,
  /** a conversa (ou uma thread) em Markdown, para baixar */
  urlExportaConversa: (ws: string, conversaId: string, threadId?: string) =>
    `/api${w(ws, `/conversas/${conversaId}/exportar`)}${threadId ? `?thread=${encodeURIComponent(threadId)}` : ''}`,
  /** baixa o Markdown da conversa; erro do servidor vira ErroApi, para a tela dizer o que houve */
  baixaConversa: async (ws: string, conversaId: string, threadId?: string) => {
    const r = await fetch(api.urlExportaConversa(ws, conversaId, threadId), { credentials: 'same-origin' })
    if (!r.ok) throw new ErroApi(r.status, 'Não deu para baixar. Tente de novo.')
    const nome = /filename\*=UTF-8''([^;]+)/.exec(r.headers.get('content-disposition') ?? '')?.[1]
    const url = URL.createObjectURL(await r.blob())
    const a = document.createElement('a')
    a.href = url
    a.download = nome ? decodeURIComponent(nome) : 'conversa.md'
    a.click()
    URL.revokeObjectURL(url)
  },
  urlRelatorioErros: (ws: string) => `/api${w(ws, '/erros/relatorio')}`,
  previaTime: (ws: string, arquivo: unknown, escolha?: string[]) =>
    pede<PreviaTime>('POST', w(ws, '/time/previa'), { arquivo, ...(escolha ? { escolha } : {}) }),
  claudeCodeDoGithub: (ws: string, url: string) =>
    pede<{ pacote: PacoteDeTime; falhas: { caminho: string; motivo: string }[]; cortadas: number }>(
      'POST',
      w(ws, '/time/claude-code/github'),
      { url },
    ),
  importaTime: (
    ws: string,
    arquivo: unknown,
    escolha: string[],
    cerebro?: { provedor: Provedor; modelo: string },
  ) =>
    pede<{ itens: ItemDoPlano[]; contagem: Record<string, number> }>('POST', w(ws, '/time/importar'), {
      arquivo,
      escolha,
      ...(cerebro ? { cerebro } : {}),
    }),
  timesImportados: (ws: string) =>
    pede<{ pacotes: { app: string; ref: string; tipo: string; n: number; em: number }[] }>(
      'GET',
      w(ws, '/time/importados'),
    ),
  urlExportarTime: (ws: string) => `/api${w(ws, '/time/exportar')}`,
  apagaWorkspace: (ws: string, confirma: string) => pede('DELETE', w(ws), { confirma }),

  painel: (ws: string) => pede<Painel>('GET', w(ws)),
  ajusta: (ws: string, d: { nome?: string; ajustes?: Partial<AjustesWorkspace> }) =>
    pede<Workspace>('PATCH', w(ws), d),
  inicio: (ws: string) => pede<Inicio>('GET', w(ws, '/inicio')),

  agente: (ws: string, id: string) =>
    pede<{
      agente: Agente
      execucoes: Execucao[]
      rotinas: RotinaD[]
      uso: { execucoes: number; entrada: number; saida: number }
    }>('GET', w(ws, `/agentes/${id}`)),
  criaAgente: (ws: string, d: Partial<Agente>) =>
    pede<{ agente: Agente; conversaId: string }>('POST', w(ws, '/agentes'), d),
  mudaAgente: (ws: string, id: string, d: Partial<Agente>) =>
    pede<Agente>('PATCH', w(ws, `/agentes/${id}`), d),
  arquiva: (ws: string, id: string) => pede<Agente>('POST', w(ws, `/agentes/${id}/arquivar`)),
  duplica: (ws: string, id: string) =>
    pede<{ agente: Agente; conversaId: string }>('POST', w(ws, `/agentes/${id}/duplicar`)),
  versoes: (ws: string, id: string) =>
    pede<{ em: number; por: string; instrucoes: string }[]>('GET', w(ws, `/agentes/${id}/versoes`)),
  conversaCom: (ws: string, id: string) => pede<Conversa>('POST', w(ws, `/agentes/${id}/conversa`)),
  arquivos: (ws: string, id: string, pasta = '.') =>
    pede<Arquivo[]>('GET', w(ws, `/agentes/${id}/arquivos?pasta=${encodeURIComponent(pasta)}`)),
  urlArquivo: (ws: string, id: string, caminho: string) =>
    `/api${w(ws, `/agentes/${id}/arquivo?caminho=${encodeURIComponent(caminho)}`)}`,

  conversa: (ws: string, id: string) =>
    pede<{ conversa: Conversa; participantes: Participante[] }>('GET', w(ws, `/conversas/${id}`)),
  criaCanal: (ws: string, d: { nome: string; descricao?: string; agentes?: string[] }) =>
    pede<Conversa>('POST', w(ws, '/conversas'), d),
  participante: (ws: string, id: string, d: Participante & { remover?: boolean }) =>
    pede<Participante[]>('POST', w(ws, `/conversas/${id}/participantes`), d),
  /** busca nas mensagens que a pessoa vê (ADR 0067) */
  buscaMensagens: (ws: string, q: string, f: { de?: string; em?: string } = {}) =>
    pede<AchadoMensagem[]>(
      'GET',
      w(
        ws,
        `/mensagens/busca?${new URLSearchParams({ q, ...(f.de ? { de: f.de } : {}), ...(f.em ? { em: f.em } : {}) })}`,
      ),
    ),
  previa: (ws: string, url: string) =>
    pede<{ previa: PreviaLink | null }>('GET', w(ws, `/previa?url=${encodeURIComponent(url)}`)),
  /** põe ou tira a sua reação a uma mensagem */
  reage: (ws: string, mensagemId: string, emoji: string) =>
    pede<Mensagem>('POST', w(ws, `/mensagens/${mensagemId}/reacao`), { emoji }),
  /** enviar depois: o servidor manda no horário, como a pessoa */
  agendaMensagem: (
    ws: string,
    conversaId: string,
    texto: string,
    quando: number,
    threadId: string | null = null,
  ) => pede<Agendada>('POST', w(ws, `/conversas/${conversaId}/agendadas`), { texto, quando, threadId }),
  agendadas: (ws: string) => pede<Agendada[]>('GET', w(ws, '/agendadas')),
  cancelaAgendada: (ws: string, id: string) => pede<Agendada>('DELETE', w(ws, `/agendadas/${id}`)),
  tentaAgendadaDeNovo: (ws: string, id: string) =>
    pede<Agendada>('POST', w(ws, `/agendadas/${id}/tentar-de-novo`)),
  /** vota numa enquete; lista vazia tira o voto (ADR 0078) */
  vota: (ws: string, mensagemId: string, opcoes: number[]) =>
    pede<Mensagem>('POST', w(ws, `/mensagens/${mensagemId}/voto`), { opcoes }),
  /** responde um cartão de opções (ADR 0064) */
  escolhe: (ws: string, mensagemId: string, opcao: number) =>
    pede<{ mensagem: Mensagem; resposta: Mensagem }>('POST', w(ws, `/mensagens/${mensagemId}/escolha`), {
      opcao,
    }),
  // Telegram (ADR 0071)
  telegram: (ws: string) =>
    pede<{ bot: { usuario: string } | null; podeConfigurar: boolean; chats: ChatTelegram[] }>(
      'GET',
      w(ws, '/telegram'),
    ),
  ligaTelegram: (ws: string, token: string) =>
    pede<{ usuario: string }>('PUT', w(ws, '/telegram'), { token }),
  tiraTelegram: (ws: string) => pede('DELETE', w(ws, '/telegram')),
  linkTelegram: (ws: string, agenteId: string) =>
    pede<{ link: string; expiraEm: number }>('POST', w(ws, '/telegram/link'), { agenteId }),
  desligaTelegram: (ws: string, id: string) => pede('DELETE', w(ws, `/telegram/chats/${id}`)),
  mensagens: (ws: string, id: string, thread?: string) =>
    pede<Mensagem[]>('GET', w(ws, `/conversas/${id}/mensagens${thread ? `?thread=${thread}` : ''}`)),
  envia: (
    ws: string,
    id: string,
    texto: string,
    threadId: string | null = null,
    anexos: string[] = [],
    voz?: { anexo: string; duracaoMs: number; transcricao?: string },
  ) =>
    pede<Mensagem>('POST', w(ws, `/conversas/${id}/mensagens`), {
      texto,
      threadId,
      ...(anexos.length ? { anexos } : {}),
      ...(voz ? { voz } : {}),
    }),
  /** sobe um arquivo para a conversa; vai numa mensagem pelo id (ADR 0068) */
  anexa: async (ws: string, conversaId: string, f: File) => {
    const r = await fetch(`/api${w(ws, `/conversas/${conversaId}/anexos`)}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'content-type': 'application/octet-stream',
        'x-nome': encodeURIComponent(f.name),
        'x-tipo': f.type,
      },
      body: f,
    })
    const d = (await r.json().catch(() => ({}))) as { id?: string; erro?: string }
    if (!r.ok || !d.id) throw new Error(d.erro ?? 'Não foi possível enviar o arquivo.')
    return d as { id: string }
  },
  urlAnexo: (ws: string, id: string) => `/api${w(ws, `/anexos/${id}`)}`,
  /** se a fala vira texto neste espaço, com que motor, e os modelos locais */
  voz: (ws: string) => pede<SituacaoVoz>('GET', w(ws, '/voz')),
  escolheVoz: (ws: string, corpo: { motor: MotorVoz | null; chave?: string | null }) =>
    pede<SituacaoVoz>('PUT', w(ws, '/voz'), corpo),
  baixaVoz: (ws: string, id: ModeloVozLocal) => pede<SituacaoVoz>('POST', w(ws, `/voz/local/${id}`)),
  apagaVoz: (ws: string, id: ModeloVozLocal) => pede<SituacaoVoz>('DELETE', w(ws, `/voz/local/${id}`)),
  /** ditado: o WAV vira texto; nada fica gravado */
  dita: async (ws: string, wav: Uint8Array<ArrayBuffer>) => {
    const r = await fetch(`/api${w(ws, '/voz/transcreve')}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'audio/wav' },
      body: new Blob([wav], { type: 'audio/wav' }),
    })
    const d = (await r.json().catch(() => ({}))) as { texto?: string; erro?: string }
    if (!r.ok) throw new ErroApi(r.status, d.erro ?? 'Não deu para transcrever. Tente de novo.')
    return d.texto ?? ''
  },
  agenda: (ws: string) => pede<SituacaoAgenda>('GET', w(ws, '/agenda')),
  ligaAgenda: (ws: string) => pede<{ url: string }>('POST', w(ws, '/agenda/google/ligar')),
  desligaAgenda: (ws: string) => pede('DELETE', w(ws, '/agenda/google')),
  reunioes: (ws: string) => pede<Reuniao[]>('GET', w(ws, '/reunioes')),
  reuniao: (ws: string, id: string) =>
    pede<{
      reuniao: Reuniao
      trechos: TrechoReuniao[]
      acoes?: AcaoDeReuniao[]
      resumos?: ResumoDeReuniao[]
    }>('GET', w(ws, `/reunioes/${id}`)),
  /** os próximos passos em aberto de todas as reuniões da pessoa */
  acoesReunioes: (ws: string) =>
    pede<(AcaoDeReuniao & { titulo: string })[]>('GET', w(ws, '/reunioes/acoes')),
  marcaAcaoReuniao: (ws: string, id: string, feita: boolean) =>
    pede<AcaoDeReuniao>('PATCH', w(ws, `/reunioes/acoes/${id}`), { feita }),
  /** o próximo passo vira uma tarefa do quadro (os agentes veem) */
  acaoViraTarefa: (ws: string, id: string) => pede<Tarefa>('POST', w(ws, `/reunioes/acoes/${id}/tarefa`)),
  /** a IA propõe uma mudança nas notas; nada é salvo */
  propostaNotas: (ws: string, id: string, pedido: string) =>
    pede<{ texto: string }>('POST', w(ws, `/reunioes/${id}/proposta`), { pedido }),
  corrigeNomeReuniao: (ws: string, id: string, de: string, para: string) =>
    pede<{ reuniao: Reuniao; trechos: TrechoReuniao[]; trocas: number }>(
      'POST',
      w(ws, `/reunioes/${id}/corrige`),
      {
        de,
        para,
      },
    ),
  /** o resumo de antes de uma reunião da agenda; null sem reuniões anteriores */
  resumoAntes: (ws: string, eventoId: string) =>
    pede<ResumoAntes | null>('GET', w(ws, `/agenda/${encodeURIComponent(eventoId)}/antes`)),
  dicionarioVoz: (ws: string) => pede<string[]>('GET', w(ws, '/voz/dicionario')),
  poeNoDicionario: (ws: string, termo: string) => pede<string[]>('POST', w(ws, '/voz/dicionario'), { termo }),
  tiraDoDicionario: (ws: string, termo: string) =>
    pede<string[]>('DELETE', w(ws, `/voz/dicionario/${encodeURIComponent(termo)}`)),
  criaReuniao: (ws: string, titulo: string, eventoId?: string) =>
    pede<Reuniao>('POST', w(ws, '/reunioes'), { titulo, ...(eventoId ? { eventoId } : {}) }),
  mudaReuniao: (ws: string, id: string, d: { titulo?: string; notas?: string; resumo?: string }) =>
    pede<Reuniao>('PATCH', w(ws, `/reunioes/${id}`), d),
  apagaReuniao: (ws: string, id: string) => pede('DELETE', w(ws, `/reunioes/${id}`)),
  terminaReuniao: (ws: string, id: string) => pede<Reuniao>('POST', w(ws, `/reunioes/${id}/termina`)),
  /** refaz a transcrição com o áudio guardado; o resultado chega pelo aviso reuniao-transcricao */
  retranscreveReuniao: (ws: string, id: string) =>
    pede<{ ok: true }>('POST', w(ws, `/reunioes/${id}/retranscreve`)),
  resumeReuniao: (ws: string, id: string, modelo?: ModeloReuniao) =>
    pede<Reuniao>('POST', w(ws, `/reunioes/${id}/resume`), modelo ? { modelo } : {}),
  /** pergunta sobre uma reunião, ou sobre as recentes sem o id */
  perguntaReuniao: (ws: string, reuniaoId: string | null, pergunta: string, historico: PerguntaReuniao[]) =>
    pede<PerguntaReuniao>(
      'POST',
      w(ws, reuniaoId ? `/reunioes/${reuniaoId}/pergunta` : '/reunioes/pergunta'),
      {
        pergunta,
        historico,
      },
    ),
  /** um trecho do que foi dito, em WAV; null quando não deu texto (silêncio ou eco) */
  trechoReuniao: async (
    ws: string,
    id: string,
    t: { quem: LadoDaFala; inicio: number; fim: number; wav: Uint8Array<ArrayBuffer> },
  ) => {
    const q = `quem=${t.quem}&inicio=${Math.round(t.inicio)}&fim=${Math.round(t.fim)}`
    const r = await fetch(`/api${w(ws, `/reunioes/${id}/trechos`)}?${q}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'audio/wav' },
      body: new Blob([t.wav], { type: 'audio/wav' }),
    })
    const d = (await r.json().catch(() => ({}))) as { trecho?: TrechoReuniao | null; erro?: string }
    if (!r.ok) throw new ErroApi(r.status, d.erro ?? 'Não deu para transcrever. Tente de novo.')
    return d.trecho ?? null
  },
  lida: (ws: string, id: string) => pede('POST', w(ws, `/conversas/${id}/lida`)),
  mudaConversa: (
    ws: string,
    id: string,
    d: { nome?: string; descricao?: string; permissoes?: ExcecaoCanal[] },
  ) => pede<Conversa>('PATCH', w(ws, `/conversas/${id}`), d),
  apagaConversa: async (ws: string, id: string) => {
    const r = await pede('DELETE', w(ws, `/conversas/${id}`))
    // a conversa se foi: o rascunho dela (e das threads) some deste aparelho (#683)
    rascunhos.apagaDaConversa(ws, id)
    return r
  },
  editaMensagem: (ws: string, id: string, texto: string) =>
    pede<Mensagem>('PATCH', w(ws, `/mensagens/${id}`), { texto }),
  refaz: (ws: string, id: string, threadId: string | null = null) =>
    pede<Execucao>('POST', w(ws, `/conversas/${id}/refazer`), { threadId }),

  execucoes: (ws: string, estados?: string) =>
    pede<Execucao[]>('GET', w(ws, `/execucoes${estados ? `?estados=${estados}` : ''}`)),
  para: (ws: string, id: string) => pede<Execucao>('POST', w(ws, `/execucoes/${id}/parar`)),
  delegacoes: (ws: string, abertas = false) =>
    pede<Delegacao[]>('GET', w(ws, `/delegacoes${abertas ? '?abertas=1' : ''}`)),
  cancelaDelegacao: (ws: string, id: string) => pede<Delegacao>('POST', w(ws, `/delegacoes/${id}/cancelar`)),
  aprovacoes: (ws: string, estado?: string) =>
    pede<Aprovacao[]>('GET', w(ws, `/aprovacoes${estado ? `?estado=${estado}` : ''}`)),
  /** Responde a uma pergunta do agente (ferramenta perguntar). */
  responde: (ws: string, id: string, resposta: string, versao?: string) =>
    pede<Aprovacao>('POST', w(ws, `/aprovacoes/${id}`), {
      decisao: 'aprovada',
      resposta,
      ...(versao ? { versao } : {}),
    }),
  decide: (
    ws: string,
    id: string,
    decisao: 'aprovada' | 'recusada',
    sempre = false,
    como?: { metodo: 'toque' | 'segurar' | 'segurar_teclado'; segurouMs?: number },
    /** versão do pedido que a pessoa viu: se ele mudou, o servidor recusa com 409 (#533, #560) */
    versao?: string,
    /** aprovar este e o resto deste trabalho */
    trabalho = false,
  ) =>
    pede<Aprovacao>('POST', w(ws, `/aprovacoes/${id}`), {
      decisao,
      sempre,
      ...(trabalho ? { trabalho } : {}),
      ...(como ?? {}),
      ...(versao ? { versao } : {}),
    }),
  /** responde a um cofre_pedir: o valor vai direto para o cofre e o agente continua */
  guardaSegredo: (ws: string, id: string, valor: string, usuario?: string, versao?: string) =>
    pede<Aprovacao>('POST', w(ws, `/aprovacoes/${id}`), {
      decisao: 'aprovada',
      valor,
      ...(usuario ? { usuario } : {}),
      ...(versao ? { versao } : {}),
    }),

  tarefas: (ws: string) => pede<Tarefa[]>('GET', w(ws, '/tarefas')),
  criaTarefa: (
    ws: string,
    d: {
      titulo: string
      descricao?: string
      agenteId?: string | null
      prazo?: number | null
      prioridade?: Tarefa['prioridade']
    },
  ) => pede<Tarefa>('POST', w(ws, '/tarefas'), d),
  comentaTarefa: (ws: string, id: string, texto: string) =>
    pede<Tarefa>('POST', w(ws, `/tarefas/${id}/comentarios`), { texto }),
  arquivaFeitas: (ws: string) => pede('POST', w(ws, '/tarefas/arquivar-feitas')),
  mudaTarefa: (ws: string, id: string, d: Partial<Tarefa>) =>
    pede<Tarefa>('PATCH', w(ws, `/tarefas/${id}`), d),
  apagaTarefa: (ws: string, id: string) => pede('DELETE', w(ws, `/tarefas/${id}`)),
  comecaTarefa: (ws: string, id: string) => pede<Execucao>('POST', w(ws, `/tarefas/${id}/comecar`)),

  rotinas: (ws: string) => pede<RotinaD[]>('GET', w(ws, '/rotinas')),
  criaRotina: (
    ws: string,
    d: {
      agenteId: string
      nome: string
      quando?: string
      gatilho?: 'agenda' | 'webhook' | 'github'
      evento?: string
      repo?: string
      instrucao: string
      conversaId?: string | null
    },
  ) => pede<RotinaD & { url?: string | null }>('POST', w(ws, '/rotinas'), d),
  novaUrlRotina: (ws: string, id: string) =>
    pede<RotinaD & { url: string }>('POST', w(ws, `/rotinas/${id}/nova-url`)),
  mudaRotina: (ws: string, id: string, d: Partial<Rotina>) =>
    pede<RotinaD>('PATCH', w(ws, `/rotinas/${id}`), d),
  rodaRotina: (ws: string, id: string) => pede('POST', w(ws, `/rotinas/${id}/rodar`)),
  execucoesDaRotina: (ws: string, id: string) => pede<Execucao[]>('GET', w(ws, `/rotinas/${id}/execucoes`)),
  apagaRotina: (ws: string, id: string) => pede('DELETE', w(ws, `/rotinas/${id}`)),

  entregas: (ws: string) => pede<Entrega[]>('GET', w(ws, '/entregas')),
  urlEntrega: (ws: string, id: string) => `/api${w(ws, `/entregas/${id}/arquivo`)}`,

  /** Rotas da #254: só leem 127.0.0.1 quando a tela abre. */
  modelosLocais: (ws: string) =>
    pede<import('./telas/ModelosLocais').ResultadoModelosLocais>('GET', w(ws, '/contas-ia/locais')),
  testaModeloLocal: (ws: string, base: string, modelo: string) =>
    pede<{ capacidade: import('./telas/ModelosLocais').CapacidadeLocal }>(
      'POST',
      w(ws, '/contas-ia/locais/testar'),
      { base, modelo },
    ).then((r) => r.capacidade),
  contasIa: (ws: string) => pede<ContaIa[]>('GET', w(ws, '/contas-ia')),
  mudaContaIa: (
    ws: string,
    id: string,
    d: { apelido?: string; email?: string; plano?: string; estado?: 'ativa' | 'desativada' },
  ) => pede<ContaIa>('PATCH', w(ws, `/contas-ia/${id}`), d),
  removeContaIa: (ws: string, id: string) =>
    pede<{ ok: true; voltaAte: number }>('DELETE', w(ws, `/contas-ia/${id}`)),
  restauraContaIa: (ws: string, id: string) => pede<ContaIa>('POST', w(ws, `/contas-ia/${id}/restaurar`)),
  criaContaIa: (
    ws: string,
    d: {
      provedor: 'anthropic' | 'openai' | 'ollama'
      apelido: string
      credencial?: string
      enderecoBase?: string
      runtime?: 'ollama' | 'lmstudio' | 'outro'
      modelo?: string
    },
  ) => pede<ContaIa>('POST', w(ws, '/contas-ia'), d),
  reordenaContasIa: (ws: string, ids: string[]) =>
    pede<unknown>('PATCH', w(ws, '/contas-ia/reordenar'), { ids }),
  entraClaude: (ws: string, contaId?: string) =>
    pede<{ id: string; url: string; estado: string }>(
      'POST',
      w(ws, '/contas-ia/claude/entrar'),
      contaId ? { contaId } : {},
    ),
  codigoClaude: (ws: string, entrada: string, codigo: string, apelido?: string) =>
    pede<ContaIa>('POST', w(ws, `/contas-ia/claude/entradas/${entrada}/codigo`), {
      codigo,
      ...(apelido ? { apelido } : {}),
    }),
  cancelaEntradaClaude: (ws: string, entrada: string) =>
    pede<unknown>('DELETE', w(ws, `/contas-ia/claude/entradas/${entrada}`)),

  githubApp: (ws: string) => pede<EstadoGithubApp>('GET', w(ws, '/github-app')),
  githubManifest: (ws: string, organizacao?: string) =>
    pede<{ acao: string; manifest: unknown }>(
      'POST',
      w(ws, '/github-app/manifest'),
      organizacao ? { organizacao } : {},
    ),
  githubInstalar: (ws: string) => pede<{ acao: string }>('POST', w(ws, '/github-app/instalar')),
  githubTestar: (ws: string) => pede<{ repositorios: string[] }>('POST', w(ws, '/github-app/testar')),
  githubDesconecta: (ws: string) => pede<unknown>('DELETE', w(ws, '/github-app')),
  integracoes: (ws: string) => pede<Integracao[]>('GET', w(ws, '/integracoes')),
  criaIntegracao: (ws: string, d: { nome: string; descricao?: string; canais: string[] }) =>
    pede<{ integracao: Integracao; token: string; endereco: string }>('POST', w(ws, '/integracoes'), d),
  mudaIntegracao: (ws: string, id: string, d: { nome?: string; canais?: string[] }) =>
    pede<Integracao>('PATCH', w(ws, `/integracoes/${id}`), d),
  removeIntegracao: (ws: string, id: string) => pede<unknown>('DELETE', w(ws, `/integracoes/${id}`)),
  provedores: (ws: string) => pede<Provedores>('GET', w(ws, '/provedores')),
  salvaSegredo: (ws: string, nome: string, valor: string) =>
    pede('PUT', w(ws, `/segredos/${nome}`), { valor }),
  apagaSegredo: (ws: string, nome: string) => pede('DELETE', w(ws, `/segredos/${nome}`)),
  uso: (ws: string, dias = 7) =>
    pede<{ agenteId: string; execucoes: number; entrada: number; saida: number }[]>(
      'GET',
      w(ws, `/uso?dias=${dias}`),
    ),
  auditoria: (ws: string, f: { desde?: number; ate?: number; ator?: string } = {}) =>
    pede<Evento[]>(
      'GET',
      w(
        ws,
        `/auditoria?${Object.entries(f)
          .filter(([, v]) => v !== undefined && v !== '')
          .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
          .join('&')}`,
      ),
    ),
  usoDiario: (ws: string, dias = 30) => pede<UsoDia[]>('GET', w(ws, `/uso/diario?dias=${dias}`)),

  mudancas: (ws: string, alvo?: string) =>
    pede<Mudanca[]>('GET', w(ws, `/mudancas${alvo ? `?alvo=${encodeURIComponent(alvo)}` : ''}`)),
  desfazMudanca: (ws: string, id: string) => pede<Mudanca>('POST', w(ws, `/mudancas/${id}/desfazer`)),
  propostas: (ws: string) => pede<Proposta[]>('GET', w(ws, '/propostas')),
  aplicaProposta: (ws: string, id: string) => pede<Proposta>('POST', w(ws, `/propostas/${id}/aplicar`)),
  recusaProposta: (ws: string, id: string) => pede<Proposta>('POST', w(ws, `/propostas/${id}/recusar`)),
  organizaMemoria: (ws: string, agenteId: string) =>
    pede<{ antes: number; depois: number; juntadas: number; removidas: number }>(
      'POST',
      w(ws, `/agentes/${agenteId}/memoria/organizar`),
    ),
  detalheExecucao: (ws: string, id: string) =>
    pede<import('./ui/DetalheExecucao').DetalheDaExecucao>('GET', w(ws, `/execucoes/${id}/detalhe`)),
  memorias: (ws: string, agenteId: string) => pede<Memoria[]>('GET', w(ws, `/agentes/${agenteId}/memorias`)),
  criaMemoria: (ws: string, agenteId: string, texto: string) =>
    pede<Memoria>('POST', w(ws, `/agentes/${agenteId}/memorias`), { texto }),
  mudaMemoria: (ws: string, id: string, d: Partial<Pick<Memoria, 'texto' | 'estado'>>) =>
    pede<Memoria>('PATCH', w(ws, `/memorias/${id}`), d),
  apagaMemoria: (ws: string, id: string) => pede('DELETE', w(ws, `/memorias/${id}`)),

  habilidades: (ws: string) => pede<Habilidade[]>('GET', w(ws, '/habilidades')),
  criaHabilidade: (
    ws: string,
    d: Partial<DadosHabilidade> & Pick<DadosHabilidade, 'nome' | 'titulo' | 'instrucao'>,
  ) => pede<Habilidade>('POST', w(ws, '/habilidades'), d),
  mudaHabilidade: (ws: string, id: string, d: Partial<DadosHabilidade>) =>
    pede<Habilidade>('PATCH', w(ws, `/habilidades/${id}`), d),
  apagaHabilidade: (ws: string, id: string) => pede('DELETE', w(ws, `/habilidades/${id}`)),
  importaSkill: (ws: string, texto: string) =>
    pede<Habilidade>('POST', w(ws, '/habilidades/importar'), { texto }),
  previaSkillsGithub: (ws: string, url: string) =>
    pede<{
      fonte: string
      cortadas: number
      falhas: { caminho: string; motivo: string }[]
      skills: { caminho: string; nome: string; titulo: string; descricao: string; existe: boolean }[]
    }>('POST', w(ws, '/habilidades/github/previa'), { url }),
  importaSkillsGithub: (ws: string, url: string, caminhos: string[]) =>
    pede<{ criadas: Habilidade[]; puladas: { nome: string; motivo: string }[] }>(
      'POST',
      w(ws, '/habilidades/github/importar'),
      { url, caminhos },
    ),
  maquinas: (ws: string) => pede<Maquina[]>('GET', w(ws, '/maquinas')),
  nuvens: (ws: string) => pede<Nuvens>('GET', w(ws, '/nuvens')),
  /** quanto custa por mês cada tamanho, em dólares, pelo provedor (vazio: sem chave ou sem resposta) */
  precosNuvem: (ws: string, provedor: string) =>
    pede<Record<string, number>>('GET', w(ws, `/nuvens/${provedor}/precos`)),
  criaMaquina: (
    ws: string,
    d: {
      nome: string
      tipo: Maquina['tipo']
      provedor?: string
      regiao?: string
      tamanho?: string
    },
  ) => pede<{ maquina: Maquina; token?: string; comando?: string }>('POST', w(ws, '/maquinas'), d),
  novoTokenMaquina: (ws: string, id: string) =>
    pede<{ token: string; comando: string }>('POST', w(ws, `/maquinas/${id}/token`)),
  mudaMaquina: (ws: string, id: string, d: { nome: string }) =>
    pede<Maquina>('PATCH', w(ws, `/maquinas/${id}`), d),
  apagaMaquina: (ws: string, id: string) => pede('DELETE', w(ws, `/maquinas/${id}`)),
  saudeMaquina: (ws: string, id: string) => pede<RespostaSaude>('GET', w(ws, `/maquinas/${id}/saude`)),
  reiniciaMaquina: (ws: string, id: string) => pede('POST', w(ws, `/maquinas/${id}/reiniciar`)),
  registroMaquina: (ws: string, id: string) =>
    pede<{ eventos: Evento[]; ordens: OrdemRegistrada[] }>('GET', w(ws, `/maquinas/${id}/registro`)),
  estadoTela: (ws: string, maquina: string, agente: string) =>
    pede<EstadoTela>('GET', w(ws, `/maquinas/${maquina}/tela/${agente}`)),
  usoTela: (ws: string, maquina: string, agente: string) =>
    pede<UsoTela>('GET', w(ws, `/maquinas/${maquina}/tela/${agente}/uso`)),
  /** foto da tela (miniatura); o ao vivo vai por WebSocket */
  urlFotoTela: (ws: string, maquina: string, agente: string) =>
    `/api/w/${ws}/maquinas/${maquina}/tela/${agente}/foto?t=${Date.now()}`,
  urlMiniaturaTela: (ws: string, maquina: string, agente: string, largura = 480) =>
    `/api/w/${ws}/maquinas/${maquina}/tela/${agente}/miniatura?largura=${largura}&t=${Date.now()}`,
  urlTelaAoVivo: (ws: string, maquina: string, agente: string, assumir: boolean) =>
    `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/w/${ws}/maquinas/${maquina}/tela/${agente}?modo=${assumir ? 'assumir' : 'assistir'}`,
  cofre: (ws: string) => pede<ItemCofre[]>('GET', w(ws, '/cofre')),
  criaItemCofre: (
    ws: string,
    d: Pick<ItemCofre, 'tipo' | 'nome' | 'site' | 'usuario' | 'descricao' | 'agentes'> &
      Partial<Pick<ItemCofre, 'expiraEm'>> & { valor: string },
  ) => pede<ItemCofre>('POST', w(ws, '/cofre'), d),
  mudaItemCofre: (
    ws: string,
    id: string,
    d: Partial<
      Pick<ItemCofre, 'nome' | 'site' | 'usuario' | 'descricao' | 'agentes' | 'expiraEm'> & { valor: string }
    >,
  ) => pede<ItemCofre>('PATCH', w(ws, `/cofre/${id}`), d),
  historicoCofre: (ws: string, id: string) => pede<Evento[]>('GET', w(ws, `/cofre/${id}/historico`)),
  apagaItemCofre: (ws: string, id: string) => pede('DELETE', w(ws, `/cofre/${id}`)),
  caixa: (ws: string) => pede<Caixa>('GET', w(ws, '/caixa')),
  operacao: (ws: string) => pede<PainelOperacao>('GET', w(ws, '/operacao')),
  lacoDoProjeto: (ws: string, repo: string) =>
    pede<RespostaLaco>('GET', w(ws, `/operacao/laco?repo=${encodeURIComponent(repo)}`)),
  caixaVista: (ws: string) => pede<Caixa>('POST', w(ws, '/caixa/vista')),
  caixaArquiva: (ws: string, chaves: string[]) => pede<Caixa>('POST', w(ws, '/caixa/arquiva'), { chaves }),
  resumo: (ws: string, dispositivo: string) =>
    pede<ResumoDeVolta>('GET', w(ws, `/resumo?dispositivo=${encodeURIComponent(dispositivo)}`)),
  resumoVisita: (ws: string, dispositivo: string) => pede('POST', w(ws, '/resumo/visita'), { dispositivo }),
  resumoDispensa: (ws: string, dispositivo: string) =>
    pede('POST', w(ws, '/resumo/dispensa'), { dispositivo }),
  wiki: (ws: string) => pede<PaginaWiki[]>('GET', w(ws, '/wiki')),
  criaPagina: (
    ws: string,
    d: { titulo: string; corpo: string } & Partial<Pick<PaginaWiki, 'tipo' | 'resumo' | 'tags' | 'setorId'>>,
  ) => pede<PaginaWiki>('POST', w(ws, '/wiki'), d),
  mudaPagina: (
    ws: string,
    id: string,
    d: Partial<
      Pick<PaginaWiki, 'titulo' | 'corpo' | 'slug' | 'fixada' | 'tipo' | 'resumo' | 'tags' | 'setorId'> & {
        estado: 'ativa' | 'arquivada'
      }
    >,
  ) => pede<PaginaWiki>('PATCH', w(ws, `/wiki/${id}`), d),
  buscaCerebro: (ws: string, q: string, tipo?: string) =>
    pede<{ id: string; trecho: string }[]>(
      'GET',
      w(ws, `/cerebro/busca?q=${encodeURIComponent(q)}${tipo ? `&tipo=${encodeURIComponent(tipo)}` : ''}`),
    ),
  revisaNota: (ws: string, id: string, acao: 'aceitar' | 'descartar') =>
    pede<PaginaWiki | { ok: true }>('POST', w(ws, `/wiki/${id}/revisao`), { acao }),
  confirmaNota: (ws: string, id: string) => pede<PaginaWiki>('POST', w(ws, `/wiki/${id}/confirmar`)),
  exportaCerebro: (ws: string) =>
    pede<{ regras: RegrasCerebro; arquivos: { caminho: string; conteudo: string }[] }>(
      'GET',
      w(ws, '/cerebro/exportar'),
    ),
  importaCerebro: (ws: string, arquivos: { caminho: string; conteudo: string }[]) =>
    pede<{ criadas: number; atualizadas: number; recusadas: { caminho: string; motivo: string }[] }>(
      'POST',
      w(ws, '/cerebro/importar'),
      { arquivos },
    ),
  apagaPagina: (ws: string, id: string) => pede('DELETE', w(ws, `/wiki/${id}`)),

  fixaEntrega: (ws: string, id: string, fixada: boolean) =>
    pede<Entrega>('POST', w(ws, `/entregas/${id}/fixar`), { fixada }),
  conexoes: (ws: string) => pede<Conexao[]>('GET', w(ws, '/conexoes')),
  /** o catálogo que este servidor roda (sem os de comando local quando ele não permite) */
  catalogoApps: (ws: string) => pede<{ stdio: boolean; apps: AppCatalogo[] }>('GET', w(ws, '/catalogo-apps')),
  criaConexao: (ws: string, d: NovaConexao) => pede<Ligacao>('POST', w(ws, '/conexoes'), d),
  mudaConexao: (
    ws: string,
    id: string,
    d: Partial<Pick<NovaConexao, 'nome' | 'url' | 'args' | 'token' | 'clienteId' | 'clienteSegredo'>> & {
      ligada?: boolean
    },
  ) => pede<Conexao>('PATCH', w(ws, `/conexoes/${id}`), d),
  testaConexao: (ws: string, id: string) => pede<Ligacao>('POST', w(ws, `/conexoes/${id}/testar`)),
  /** por conexão: o último uso e quantas chamadas e falhas nos últimos 7 dias */
  usosDasConexoes: (ws: string) => pede<Record<string, ResumoDeUsos>>('GET', w(ws, '/conexoes/usos')),
  /** as últimas chamadas que os agentes fizeram por esta conexão */
  usosDaConexao: (ws: string, id: string) => pede<UsoDeConexao[]>('GET', w(ws, `/conexoes/${id}/usos`)),
  /** marca se uma ferramenta conta como leitura (vale para quem tem acesso Ler) */
  marcaLeitura: (ws: string, id: string, nome: string, soLeitura: boolean, impressao: string) =>
    pede<Conexao>('PUT', w(ws, `/conexoes/${id}/ferramentas/${encodeURIComponent(nome)}/leitura`), {
      soLeitura,
      impressao,
    }),
  /** entra de novo na conexão (OAuth do zero, token novo, outro app OAuth ou cabeçalhos novos) */
  reconectaConexao: (
    ws: string,
    id: string,
    d: Pick<NovaConexao, 'token' | 'email' | 'clienteId' | 'clienteSegredo' | 'cabecalhos'>,
  ) => pede<Ligacao>('POST', w(ws, `/conexoes/${id}/reconectar`), d),
  apagaConexao: (ws: string, id: string) => pede('DELETE', w(ws, `/conexoes/${id}`)),

  // equipe
  criaSetor: (
    ws: string,
    d: Pick<Setor, 'nome'> & Partial<Pick<Setor, 'cor' | 'responsavelId'>> & { agentes?: string[] },
  ) => pede<Setor>('POST', w(ws, '/setores'), d),
  mudaSetor: (
    ws: string,
    id: string,
    d: Partial<Pick<Setor, 'nome' | 'cor' | 'responsavelId' | 'substitutoId' | 'supervisorId' | 'autonomia'>>,
  ) => pede<Setor>('PATCH', w(ws, `/setores/${id}`), d),
  ordenaSetores: (ws: string, ids: string[]) => pede<Setor[]>('POST', w(ws, '/setores/ordem'), { ids }),
  apagaSetor: (ws: string, id: string) => pede('DELETE', w(ws, `/setores/${id}`)),
  lote: (ws: string, itens: MudancaLote[]) =>
    pede<{ feitos: Agente[]; recusados: { id: string; nome: string; motivo: string }[] }>(
      'POST',
      w(ws, '/agentes/lote'),
      { itens },
    ),
  criaCargoTime: (
    ws: string,
    d: Pick<CargoTime, 'nome'> & Partial<Pick<CargoTime, 'cor' | 'descricao' | 'permissoes'>>,
  ) => pede<CargoTime>('POST', w(ws, '/cargos'), d),
  mudaCargoTime: (
    ws: string,
    id: string,
    d: Partial<Pick<CargoTime, 'nome' | 'cor' | 'descricao' | 'permissoes'>>,
  ) => pede<CargoTime>('PATCH', w(ws, `/cargos/${id}`), d),
  apagaCargoTime: (ws: string, id: string) => pede('DELETE', w(ws, `/cargos/${id}`)),
  mapa: (ws: string) => pede<MapaEquipe>('GET', w(ws, '/equipe/mapa')),
  moveNoMapa: (ws: string, d: { agenteId: string; de: string | null; para: string | null }) =>
    pede('POST', w(ws, '/equipe/mapa/mover'), d),
  usoEquipe: (ws: string, dias = 0) =>
    pede<UsoEquipe>('GET', w(ws, `/equipe/uso${dias ? `?dias=${dias}` : ''}`)),
}

/** Quem usou a tela do agente nos últimos instantes (a conversa só vem para quem participa dela). */
export type UsoDeTela = {
  conversaId: string | null
  conversaTitulo?: string
  agenteId: string
  em: number
  acoes: number
}
export type UsoTela = {
  agora: number
  janelaMs: number
  atual: UsoDeTela | null
  ultimo: UsoDeTela | null
  recentes: UsoDeTela[]
}
