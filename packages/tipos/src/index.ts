/**
 * Tipos compartilhados entre banco, servidor, motor e front. Só tipos e constantes puras:
 * nada aqui importa Bun, Node ou o DOM.
 */

import { POLITICA_WORKSPACE_PADRAO, type PoliticaAutonomia, type PoliticaWorkspace } from './autonomia'
import type { Cartao } from './cartao'
import { REGRAS_CEREBRO_PADRAO, type RegrasCerebro } from './cerebro'
import {
  type CargoTime,
  type ExcecaoCanal,
  LIMITES_PADRAO,
  type LimitesPessoa,
  PERMISSOES_TODOS_PADRAO,
  type Permissao,
  type QuemFala,
  type Setor,
} from './equipe'
import { type Mudanca, type Proposta, sugereNomes } from './gestao'
import type { Id } from './id'
import type { EventoAgenda, Reuniao, TrechoReuniao } from './reuniao'
import type { Escopo } from './visibilidade'
import type { MotorVoz } from './voz'

export interface Pessoa {
  id: Id
  email: string
  nome: string
  /** foto pequena (data URL); null: as iniciais */
  foto?: string | null
  /** língua das respostas dos agentes para esta pessoa */
  idioma?: Idioma
  /** entra com senha e um código do app autenticador */
  doisFatores?: boolean
  criadoEm: number
}

export type Idioma = 'pt-BR' | 'en' | 'es'
export const IDIOMAS: Record<Idioma, string> = { 'pt-BR': 'Português', en: 'English', es: 'Español' }

/** Um convite para o workspace: chega por e-mail (se houver) e vale como link. */
export interface Convite {
  id: Id
  workspaceId: Id
  email: string
  cargo: Cargo
  token: string
  criadoPor: Id | null
  criadoEm: number
  aceitoEm: number | null
}

/** Uma sessão aberta (navegador) ou um token pessoal (CLI, scripts). */
export interface Sessao {
  id: string
  tipo: 'navegador' | 'token'
  nome: string
  criadoEm: number
  usadoEm: number | null
  expiraEm: number | null
  atual: boolean
}

/** Preferências de uma pessoa num workspace: avisos e a arrumação das conversas. */
export interface Preferencias {
  notificacoes: {
    /** aviso do navegador (com a aba aberta) */
    navegador: boolean
    /** e-mail (se o servidor tiver como enviar) */
    email: boolean
    /** o que avisa */
    tipos: { aprovacoes: boolean; mencoes: boolean; falhas: boolean; entregas: boolean }
    /** horário de silêncio, no fuso do workspace ("22:00" a "08:00"); null: sem silêncio */
    silencio: { de: string; ate: string } | null
  }
  conversas: { fixadas: Id[]; silenciadas: Id[]; arquivadas: Id[] }
}

export const PREFERENCIAS_PADRAO: Preferencias = {
  notificacoes: {
    navegador: false,
    email: false,
    tipos: { aprovacoes: true, mencoes: true, falhas: true, entregas: false },
    silencio: null,
  },
  conversas: { fixadas: [], silenciadas: [], arquivadas: [] },
}

export type Cargo = 'dono' | 'admin' | 'membro'

export interface Workspace {
  id: Id
  nome: string
  criadoEm: number
  ajustes: AjustesWorkspace
}

export interface AjustesWorkspace {
  /** quando os agentes pedem o ok de uma pessoa: modo, regras por categoria e teto */
  autonomia: PoliticaWorkspace
  /** "simples" evita termos técnicos nas respostas */
  linguagem: 'simples' | 'tecnica'
  /** "Como fiz" já aberto nas mensagens */
  comoFizAberto: boolean
  fuso: string
  /** o agente principal: responde no Início e resume o que os outros fizeram */
  principalId: Id | null
  /**
   * a máquina de quem não escolheu uma (ADR 0059): sem valor, numa VPS o servidor liga "Este
   * servidor" sozinho; null: os agentes sem máquina ficam só com a pasta
   */
  maquinaPadraoId?: Id | null
  /** o cérebro que um agente novo já traz; null: o melhor disponível */
  cerebroPadrao: { provedor: Provedor; modelo: string } | null
  /** teto de gasto do mês em US$; ao passar, os agentes param e avisam; null: sem teto */
  tetoMensal: number | null
  /** preço por milhão de tokens dos modelos que o broto.chat não conhece (US$) */
  precos: Record<string, { entrada: number; saida: number }>
  /** o que todo membro pode (o cargo base "Todos") */
  permissoesTodos: Permissao[]
  /** quanto cada pessoa pode gastar por mês */
  limites: LimitesPessoa
  /** o cérebro: tipos de nota, o que os agentes escrevem e o que nunca entra */
  cerebro: RegrasCerebro
  /** o que cada membro vê por padrão (dono, admin e "Ver todo o time" veem tudo) */
  visibilidade: Escopo
  /** entrar com o login da empresa (OIDC) */
  sso: AjustesSso
  /** a cor do workspace (#rrggbb): vira o acento da interface (ADR 0066); sem valor, o azul de sempre */
  cor?: string | null
  /** o símbolo liso (`icone:<forma>:<cor>`, nunca o Broto); sem valor, o tirado do id */
  simbolo?: string | null
  /** a logo do time (data URL pequena); quando há, aparece no lugar do símbolo */
  logo?: string | null
  /** quem transforma a fala em texto; sem valor, o automático (segredos VOZ_* ou a conta OpenAI) */
  voz?: MotorVoz | null
}

/** SSO por OIDC (Google Workspace, Microsoft Entra, Okta…). O segredo fica cifrado, fora daqui. */
export interface AjustesSso {
  ativo: boolean
  /** endereço do emissor (issuer), de onde vem /.well-known/openid-configuration */
  emissor: string
  clienteId: string
  /** domínios de e-mail que entram por aqui (empresa.com.br) */
  dominios: string[]
  /** para esses domínios, a senha deixa de valer: só o SSO */
  exigir: boolean
  /** quem entra pela primeira vez vira membro sozinho */
  provisionar: boolean
  cargoPadrao: 'admin' | 'membro'
  /** grupo do provedor → cargo do time e/ou setor */
  grupos: { grupo: string; cargoTimeId: Id | null; setorId: Id | null }[]
  /** como o provedor fala: OIDC (padrão) ou SAML 2.0 (Okta, Entra, ADFS antigos) */
  protocolo: 'oidc' | 'saml'
  saml: AjustesSaml
  /** o provedor cria, desativa e agrupa pessoas por SCIM 2.0 (o token fica guardado à parte) */
  scim: boolean
}

export interface AjustesSaml {
  /** endereço de entrada do provedor (SSO URL, HTTP-Redirect) */
  entrada: string
  /** quem emite (Issuer / Entity ID do provedor) */
  emissor: string
  /** certificado público que assina as respostas, em PEM */
  certificado: string
}

export const SSO_PADRAO: AjustesSso = {
  ativo: false,
  emissor: '',
  clienteId: '',
  dominios: [],
  exigir: false,
  provisionar: true,
  cargoPadrao: 'membro',
  grupos: [],
  protocolo: 'oidc',
  saml: { entrada: '', emissor: '', certificado: '' },
  scim: false,
}

export const AJUSTES_PADRAO: AjustesWorkspace = {
  autonomia: POLITICA_WORKSPACE_PADRAO,
  visibilidade: 'tudo',
  sso: SSO_PADRAO,
  linguagem: 'simples',
  comoFizAberto: false,
  fuso: 'America/Sao_Paulo',
  principalId: null,
  cerebroPadrao: null,
  tetoMensal: null,
  precos: {},
  permissoesTodos: PERMISSOES_TODOS_PADRAO,
  limites: LIMITES_PADRAO,
  cerebro: REGRAS_CEREBRO_PADRAO,
}

/** Estado de um agente: é o estado que o Broto anima. */
export type EstadoAgente =
  | 'parado'
  | 'pensando'
  | 'trabalhando'
  | 'esperando'
  | 'respondeu'
  | 'falhou'
  | 'dormindo'

/** estado do agente → estado do <broto-pet> */
/** Expressões de repouso que um agente pode ter (nomes do motor do Broto). */
export const EXPRESSOES_BROTO = [
  'neutre',
  'attentif',
  'surpris',
  'excite',
  'heureux',
  'hilare',
  'colere',
  'triste',
  'effraye',
  'mefiant',
  'confus',
  'curieux',
  'fier',
  'timide',
  'blase',
  'somnolent',
] as const

export const NOME_EXPRESSAO: Record<(typeof EXPRESSOES_BROTO)[number], string> = {
  neutre: 'Neutro',
  attentif: 'Atento',
  surpris: 'Surpreso',
  excite: 'Animado',
  heureux: 'Feliz',
  hilare: 'Às gargalhadas',
  colere: 'Bravo',
  triste: 'Triste',
  effraye: 'Assustado',
  mefiant: 'Desconfiado',
  confus: 'Confuso',
  curieux: 'Curioso',
  fier: 'Orgulhoso',
  timide: 'Tímido',
  blase: 'Entediado',
  somnolent: 'Sonolento',
}

export const ESTADO_BROTO: Record<EstadoAgente, string> = {
  parado: 'idle',
  pensando: 'pensando',
  trabalhando: 'trabalhando',
  esperando: 'esperando',
  respondeu: 'respondeu',
  falhou: 'falhou',
  dormindo: 'dormindo',
}

export type Provedor = 'demo' | 'anthropic' | 'openai' | 'ollama' | 'claude-code'

export const PROVEDORES: { id: Provedor; nome: string; local: boolean; modelos: string[] }[] = [
  { id: 'ollama', nome: 'Ollama (local)', local: true, modelos: ['llama3.2', 'qwen2.5', 'mistral'] },
  { id: 'claude-code', nome: 'Claude Code (local)', local: true, modelos: ['padrão'] },
  {
    id: 'anthropic',
    nome: 'Anthropic',
    local: false,
    modelos: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'],
  },
  { id: 'openai', nome: 'OpenAI ou compatível', local: false, modelos: ['gpt-5', 'gpt-5-mini'] },
  { id: 'demo', nome: 'Demonstração (sem IA)', local: true, modelos: ['demo'] },
]

export type Esforco = 'baixo' | 'medio' | 'alto'

/** Nível de acesso a uma ferramenta, igual para todas: sem acesso, ler, ler e escrever. */
export type Acesso = 'nenhum' | 'ler' | 'escrever'

export interface Agente {
  id: Id
  workspaceId: Id
  nome: string
  funcao: string
  cor: string
  /** expressão de repouso do Broto: a personalidade do agente */
  expressao: string
  instrucoes: string
  provedor: Provedor
  modelo: string
  esforco: Esforco
  /** cérebro de reserva: entra quando o principal falha (sem chave, fora do ar) */
  reserva: { provedor: Provedor; modelo: string } | null
  /** acesso por grupo de ferramentas (arquivos, comandos, web, tarefas…) */
  acessos: Record<string, Acesso>
  /** ferramentas que nunca pedem aprovação para este agente */
  sempreAprovado: string[]
  /** modo e regras só deste agente; o que não define, herda do setor e do workspace */
  autonomia: PoliticaAutonomia
  estado: EstadoAgente
  estadoDesde: number
  /** o que está fazendo agora, em uma linha */
  atividade: string
  /** a pessoa que cuida dele: recebe os pedidos de ok e os avisos de gasto */
  responsavelId: Id | null
  /** o setor (área) do agente; null: sem setor */
  setorId: Id | null
  /** o agente a quem este presta contas (só organização, não dá permissão) */
  respondeA: Id | null
  /** quem pode conversar com ele */
  quemFala: QuemFala
  /** chapéu do Broto deste agente (#910): id do mascote; 'nenhum' tira a peça */
  chapeu: string
  /** quem criou */
  criadoPor: Id | null
  /** a máquina onde ele trabalha (tela, navegador, comandos); null: só a pasta no servidor */
  maquinaId: Id | null
  /** pausado: não responde nem roda rotinas até voltar */
  pausado: boolean
  /** somente local: nunca cai para a nuvem, nem como reserva nem em falha do provedor local */
  somenteLocal: boolean
  /** reservas em ordem (até 3): entram quando o principal pausa ou falha; conta opcional */
  modeloReserva: { provedor: Provedor; modelo: string; contaId?: string | null }[]
  /**
   * conta de IA fixa (ADR 0029): só ela atende; no limite, espera em vez de cair para outra.
   * null: automática (a primeira da ordem com folga)
   */
  contaIaId: Id | null
  /** o que fazer ao trocar: perguntar (padrão), automatico ou nunca */
  politicaTroca: 'perguntar' | 'automatico' | 'nunca'
  /** teto de gasto do mês deste agente em US$; null: sem teto */
  limiteMensal: number | null
  /** teto de execuções do mês deste agente; null: sem teto */
  limiteExecucoes: number | null
  /** sites que o navegador do agente pode abrir (domínios); null: qualquer um */
  sitesLiberados: string[] | null
  arquivado: boolean
  criadoEm: number
}

export type TipoConversa = 'canal' | 'direta'

/** Como um agente responde num canal: só quando chamado com @, a toda mensagem, ou nunca. */
export type ModoResposta = 'chamado' | 'sempre' | 'nunca'

export interface Conversa {
  id: Id
  workspaceId: Id
  tipo: TipoConversa
  nome: string
  descricao: string
  /** numa conversa direta com agente, o agente */
  agenteId: Id | null
  /** exceções de permissão neste canal (por cargo, pessoa ou todos) */
  permissoes?: ExcecaoCanal[]
  /** canal arquivado: sai da lista e não recebe mensagens, mas volta ao desarquivar */
  arquivada?: boolean
  /** a "Conversa rápida" do notch com a Seiva (uma por pessoa e workspace) */
  rapida?: boolean
  /** modo de resposta por agente (agenteId); sem entrada vale 'chamado' */
  respostas?: Record<Id, ModoResposta>
  criadoEm: number
  naoLidas?: number
  ultimaEm?: number
  /** a última mensagem do topo, para a lista lateral */
  previa?: { texto: string; autorTipo: Mensagem['autorTipo']; autorId: Id | null } | null
}

export interface Participante {
  tipo: 'pessoa' | 'agente'
  id: Id
}

export type Parte =
  | { tipo: 'passos'; itens: Passo[] }
  | { tipo: 'entrega'; entregaId: Id; titulo: string; formato: string; resumo: string }
  | { tipo: 'aprovacao'; aprovacaoId: Id }
  | {
      tipo: 'mudanca'
      titulo: string
      antes: string
      depois: string
      motivo: string
      desfeita?: boolean
      /** a linha do histórico de mudanças, para desfazer pela conversa */
      mudancaId?: Id
      /** o que foi feito (sem: mudou, ou criou quando o título começa por agente/rotina) */
      acao?: 'criar' | 'alterar' | 'apagar'
    }
  | { tipo: 'proposta'; propostaId: Id }
  | { tipo: 'cartao'; cartaoId: Id; cartao: Cartao }
  | {
      tipo: 'erro'
      texto: string
      /** erro de conta de IA: sem_conta, conta_desconectada, login_expirado, credito_esgotado, limite_esgotado, falha_do_provedor */
      codigo?: string
      /** quando o limite volta (ms desde 1970), se o provedor disse */
      voltaEm?: number
    }
  | { tipo: 'memoria'; memoriaId: Id; texto: string }
  | { tipo: 'pagina'; paginaId: Id; titulo: string; nova: boolean }
  | { tipo: 'delegacao'; delegacaoId: Id }
  /** o agente falou fora desta conversa: num canal ou com uma pessoa */
  | { tipo: 'fala'; conversaId: Id; mensagemId: Id; onde: string }
  /**
   * enquete do agente (ADR 0078): cada pessoa da conversa vota; fecha no prazo ou quando todos
   * votaram, e o resultado volta ao agente
   */
  | {
      tipo: 'enquete'
      pergunta: string
      opcoes: string[]
      multipla: boolean
      /** os votos de cada pessoa: os números das opções */
      votos: Record<Id, number[]>
      fechaEm: number
      fechada: boolean
    }
  /** opções no fim de uma resposta: um toque responde, e a escolha vira mensagem da pessoa (ADR 0064) */
  | {
      tipo: 'escolhas'
      pergunta: string
      opcoes: string[]
      resposta?: { pessoaId: Id; opcao: number; em: number }
    }
  /** arquivo que a pessoa mandou junto da mensagem (ADR 0068) */
  | {
      tipo: 'anexo'
      id: Id
      nome: string
      mime: string
      tamanho: number
      /** mensagem de voz (ADR 0077): quanto dura e se o texto da mensagem é a transcrição */
      voz?: { duracaoMs: number; transcrita: boolean }
    }

export interface Passo {
  texto: string
  estado: 'feito' | 'rodando' | 'falhou' | 'esperando'
  em: number
  /**
   * passo da busca de ferramentas (ADR 0041): a consulta e o que ficou liberado, só nome e app
   * (nunca a descrição, que vem do servidor do app). Vazia quando nada foi achado.
   */
  busca?: { consulta: string; liberadas: { nome: string; app: string }[] }
  /**
   * passo que diz quantas ferramentas a execução começou com (carregadas) e quantas ficaram
   * para a busca (sob demanda). Só aparece quando alguma ficou sob demanda.
   */
  kit?: { carregadas: number; sobDemanda: number }
}

/**
 * Quantas ferramentas a execução carregou no início e quantas ficaram sob demanda. null quando
 * nada ficou sob demanda (ou a execução é anterior a isso).
 */
export function kitDaExecucao(
  e: Pick<Execucao, 'passos'>,
): { carregadas: number; sobDemanda: number } | null {
  return e.passos.find((p) => p.kit)?.kit ?? null
}

export interface Mensagem {
  id: Id
  conversaId: Id
  threadId: Id | null
  /** `integracao`: um app de fora (robô de suporte, formulário, monitor) que fala com o próprio token */
  autorTipo: 'pessoa' | 'agente' | 'sistema' | 'integracao'
  autorId: Id | null
  texto: string
  partes: Parte[]
  execucaoId: Id | null
  criadoEm: number
  respostas?: number
  /** reações de pessoas e agentes, na ordem em que cada emoji apareceu */
  reacoes?: Reacao[]
}

/** Os emojis de reação: poucos, os mesmos para pessoas e agentes. */
export const EMOJIS_DE_REACAO = ['👍', '❤️', '😂', '🎉', '👀', '✅', '🙏', '🚀'] as const
export type EmojiDeReacao = (typeof EMOJIS_DE_REACAO)[number]

export interface Reacao {
  emoji: EmojiDeReacao
  quem: { tipo: 'pessoa' | 'agente'; id: Id }[]
}

/** Mensagem que a pessoa escreveu para sair depois, no horário que escolheu. */
export interface MensagemAgendada {
  id: Id
  workspaceId: Id
  conversaId: Id
  threadId: Id | null
  pessoaId: Id
  texto: string
  quando: number
  /** agendada, enviada, cancelada, ou falhou (com o motivo) */
  estado: 'agendada' | 'enviada' | 'cancelada' | 'falhou'
  motivo: string | null
  mensagemId: Id | null
  criadoEm: number
  enviadaEm: number | null
}

export type EstadoExecucao = 'na_fila' | 'rodando' | 'esperando' | 'pronta' | 'falhou' | 'parada'

export interface Execucao {
  id: Id
  workspaceId: Id
  agenteId: Id
  conversaId: Id | null
  threadId: Id | null
  tarefaId: Id | null
  rotinaId: Id | null
  /** a pessoa por quem o trabalho conta (quem pediu; rotinas: quem cuida do agente) */
  pessoaId: Id | null
  pedido: string
  titulo: string
  estado: EstadoExecucao
  passos: Passo[]
  tokensEntrada: number
  tokensSaida: number
  erro: string | null
  /** a delegação que esta execução atende (outro agente pediu) */
  delegacaoId: Id | null
  /** novas tentativas depois de erro temporário (limite de uso, rede, provedor fora do ar) */
  tentativas: number
  /** não roda antes disto (espera entre tentativas) */
  tentarEm: number | null
  /**
   * conversa de outra pessoa: só id, estado e agente vão para quem não participa (#662); pedido,
   * título, passos, erro e conversa saem vazios
   */
  reservada?: boolean
  /** o cérebro que atendeu (guardado ao criar; execuções antigas ficam sem) */
  provedor: Provedor | null
  modelo: string | null
  /** a conta de IA usada, quando o motor a registra */
  contaId: Id | null
  /** trabalho em segundo plano (ADR 0084): não segura as mensagens novas do agente */
  segundoPlano?: boolean
  criadoEm: number
  atualizadoEm: number
}

/**
 * Um evento na caixa de entrada de um agente: mensagem, webhook, rotina, tarefa. Tudo que acorda
 * um agente passa por aqui: com chave, não se repete; vários seguidos viram uma execução só.
 */
export type TipoEvento = 'mensagem' | 'webhook' | 'rotina' | 'tarefa' | 'continuar' | 'refazer'
export type EstadoEventoEntrada = 'pendente' | 'processando' | 'feito' | 'falhou' | 'descartado'

export interface EventoEntrada {
  id: Id
  workspaceId: Id
  agenteId: Id
  tipo: TipoEvento
  /** chave de quem mandou (id da mensagem, do webhook, da rotina e horário): não entra duas vezes */
  chave: string | null
  conversaId: Id | null
  threadId: Id | null
  pessoaId: Id | null
  tarefaId: Id | null
  rotinaId: Id | null
  texto: string
  titulo: string
  estado: EstadoEventoEntrada
  execucaoId: Id | null
  /** não vira execução antes disto (junta mensagens seguidas) */
  prontoEm: number
  criadoEm: number
}

/**
 * Um pedido de um agente a outro, com ciclo de vida próprio (como uma tarefa do protocolo A2A):
 * enviada → trabalhando → precisa_info (o outro espera uma pessoa) → concluida | falhou |
 * expirou | cancelada. Quem pediu pode esperar a resposta e continua de onde parou.
 */
export type EstadoDelegacao =
  | 'enviada'
  | 'trabalhando'
  | 'precisa_info'
  | 'concluida'
  | 'falhou'
  | 'expirou'
  | 'cancelada'

export const DELEGACAO_ABERTA: EstadoDelegacao[] = ['enviada', 'trabalhando', 'precisa_info']

export interface Delegacao {
  id: Id
  workspaceId: Id
  deAgenteId: Id
  paraAgenteId: Id
  /** a execução de quem pediu e a chamada de ferramenta que espera a resposta */
  origemExecucaoId: Id
  chamadaId: string
  /** a execução de quem atende */
  execucaoId: Id | null
  conversaId: Id | null
  pedido: string
  /** o que quem pediu achou que o outro precisa saber */
  contexto: string
  /** quem pediu fica parado esperando a resposta */
  espera: boolean
  estado: EstadoDelegacao
  resultado: string
  erro: string | null
  /** 0 = pedido direto de uma pessoa a quem chamou; cresce a cada repasse */
  profundidade: number
  /** os agentes no caminho até aqui, para barrar ciclos */
  cadeia: Id[]
  prazoEm: number
  criadoEm: number
  atualizadoEm: number
}

export type Risco = 'baixo' | 'medio' | 'alto'

export interface Aprovacao {
  id: Id
  /**
   * versão do pedido, calculada pelo servidor sobre o que vai rodar e o que a pessoa vê; a
   * decisão leva id e versão, e versão velha é ignorada (#533)
   */
  versao?: string
  workspaceId: Id
  execucaoId: Id
  agenteId: Id
  conversaId: Id | null
  ferramenta: string
  argumentos: Record<string, unknown>
  titulo: string
  resumo: string
  risco: Risco
  /** por que pediu: a regra ou o modo que decidiu */
  motivo: string
  /** "aprovar e liberar sempre" resolve (nenhuma regra de perguntar no caminho) */
  liberavel: boolean
  /**
   * conversa de outra pessoa e quem lê não decide o pedido: ferramenta, argumentos, título, resumo,
   * motivo e conversa saem vazios (#662)
   */
  reservada?: boolean
  /** decidido só pelo servidor: ação que não volta (apagar, dinheiro, enviar); pede "segurar para aprovar" */
  irreversivel?: boolean
  estado: 'pendente' | 'aprovada' | 'recusada' | 'expirada'
  /** quem decidiu; null quando ninguém decidiu (expirada) */
  decididaPor: Id | null
  /** quando saiu de pendente; em 'expirada', a hora em que expirou */
  decididaEm: number | null
  /** onde a pessoa decidiu; ausente em pedidos antigos e nos expirados */
  decididaOnde?: LugarDecisao | null
  /** como a pessoa decidiu (rastro) */
  decididaMetodo?: MetodoDecisao | null
  /** quanto tempo segurou o botão, em ms (só em ação irreversível aprovada) */
  segurouMs?: number | null
  /** hora em que expirou (só em 'expirada') */
  expiradaEm?: number | null
  /** `perguntar`: o que a pessoa respondeu; `pedir_ajuda_na_tela`: o recado dela ao devolver */
  resposta?: string | null
  criadoEm: number
}

/** Onde a pessoa decidiu; 'notch' é o painel do Mac (#655). */
export type LugarDecisao = 'conversa' | 'caixa' | 'celular' | 'notch' | 'telegram'

export type MetodoDecisao = 'toque' | 'segurar' | 'segurar_teclado' | 'dois_passos'

/** Tempo mínimo segurando o botão para aprovar uma ação irreversível. */
export const SEGURAR_MIN_MS = 1000

export type EstadoTarefa = 'a_fazer' | 'fazendo' | 'revisao' | 'feita'

export interface Tarefa {
  id: Id
  workspaceId: Id
  numero: number
  titulo: string
  descricao: string
  estado: EstadoTarefa
  agenteId: Id | null
  criadaPor: Id | null
  conversaId: Id | null
  /** prazo (meia-noite do dia, no fuso do workspace); null: sem prazo */
  prazo: number | null
  prioridade: Prioridade
  /** concluída e tirada do quadro */
  arquivada: boolean
  comentarios: ComentarioTarefa[]
  /** o plano do agente: itens que só ficam feitos depois de verificados */
  plano: ItemPlano[]
  /** o diário de progresso: o que foi feito e o que vem depois, para a próxima sessão retomar */
  progresso: RegistroProgresso[]
  /** provas do trabalho rodando: prints, vídeo, diagrama de estados, a saída da verificação */
  provas: ProvaTarefa[]
  /** o agente continua sozinho enquanto houver item aberto (até o limite de voltas) */
  continuar: boolean
  /** quantas vezes o agente já voltou sozinho a esta tarefa */
  voltas: number
  criadoEm: number
  atualizadoEm: number
}

export interface ItemPlano {
  id: Id
  texto: string
  feito: boolean
  /** como o agente conferiu que ficou pronto */
  verificacao: string
}

export interface RegistroProgresso {
  em: number
  texto: string
}

/**
 * Uma prova de que o trabalho funciona, para a revisão olhar antes do diff. Imagem e vídeo são
 * entregas (o arquivo fica na biblioteca); estados e saída guardam o texto aqui.
 */
export interface ProvaTarefa {
  id: Id
  tipo: 'imagem' | 'video' | 'estados' | 'saida'
  titulo: string
  /** a função do mapa de funções que a prova mostra */
  funcao?: string
  entregaId?: Id
  /** estados: uma transição por linha, "origem -> destino: ação"; saída: o texto */
  texto?: string
  em: number
}

/** Uma transição do diagrama de estados de uma prova. */
export interface TransicaoEstado {
  de: string
  para: string
  acao: string
}

/** Lê "origem -> destino: ação", uma por linha. Linha fora do formato volta como erro. */
export function leEstados(texto: string): { transicoes: TransicaoEstado[]; erros: string[] } {
  const transicoes: TransicaoEstado[] = []
  const erros: string[] = []
  texto.split('\n').forEach((bruta, i) => {
    const l = bruta.trim()
    if (!l) return
    // sem regex com repetição aninhada: a linha vem do agente e pode ser longa
    const seta = l.indexOf('->')
    const de = seta > 0 ? l.slice(0, seta).trim() : ''
    const resto = seta > 0 ? l.slice(seta + 2) : ''
    const doisPontos = resto.indexOf(':')
    const para = (doisPontos >= 0 ? resto.slice(0, doisPontos) : resto).trim()
    const acao = doisPontos >= 0 ? resto.slice(doisPontos + 1).trim() : ''
    if (!de || !para) erros.push(`linha ${i + 1}: use "origem -> destino: ação"`)
    else transicoes.push({ de, para, acao })
  })
  return { transicoes, erros }
}

/**
 * Um efeito de uma ferramenta que escreve (mandar e-mail, criar tarefa, chamar API): anotado
 * antes de rodar e fechado depois. Numa retomada, o que já foi feito não se repete, e o que
 * caiu no meio fica marcado como incerto.
 */
export interface Efeito {
  id: Id
  execucaoId: Id
  chamadaId: string
  ferramenta: string
  estado: 'fazendo' | 'feito' | 'falhou'
  resultado: string
  criadoEm: number
  atualizadoEm: number
}

/** Duas lembranças dizem a mesma coisa: iguais sem acento e pontuação, ou uma contém a outra. */
export function mesmaLembranca(a: string, b: string) {
  const norma = (t: string) =>
    t
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
  const x = norma(a)
  const y = norma(b)
  if (!x || !y) return false
  return x === y || (Math.min(x.length, y.length) >= 12 && (x.includes(y) || y.includes(x)))
}

/** Voltas sozinho numa tarefa antes de parar para uma pessoa olhar. */
export const MAX_VOLTAS_TAREFA = 8

export type Prioridade = 'baixa' | 'normal' | 'alta'

export interface ComentarioTarefa {
  id: Id
  autorTipo: 'pessoa' | 'agente'
  autorId: Id | null
  texto: string
  em: number
}

export interface Rotina {
  id: Id
  workspaceId: Id
  agenteId: Id
  nome: string
  /** expressão cron de 5 campos, no fuso do workspace */
  quando: string
  instrucao: string
  conversaId: Id | null
  ativa: boolean
  proximaEm: number | null
  ultimaEm: number | null
  ultimoEstado: EstadoExecucao | null
  /**
   * agenda (cron ou uma vez), webhook (um POST no endereço da rotina) ou github (um evento do
   * GitHub; o filtro fica em `quando`, ver rotinaGithub.ts)
   */
  gatilho: 'agenda' | 'webhook' | 'github'
  /** segredo do endereço do webhook: só vem uma vez, ao criar a rotina ou gerar uma nova URL; no banco fica o hash */
  token: string | null
  /** a rotina por webhook tem endereço; o segredo em si não volta depois de criado */
  temEndereco: boolean
  criadoEm: number
}

export interface Entrega {
  id: Id
  workspaceId: Id
  agenteId: Id
  execucaoId: Id | null
  titulo: string
  formato: string
  caminho: string
  tamanho: number
  /** fixada na biblioteca */
  fixada: boolean
  criadoEm: number
}

/** Algo que o agente guarda entre conversas: uma preferência, um fato, um jeito de fazer. */
export interface Memoria {
  id: Id
  workspaceId: Id
  agenteId: Id
  texto: string
  /** quem escreveu: o próprio agente (aprendeu) ou uma pessoa */
  origem: 'agente' | 'pessoa'
  /** sugerida: o agente quer lembrar, mas espera alguém revisar */
  estado: 'ativa' | 'sugerida'
  criadoEm: number
}

/** Um jeito de fazer salvo, chamado com /nome na conversa ou por uma rotina. */
export interface Habilidade {
  id: Id
  workspaceId: Id
  /** só para este agente; null vale para todos */
  agenteId: Id | null
  /** o que vem depois da barra: /resumo-semanal */
  nome: string
  titulo: string
  descricao: string
  instrucao: string
  /** proposta (nasce de uma gravação) não é usada por agente nenhum até a pessoa aprovar */
  estado?: 'proposta' | 'ativa'
  versao?: number
  usos: number
  criadoEm: number
  atualizadoEm: number
}

/** Página da wiki do time: o que todo mundo (pessoas e agentes) precisa saber. */
export interface PaginaWiki {
  id: Id
  workspaceId: Id
  /** endereço curto, único no workspace: guia-de-estilo */
  slug: string
  titulo: string
  /** markdown, em seções ## */
  corpo: string
  /** o tipo da nota no cérebro (processo, regra, adr…); "nota" para as sem tipo */
  tipo: string
  /** uma linha: é o que o agente vê na busca e no índice antes de abrir */
  resumo: string
  tags: string[]
  /** só os agentes deste setor (e as pessoas) veem; null: todo o time */
  setorId: Id | null
  /** sugerida: um agente propôs e espera uma pessoa; arquivada: fora do índice */
  estado: 'ativa' | 'sugerida' | 'arquivada'
  /** última vez que alguém confirmou que ainda vale */
  revisadaEm: number
  /** mudança proposta por um agente numa nota que pede revisão */
  proposta: PropostaNota | null
  autorTipo: 'pessoa' | 'agente'
  autorId: Id | null
  /** quem mexeu por último */
  editorTipo: 'pessoa' | 'agente'
  editorId: Id | null
  fixada: boolean
  criadoEm: number
  atualizadoEm: number
}

export interface PropostaNota {
  titulo: string
  resumo: string
  corpo: string
  motivo: string
  agenteId: Id
  em: number
}

/**
 * Uma máquina onde agentes trabalham: este servidor, um contêiner Docker, um computador ou VPS
 * conectado, ou (depois) uma máquina na nuvem do broto.chat. Todas rodam o mesmo programa
 * (`apps/maquina`), que liga para o servidor e obedece às ordens dele.
 */
export interface Maquina {
  id: Id
  workspaceId: Id
  nome: string
  tipo: 'servidor' | 'docker' | 'conectada' | 'nuvem'
  estado: 'nova' | 'ligada' | 'desligada' | 'erro'
  /** o que a máquina contou ao ligar */
  sistema: {
    so: string
    host: string
    cpus: number
    memoriaMb: number
    /** tem tela (área de trabalho virtual) */
    tela: boolean
    /** tem navegador */
    navegador: boolean
    versao: string
    /** o que a máquina já tem para o agente: "node 22.11", "pnpm", "sudo apt" (ADR 0082) */
    programas?: string[]
  } | null
  ultimoSinal: number | null
  erro: string | null
  /** tipo nuvem: onde a VPS foi criada */
  nuvem: NuvemDaMaquina | null
  criadoEm: number
}

/** Uma VPS criada pelo broto.chat na conta da pessoa num provedor de nuvem. */
export interface NuvemDaMaquina {
  provedor: 'digitalocean' | 'hetzner'
  idExterno: string
  regiao: string
  tamanho: string
  ip: string | null
}

/** Quem está com a tela de um agente: ninguém (o agente usa) ou uma pessoa (assumiu). */
/** Quando a pessoa devolveu a tela de um agente (a última vez). */
export interface DevolucaoTela {
  /** quem estava no controle (null se a conta saiu) */
  pessoaId: Id | null
  em: number
}

export interface EstadoTela {
  maquinaId: Id
  agenteId: Id
  assumidaPor: Id | null
  /** quantas pessoas assistem agora */
  assistindo: number
  /** a última devolução da tela; null se nunca foi assumida */
  devolucao?: DevolucaoTela | null
}

/** Um uso da tela de um agente (vindo da máquina), com o título só se a pessoa pode ver a conversa. */
export interface UsoDaTelaVisto {
  conversaId: Id | null
  /** omitido quando a pessoa não participa da conversa */
  conversaTitulo?: string
  agenteId: Id
  em: number
  acoes: number
}

/** Quem está usando a tela de um agente: o uso atual (dentro da janela) e os recentes. */
export interface UsosDaTelaVistos {
  /** hora do servidor, em ms: a tela calcula "há quanto tempo" com ela, não com o relógio local */
  agora: number
  janelaMs: number
  atual: UsoDaTelaVisto | null
  ultimo: UsoDaTelaVisto | null
  recentes: UsoDaTelaVisto[]
}

/** Um item do cofre: um login de site ou uma chave. O valor nunca sai do servidor para a tela. */
export interface ItemCofre {
  id: Id
  workspaceId: Id
  tipo: 'login' | 'chave'
  /** nome da chave (GITHUB_TOKEN) ou do login (GitHub da empresa) */
  nome: string
  /** login: endereço do site onde pode ser digitado */
  site: string
  /** login: usuário (aparece, não é segredo) */
  usuario: string
  descricao: string
  /** quem pode usar; null: todos os agentes */
  agentes: Id[] | null
  criadoPor: Id | null
  criadoEm: number
  atualizadoEm: number
  usadoEm: number | null
  /** depois disso o agente não usa mais e o cofre avisa; null: não vence */
  expiraEm: number | null
}

/** Runtime local de uma conta de IA (ADR 0028). */
export type RuntimeLocal = 'ollama' | 'lmstudio' | 'outro'

/** Estado de uma conta de IA (ADR 0028). */
export type EstadoContaIa = 'ativa' | 'limite' | 'invalida' | 'desativada'

/**
 * Uma conta de IA do workspace (ADR 0028). A credencial fica no cofre de segredos e nunca sai
 * daqui: a conta só mostra os 4 últimos caracteres.
 */
/**
 * Integração (ADR 0057): um app de fora que escreve nos canais do workspace como ele mesmo, com o
 * próprio token, e pode marcar agentes com @. O token só aparece uma vez; o servidor guarda o hash.
 */
export interface Integracao {
  id: Id
  workspaceId: Id
  nome: string
  descricao: string
  /** canais em que pode escrever; vazio: nenhum */
  canais: Id[]
  /** começo do token, para a pessoa reconhecer (brti_ab12…) */
  prefixo: string
  criadoPor: Id | null
  criadoEm: number
  usadaEm: number | null
  revogadaEm: number | null
}

export interface ContaIa {
  id: Id
  workspaceId: Id
  provedor: Provedor
  /** nome que a pessoa dá (renomeável) */
  apelido: string
  /** e-mail ou rótulo da conta no provedor */
  email: string
  /** plano informado pela pessoa, nunca presumido */
  plano: string
  /** posição na ordem de uso, da primeira (0) em diante */
  ordem: number
  estado: EstadoContaIa
  /** se estado é "limite": até quando */
  limiteAte: number | null
  /** 4 últimos caracteres da credencial, para a pessoa reconhecer */
  ultimos4: string
  /** conta local (Ollama, LM Studio): rótulo do runtime para a tela */
  runtime?: RuntimeLocal | ''
  /** conta local: endereço compatível com OpenAI, ex. http://localhost:11434/v1 */
  enderecoBase?: string
  /** conta local: modelo padrão já baixado */
  modelo?: string
  criadoPor: Id | null
  criadoEm: number
  atualizadoEm: number
  /** conta removida que ainda pode voltar; null: não foi removida */
  removidaEm: number | null
  /** por que a conta parou (acesso recusado, limite), em texto para a pessoa; null quando está pronta */
  motivo?: string | null
}

/**
 * O que iniciou a ação do rastro (#317). Só o servidor preenche; o modelo nunca define.
 * `nao_registrado` são os eventos de antes da coluna: nunca se afirma o que não se sabe.
 */
export const INICIADORES = [
  'pessoa',
  'rotina',
  'passagem',
  'meta',
  'memoria',
  'sistema',
  'nao_registrado',
] as const
export type IniciadorEvento = (typeof INICIADORES)[number]

/** Iniciadores em que ninguém estava olhando na hora ("o que rodou em meu nome enquanto eu estava fora"). */
export const INICIADORES_SEM_OLHAR: readonly IniciadorEvento[] = ['rotina', 'passagem', 'meta', 'memoria']

export interface Evento {
  id: Id
  workspaceId: Id
  tipo: string
  atorTipo: 'pessoa' | 'agente' | 'sistema'
  atorId: Id | null
  iniciador: IniciadorEvento
  /** quem ou o que iniciou: a pessoa, a rotina, a delegação ou o agente da memória */
  iniciadorId: Id | null
  resumo: string
  dados: Record<string, unknown>
  criadoEm: number
}

/**
 * Uma conexão com um app por MCP (Model Context Protocol): um servidor remoto (HTTP) ou um
 * programa local (stdio). As ferramentas dele viram ferramentas dos agentes que têm acesso.
 */
export interface Conexao {
  id: Id
  workspaceId: Id
  /** id do catálogo (github, notion…) ou "mcp" para um servidor próprio */
  app: string
  nome: string
  /** prefixo das ferramentas: github__create_issue */
  slug: string
  transporte: 'http' | 'stdio'
  /** http: endereço do servidor; stdio: o comando */
  url: string
  args: string[]
  /** como entra: nada, um token (cabeçalho Authorization) ou OAuth */
  /** `github-app`: o token de instalação do app do GitHub do workspace, renovado sozinho (ADR 0054) */
  autenticacao: 'nenhuma' | 'token' | 'oauth' | 'github-app'
  estado: 'nova' | 'ligada' | 'precisa-entrar' | 'erro' | 'desligada'
  erro: string | null
  ferramentas: FerramentaApp[]
  /** nomes dos cabeçalhos extras que vão em cada pedido; os valores ficam só no cofre */
  cabecalhos: string[]
  criadoEm: number
  atualizadoEm: number
}

/** Uma chamada que um agente fez a uma ferramenta de app: o registro por conexão. */
export interface UsoDeConexao {
  id: Id
  conexaoId: Id
  /** o nome da ferramenta no app (create_issue) */
  ferramenta: string
  /** a frase do passo: "GitHub: criar issue" */
  titulo: string
  agenteId: Id
  execucaoId: Id
  conversaId: Id | null
  nivel: 'ler' | 'escrever'
  ok: boolean
  erro: string | null
  duracaoMs: number
  em: number
}

/** Quando a conexão foi usada pela última vez e quanto, nos últimos 7 dias. */
export interface ResumoDeUsos {
  ultimo: number | null
  usos: number
  falhas: number
}

export interface FerramentaApp {
  nome: string
  titulo: string
  descricao: string
  parametros: Record<string, unknown>
  /** o servidor diz que só lê */
  soLeitura: boolean
  /** o servidor diz que pode apagar ou mudar algo de vez */
  destrutiva: boolean
  /** impressão (hash) da definição que o servidor mandou; sem ela, a ferramenta conta como alterada */
  impressao?: string
  /** decisão da pessoa: vale como só leitura (a do servidor é só sugestão, ADR 0047) */
  leituraDaPessoa?: boolean
  /** a definição mudou desde que a pessoa a viu: marcação e "liberar sempre" caíram */
  alterada?: boolean
}

/** As prateleiras da loja de apps. */
export type CategoriaApp =
  | 'trabalho'
  | 'código'
  | 'dados'
  | 'vendas'
  | 'pagamentos'
  | 'design'
  | 'docs'
  | 'local'

export const CATEGORIAS_APP: { id: CategoriaApp; nome: string }[] = [
  { id: 'trabalho', nome: 'Trabalho' },
  { id: 'código', nome: 'Código' },
  { id: 'dados', nome: 'Dados' },
  { id: 'vendas', nome: 'Vendas e suporte' },
  { id: 'pagamentos', nome: 'Pagamentos' },
  { id: 'design', nome: 'Design' },
  { id: 'docs', nome: 'Documentação' },
  { id: 'local', nome: 'No seu computador' },
]

export interface AppCatalogo {
  id: string
  nome: string
  descricao: string
  categoria: CategoriaApp
  /** aparece em destaque na loja */
  destaque?: boolean
  transporte: Conexao['transporte']
  url: string
  args?: string[]
  autenticacao: Conexao['autenticacao']
  /** como conseguir o token, quando a autenticação é por token */
  ajudaToken?: string
  /** OAuth sem registro automático: precisa de client ID e secret, e como conseguir */
  precisaCliente?: string
  /** o que a pessoa precisa saber antes de entrar por OAuth (ex.: liberação do admin) */
  ajudaOauth?: string
  /**
   * Outras entradas por token, além da autenticação padrão (ADR 0055). Com `email`, o token vai como
   * `Basic base64(email:token)`; sem, como `Bearer token`.
   */
  modosToken?: { id: string; rotulo: string; email?: boolean; ajuda: string }[]
  /** página de documentação do servidor */
  docs: string
  /** letra e cor do ícone */
  cor: string
  /** onde criar o token, para o botão "Criar token" da tela de conectar */
  linkToken?: string
  /** endereços por região (ex.: Datadog US1, EU); o primeiro é o padrão */
  enderecos?: { rotulo: string; url: string }[]
}

/** Cabeçalho extra de uma conexão: nome e valor (o valor vai para o cofre). */
export interface CabecalhoConexao {
  nome: string
  valor: string
}

/** Cabeçalhos que a pessoa não pode definir: o transporte do MCP e o HTTP cuidam deles. */
export const CABECALHOS_PROIBIDOS = [
  'host',
  'content-length',
  'content-type',
  'accept',
  'connection',
  'transfer-encoding',
  'upgrade',
  'te',
  'trailer',
  'keep-alive',
  'proxy-authorization',
  'mcp-session-id',
  'mcp-protocol-version',
  'last-event-id',
] as const

/** Confere um cabeçalho extra; devolve o motivo da recusa, ou null se vale. */
export function cabecalhoInvalido(c: CabecalhoConexao): string | null {
  const nome = c.nome.trim()
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,100}$/.test(nome))
    return `Nome de cabeçalho inválido: ${nome || '(vazio)'}`
  if ((CABECALHOS_PROIBIDOS as readonly string[]).includes(nome.toLowerCase()))
    return `O cabeçalho ${nome} é do próprio protocolo e não pode ser trocado.`
  if (!c.valor) return `Falta o valor do cabeçalho ${nome}.`
  if (c.valor.length > 4000) return `O valor do cabeçalho ${nome} passa de 4000 caracteres.`
  if (/[\r\n\0]/.test(c.valor)) return `O valor do cabeçalho ${nome} não pode ter quebra de linha.`
  return null
}

/** Servidores MCP oficiais conferidos em dez/2026 e alguns locais de referência. */
export const CATALOGO_APPS: AppCatalogo[] = [
  {
    id: 'github',
    destaque: true,
    nome: 'GitHub',
    descricao: 'Issues, pull requests, código e Actions dos seus repositórios.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://api.githubcopilot.com/mcp/',
    autenticacao: 'token',
    ajudaToken:
      'Token pessoal do GitHub. Fine-grained: escolha a conta ou organização dona dos repositórios, os repositórios, e dê Contents, Issues, Pull requests e Actions (leitura e escrita). Clássico: escopo repo (e read:org para organização).',
    linkToken: 'https://github.com/settings/personal-access-tokens/new',
    docs: 'https://github.com/github/github-mcp-server',
    cor: '#8b949e',
  },
  {
    id: 'datadog',
    destaque: true,
    nome: 'Datadog',
    descricao: 'Logs, métricas, traces, monitores, incidentes e dashboards.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.datadoghq.com/v1/mcp?toolsets=all',
    autenticacao: 'oauth',
    ajudaOauth: 'Entra com a sua conta do Datadog. Escolha a região do seu Datadog nas opções avançadas.',
    modosToken: [
      {
        id: 'token',
        rotulo: 'Token de acesso',
        ajuda:
          'Token pessoal ou de conta de serviço do Datadog (Organization Settings › Access Tokens), com as permissões MCP Read e, se for preciso, MCP Write.',
      },
    ],
    enderecos: [
      { rotulo: 'US1 (app.datadoghq.com)', url: 'https://mcp.datadoghq.com/v1/mcp?toolsets=all' },
      { rotulo: 'US3', url: 'https://mcp.us3.datadoghq.com/v1/mcp?toolsets=all' },
      { rotulo: 'US5', url: 'https://mcp.us5.datadoghq.com/v1/mcp?toolsets=all' },
      { rotulo: 'EU1 (datadoghq.eu)', url: 'https://mcp.datadoghq.eu/v1/mcp?toolsets=all' },
      { rotulo: 'AP1', url: 'https://mcp.ap1.datadoghq.com/v1/mcp?toolsets=all' },
      { rotulo: 'AP2', url: 'https://mcp.ap2.datadoghq.com/v1/mcp?toolsets=all' },
      { rotulo: 'UK1', url: 'https://mcp.uk1.datadoghq.com/v1/mcp?toolsets=all' },
    ],
    docs: 'https://docs.datadoghq.com/mcp_server/setup/',
    cor: '#7c4dff',
  },
  {
    id: 'slack',
    destaque: true,
    nome: 'Slack',
    descricao: 'Buscar e ler canais e threads, mandar mensagens com o seu ok.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://mcp.slack.com/mcp',
    autenticacao: 'token',
    ajudaToken:
      'O Slack não aceita registro automático: crie um app em api.slack.com/apps, ligue o MCP e cole aqui o token de usuário (xoxp-).',
    docs: 'https://docs.slack.dev/ai/slack-mcp-server/',
    cor: '#e01e5a',
  },
  {
    id: 'notion',
    destaque: true,
    nome: 'Notion',
    descricao: 'Buscar, ler e criar páginas e bancos de dados.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://mcp.notion.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://developers.notion.com/docs/mcp',
    cor: '#d9d9d9',
  },
  {
    id: 'linear',
    destaque: true,
    nome: 'Linear',
    descricao: 'Issues, projetos e ciclos.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://mcp.linear.app/mcp',
    autenticacao: 'oauth',
    docs: 'https://linear.app/docs/mcp',
    cor: '#7c83f0',
  },
  {
    id: 'atlassian',
    destaque: true,
    nome: 'Jira e Confluence',
    descricao: 'Issues do Jira e páginas do Confluence (Atlassian Rovo).',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://mcp.atlassian.com/v2/mcp',
    autenticacao: 'oauth',
    ajudaOauth:
      'O admin da organização Atlassian precisa liberar o endereço deste servidor em admin.atlassian.com › Rovo MCP server › Domains. Sem isso, use um token.',
    modosToken: [
      {
        id: 'pessoal',
        rotulo: 'Token de API',
        email: true,
        ajuda:
          'Seu e-mail da Atlassian e um token de id.atlassian.com › Segurança › Tokens de API. O admin precisa ligar a entrada por token de API no Rovo MCP server.',
      },
      {
        id: 'servico',
        rotulo: 'Conta de serviço',
        ajuda:
          'A chave de API de uma conta de serviço (admin.atlassian.com › Contas de serviço). O admin precisa ligar a entrada por token de API no Rovo MCP server.',
      },
    ],
    docs: 'https://support.atlassian.com/atlassian-rovo-mcp-server/docs/getting-started-with-the-atlassian-remote-mcp-server/',
    cor: '#3b82f6',
  },
  {
    id: 'asana',
    nome: 'Asana',
    descricao: 'Tarefas e projetos.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://mcp.asana.com/v2/mcp',
    autenticacao: 'oauth',
    precisaCliente:
      'A Asana não faz registro automático: crie um app MCP em app.asana.com/0/my-apps e cole o client ID e o client secret.',
    docs: 'https://developers.asana.com/docs/using-asanas-mcp-server',
    cor: '#f06a6a',
  },
  {
    id: 'sentry',
    destaque: true,
    nome: 'Sentry',
    descricao: 'Erros, desempenho e o que quebrou depois do último deploy.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.sentry.dev/mcp',
    autenticacao: 'oauth',
    docs: 'https://docs.sentry.io/ai/mcp/',
    cor: '#a78bfa',
  },
  {
    id: 'context7',
    nome: 'Context7',
    descricao: 'Documentação atual de bibliotecas, para o agente não inventar API.',
    categoria: 'docs',
    transporte: 'http',
    url: 'https://mcp.context7.com/mcp',
    autenticacao: 'nenhuma',
    docs: 'https://github.com/upstash/context7',
    cor: '#34d399',
  },
  {
    id: 'stripe',
    nome: 'Stripe',
    descricao: 'Clientes, pagamentos, assinaturas e faturas.',
    categoria: 'pagamentos',
    transporte: 'http',
    url: 'https://mcp.stripe.com/',
    autenticacao: 'oauth',
    docs: 'https://docs.stripe.com/mcp',
    cor: '#635bff',
  },
  {
    id: 'paypal',
    nome: 'PayPal',
    descricao: 'Pagamentos, pedidos e faturas.',
    categoria: 'pagamentos',
    transporte: 'http',
    url: 'https://mcp.paypal.com/sse',
    autenticacao: 'oauth',
    docs: 'https://developer.paypal.com',
    cor: '#1d4ed8',
  },
  {
    id: 'square',
    nome: 'Square',
    descricao: 'Pagamentos, pedidos, estoque e clientes.',
    categoria: 'pagamentos',
    transporte: 'http',
    url: 'https://mcp.squareup.com/sse',
    autenticacao: 'oauth',
    docs: 'https://developer.squareup.com',
    cor: '#a1a1aa',
  },
  {
    id: 'clickup',
    nome: 'ClickUp',
    descricao: 'Tarefas, listas e projetos.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://mcp.clickup.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://clickup.com',
    cor: '#7b68ee',
  },
  {
    id: 'monday',
    nome: 'monday.com',
    descricao: 'Quadros, itens e fluxos do time.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://mcp.monday.com/sse',
    autenticacao: 'oauth',
    docs: 'https://monday.com',
    cor: '#ff3d57',
  },
  {
    id: 'miro',
    nome: 'Miro',
    descricao: 'Quadros: resumir e criar.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://mcp.miro.com/',
    autenticacao: 'oauth',
    docs: 'https://miro.com',
    cor: '#ffd02f',
  },
  {
    id: 'coda',
    nome: 'Coda',
    descricao: 'Documentos e tabelas do Coda.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://coda.io/apis/mcp',
    autenticacao: 'oauth',
    docs: 'https://coda.io',
    cor: '#f46a54',
  },
  {
    id: 'fireflies',
    nome: 'Fireflies',
    descricao: 'Transcrições e notas de reuniões.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://api.fireflies.ai/mcp',
    autenticacao: 'oauth',
    docs: 'https://fireflies.ai',
    cor: '#8b5cf6',
  },
  {
    id: 'typeform',
    nome: 'Typeform',
    descricao: 'Formulários e respostas.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://api.typeform.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://typeform.com',
    cor: '#a3a3a3',
  },
  {
    id: 'zapier',
    nome: 'Zapier',
    descricao: 'As ações que você liberou no Zapier.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://mcp.zapier.com/api/mcp/mcp',
    autenticacao: 'oauth',
    docs: 'https://zapier.com/mcp',
    cor: '#ff4f00',
  },
  {
    id: 'hubspot',
    nome: 'HubSpot',
    descricao: 'Contatos, negócios, empresas e marketing.',
    categoria: 'vendas',
    transporte: 'http',
    url: 'https://mcp.hubspot.com',
    autenticacao: 'oauth',
    docs: 'https://developers.hubspot.com',
    cor: '#ff7a59',
  },
  {
    id: 'pipedrive',
    nome: 'Pipedrive',
    descricao: 'Negócios, contatos e funil de vendas.',
    categoria: 'vendas',
    transporte: 'http',
    url: 'https://mcp.pipedrive.ai/mcp',
    autenticacao: 'oauth',
    docs: 'https://pipedrive.com',
    cor: '#22c55e',
  },
  {
    id: 'attio',
    nome: 'Attio',
    descricao: 'CRM: contatos e negócios.',
    categoria: 'vendas',
    transporte: 'http',
    url: 'https://mcp.attio.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://attio.com',
    cor: '#a1a1aa',
  },
  {
    id: 'close',
    nome: 'Close',
    descricao: 'Leads, contatos e funil.',
    categoria: 'vendas',
    transporte: 'http',
    url: 'https://mcp.close.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://close.com',
    cor: '#3b82f6',
  },
  {
    id: 'intercom',
    nome: 'Intercom',
    descricao: 'Conversas, tickets e dados de clientes.',
    categoria: 'vendas',
    transporte: 'http',
    url: 'https://mcp.intercom.com/sse',
    autenticacao: 'oauth',
    docs: 'https://developers.intercom.com',
    cor: '#3b82f6',
  },
  {
    id: 'vercel',
    nome: 'Vercel',
    descricao: 'Projetos, deploys e logs de build.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.vercel.com/',
    autenticacao: 'oauth',
    docs: 'https://vercel.com/docs/mcp',
    cor: '#e5e5e5',
  },
  {
    id: 'netlify',
    nome: 'Netlify',
    descricao: 'Criar e publicar projetos web.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://netlify-mcp.netlify.app/mcp',
    autenticacao: 'oauth',
    docs: 'https://docs.netlify.com',
    cor: '#32e6e2',
  },
  {
    id: 'supabase',
    nome: 'Supabase',
    descricao: 'Projetos, tabelas e consultas do Supabase.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.supabase.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://supabase.com/docs/guides/getting-started/mcp',
    cor: '#3ecf8e',
  },
  {
    id: 'neon',
    nome: 'Neon',
    descricao: 'Bancos Postgres e branches.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.neon.tech/mcp',
    autenticacao: 'oauth',
    docs: 'https://neon.com/docs',
    cor: '#34d399',
  },
  {
    id: 'prisma',
    nome: 'Prisma Postgres',
    descricao: 'Bancos e migrações do Prisma Postgres.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.prisma.io/mcp',
    autenticacao: 'oauth',
    docs: 'https://prisma.io',
    cor: '#5a67d8',
  },
  {
    id: 'render',
    nome: 'Render',
    descricao: 'Serviços e deploys no Render.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.render.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://render.com/docs',
    cor: '#a3a3a3',
  },
  {
    id: 'buildkite',
    nome: 'Buildkite',
    descricao: 'Pipelines e builds.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.buildkite.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://buildkite.com/docs',
    cor: '#14cc80',
  },
  {
    id: 'pagerduty',
    nome: 'PagerDuty',
    descricao: 'Incidentes e escalas de plantão.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.pagerduty.com/sse',
    autenticacao: 'oauth',
    docs: 'https://developer.pagerduty.com',
    cor: '#06ac38',
  },
  {
    id: 'honeycomb',
    nome: 'Honeycomb',
    descricao: 'Observabilidade e SLOs.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.honeycomb.io/mcp',
    autenticacao: 'oauth',
    docs: 'https://docs.honeycomb.io',
    cor: '#f59e0b',
  },
  {
    id: 'semgrep',
    nome: 'Semgrep',
    descricao: 'Varredura de segurança do código.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://semgrep.dev/api/mcp',
    autenticacao: 'oauth',
    docs: 'https://semgrep.dev/docs',
    cor: '#22c55e',
  },
  {
    id: 'postman',
    nome: 'Postman',
    descricao: 'Coleções e testes de API.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.postman.com/minimal',
    autenticacao: 'oauth',
    docs: 'https://learning.postman.com',
    cor: '#ff6c37',
  },
  {
    id: 'deepwiki',
    nome: 'DeepWiki',
    descricao: 'Documentação e diagramas de repositórios públicos.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.deepwiki.com/mcp',
    autenticacao: 'nenhuma',
    docs: 'https://deepwiki.com',
    cor: '#60a5fa',
  },
  {
    id: 'amplitude',
    nome: 'Amplitude',
    descricao: 'Gráficos, dashboards e experimentos.',
    categoria: 'dados',
    transporte: 'http',
    url: 'https://mcp.amplitude.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://amplitude.com/docs',
    cor: '#3b82f6',
  },
  {
    id: 'posthog',
    nome: 'PostHog',
    descricao: 'Análises, erros e feature flags.',
    categoria: 'dados',
    transporte: 'http',
    url: 'https://mcp.posthog.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://posthog.com/docs/model-context-protocol',
    cor: '#f9bd2b',
  },
  {
    id: 'canva',
    nome: 'Canva',
    descricao: 'Designs e apresentações.',
    categoria: 'design',
    transporte: 'http',
    url: 'https://mcp.canva.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://canva.com',
    cor: '#00c4cc',
  },
  {
    id: 'excalidraw',
    nome: 'Excalidraw',
    descricao: 'Diagramas à mão livre.',
    categoria: 'design',
    transporte: 'http',
    url: 'https://mcp.excalidraw.com',
    autenticacao: 'nenhuma',
    docs: 'https://excalidraw.com',
    cor: '#6965db',
  },
  {
    id: 'drawio',
    nome: 'draw.io',
    descricao: 'Diagramas.',
    categoria: 'design',
    transporte: 'http',
    url: 'https://mcp.draw.io/mcp',
    autenticacao: 'nenhuma',
    docs: 'https://draw.io',
    cor: '#f08705',
  },
  {
    id: 'microsoft-learn',
    nome: 'Microsoft Learn',
    descricao: 'Documentação da Microsoft.',
    categoria: 'docs',
    transporte: 'http',
    url: 'https://learn.microsoft.com/api/mcp',
    autenticacao: 'nenhuma',
    docs: 'https://learn.microsoft.com',
    cor: '#0ea5e9',
  },
  {
    id: 'huggingface',
    nome: 'Hugging Face',
    descricao: 'Modelos, datasets e espaços do Hub.',
    categoria: 'docs',
    transporte: 'http',
    url: 'https://hf.co/mcp',
    autenticacao: 'nenhuma',
    docs: 'https://huggingface.co/docs/hub/agents-mcp',
    cor: '#ffd21e',
  },
  {
    id: 'playwright',
    nome: 'Navegador (Playwright)',
    descricao: 'Um navegador na sua máquina que o agente controla: abre páginas, clica, preenche.',
    categoria: 'local',
    transporte: 'stdio',
    url: 'npx',
    args: ['-y', '@playwright/mcp@latest'],
    autenticacao: 'nenhuma',
    docs: 'https://github.com/microsoft/playwright-mcp',
    cor: '#2ead33',
  },
  {
    id: 'arquivos',
    nome: 'Pasta do computador',
    descricao: 'Dá acesso a uma pasta sua além do computador do agente.',
    categoria: 'local',
    transporte: 'stdio',
    url: 'npx',
    args: ['-y', '@modelcontextprotocol/server-filesystem', '~/Documentos'],
    autenticacao: 'nenhuma',
    docs: 'https://github.com/modelcontextprotocol/servers/tree/main/src/filesystem',
    cor: '#f2c94c',
  },
]

/** Acesso de um agente a uma conexão fica em acessos["app:<id>"]. */
export const chaveApp = (conexaoId: Id) => `app:${conexaoId}`

/** O que o servidor empurra pelo SSE. O front só refaz a busca do que mudou. */
export type Aviso =
  | { tipo: 'mensagem'; conversaId: Id; mensagem: Mensagem }
  | { tipo: 'mensagem-alterada'; conversaId: Id; mensagem: Mensagem }
  | { tipo: 'agendada'; agendada: MensagemAgendada }
  | { tipo: 'reuniao'; reuniao: Reuniao; removida?: boolean }
  | { tipo: 'reuniao-trecho'; reuniaoId: Id; pessoaId: Id; trecho: TrechoReuniao; removido?: boolean }
  /** a transcrição refeita depois da reunião: os trechos novos, ou o motivo de ter ficado a antiga */
  | {
      tipo: 'reuniao-transcricao'
      reuniaoId: Id
      pessoaId: Id
      trechos: TrechoReuniao[] | null
      motivo?: string
    }
  /** uma reunião da agenda da pessoa vai começar: o app oferece gravar com um toque */
  | { tipo: 'reuniao-comecando'; pessoaId: Id; evento: EventoAgenda }
  | { tipo: 'agente'; agente: Agente }
  | { tipo: 'execucao'; execucao: Execucao }
  | { tipo: 'aprovacao'; aprovacao: Aprovacao }
  | { tipo: 'delegacao'; delegacao: Delegacao }
  | { tipo: 'tarefa'; tarefa: Tarefa }
  | { tipo: 'rotina'; rotina: Rotina }
  | { tipo: 'conversa'; conversa: Conversa; removida?: boolean }
  | { tipo: 'memoria'; memoria: Memoria; removida?: boolean }
  | { tipo: 'habilidade'; habilidade: Habilidade; removida?: boolean }
  | { tipo: 'entrega'; entrega: Entrega }
  | { tipo: 'conexao'; conexao: Conexao; removida?: boolean }
  | { tipo: 'pagina'; pagina: PaginaWiki; removida?: boolean }
  | { tipo: 'maquina'; maquina: Maquina; removida?: boolean }
  | { tipo: 'tela'; tela: EstadoTela }
  /** o uso da tela de um agente mudou (a tela relê o uso; o aviso não leva título) */
  | { tipo: 'tela_uso'; maquinaId: Id; agenteId: Id; em: number }
  | { tipo: 'cofre'; item: ItemCofre; removido?: boolean }
  | { tipo: 'contas_ia'; workspaceId: Id }
  | { tipo: 'integracoes'; workspaceId: Id }
  /** o Broto desta pessoa mudou (só ela recebe, em todos os workspaces em que está) */
  | { tipo: 'setor'; setor: Setor; removido?: boolean }
  | { tipo: 'cargoTime'; cargo: CargoTime; removido?: boolean }
  | { tipo: 'membros' }
  /** os ajustes mudaram: cada um relê o painel (o que vê depende das permissões dela) */
  | { tipo: 'workspace' }
  /** a trava de disco do servidor ligou ou desligou: a tela mostra o bloqueio ou volta */
  | {
      tipo: 'disco'
      travado: boolean
      desde: number | null
      livre: number | null
      total: number | null
      destravaCom: number
    }
  | { tipo: 'proposta'; proposta: Proposta }
  | { tipo: 'mudanca'; mudanca: Mudanca }
  /** o escopo de um agente nesta conversa mudou (a tela relê; o aviso não leva o escopo) */
  | { tipo: 'escopo'; conversaId: Id; agenteId: Id }

/**
 * Preço de tabela por milhão de tokens (entrada, saída), em dólares, da página de preços da
 * Anthropic em dez/2026 (e da OpenAI, nos modelos dela). Haiku usa a faixa de até 100 mil tokens. Modelos locais custam zero;
 * modelos sem preço aqui aparecem só em tokens.
 */
export const PRECOS: Record<string, [number, number]> = {
  'claude-opus-5-5': [4, 20],
  'claude-sonnet-5-5': [2, 10],
  'claude-haiku-5-5': [0.1, 0.5],
  // OpenAI, página de preços de dez/2026
  'gpt-5': [1.25, 10],
  'gpt-5-mini': [0.25, 2],
}

/** Versão da tabela `PRECOS`: muda junto com ela, para um número de custo dizer de que preço veio. */
export const VERSAO_PRECOS = '2026-12b'

/** Custo em dólares, ou null quando o modelo não tem preço conhecido. */
export function custo(
  provedor: Provedor,
  modelo: string,
  entrada: number,
  saida: number,
  precos?: AjustesWorkspace['precos'],
): number | null {
  if (provedor === 'ollama' || provedor === 'demo') return 0
  const proprio = precos?.[modelo]
  if (proprio) return (entrada * proprio.entrada + saida * proprio.saida) / 1_000_000
  const p = PRECOS[modelo]
  return p ? (entrada * p[0] + saida * p[1]) / 1_000_000 : null
}

/**
 * Custo para conferir limite: sem preço conhecido, estima pelo modelo mais caro da tabela
 * (melhor barrar cedo do que deixar o limite valer zero).
 */
export function custoParaLimite(
  provedor: Provedor,
  modelo: string,
  entrada: number,
  saida: number,
  precos?: AjustesWorkspace['precos'],
): number {
  const c = custo(provedor, modelo, entrada, saida, precos)
  if (c !== null) return c
  const maisCaro = Object.values(PRECOS).reduce((m, p) => (p[0] + p[1] > m[0] + m[1] ? p : m))
  return (entrada * maisCaro[0] + saida * maisCaro[1]) / 1_000_000
}

/** Os modelos que o broto.chat sabe quanto custam (para pedir o preço só dos outros). */
export const temPreco = (provedor: Provedor, modelo: string) =>
  provedor === 'ollama' || provedor === 'demo' || modelo in PRECOS

/** Grupos de ferramentas e o acesso padrão de um agente novo. */
export const GRUPOS_FERRAMENTAS: { id: string; nome: string; descricao: string; padrao: Acesso }[] = [
  {
    id: 'arquivos',
    nome: 'Arquivos do computador',
    descricao: 'Pasta própria do agente na sua máquina',
    padrao: 'escrever',
  },
  { id: 'comandos', nome: 'Terminal', descricao: 'Rodar comandos na pasta do agente', padrao: 'nenhum' },
  { id: 'web', nome: 'Internet', descricao: 'Abrir páginas e chamar APIs públicas', padrao: 'ler' },
  {
    id: 'tarefas',
    nome: 'Tarefas e rotinas',
    descricao: 'Criar tarefas e marcar retornos',
    padrao: 'escrever',
  },
  {
    id: 'memoria',
    nome: 'Memória',
    descricao: 'Lembrar preferências e fatos entre conversas',
    padrao: 'escrever',
  },
  {
    id: 'computador',
    nome: 'Computador e navegador',
    descricao: 'Ver a tela da máquina do agente, usar mouse, teclado e o navegador dela',
    padrao: 'escrever',
  },
  {
    id: 'cofre',
    nome: 'Cofre',
    descricao:
      'Ler: ver os nomes, pedir um login ou chave a você e digitar os que recebeu, sem ver os valores. Escrever: também usar as chaves nos comandos',
    padrao: 'ler',
  },
  {
    id: 'wiki',
    nome: 'Wiki do time',
    descricao: 'Ler e escrever as páginas que todo o time consulta',
    padrao: 'escrever',
  },
  {
    id: 'conversas',
    nome: 'Conversas',
    descricao: 'Escrever em canais e chamar outros agentes',
    padrao: 'escrever',
  },
  {
    id: 'gestao',
    nome: 'Gestão do time',
    descricao:
      'Ler: ver todos os agentes, ajustes e o histórico. Escrever: criar e mudar agentes, ajustes e rotinas, sempre com o limite de quem pediu',
    padrao: 'nenhum',
  },
]

/** Grupos que só existem por escolha: ficam fora do padrão de um agente novo. */
const SO_POR_ESCOLHA = new Set(['gestao'])

export const ACESSOS_PADRAO: Record<string, Acesso> = Object.fromEntries(
  GRUPOS_FERRAMENTAS.filter((g) => !SO_POR_ESCOLHA.has(g.id)).map((g) => [g.id, g.padrao]),
)

/**
 * O acesso que vale num grupo. A gestão do time é do agente principal (o braço direito) sem
 * precisar marcar nada; nos outros, só se alguém der.
 */
export function acessoEfetivo(
  agente: Pick<Agente, 'id' | 'acessos'>,
  grupo: string,
  principalId: Id | null,
): Acesso {
  const definido = agente.acessos[grupo]
  if (definido) return definido
  if (grupo === 'gestao') return agente.id === principalId ? 'escrever' : 'nenhum'
  return GRUPOS_FERRAMENTAS.find((g) => g.id === grupo)?.padrao ?? 'nenhum'
}

/**
 * Cores do Broto: as 13 do broto-chat-mascot (src/motor/cores.ts), com os mesmos ids e na mesma
 * ordem. O código do mascote decide; não acrescentar nem renomear aqui sem mudar lá.
 */
export const CORES_BROTO = [
  'ouro',
  'bleu',
  'vert',
  'violet',
  'orange',
  'ambre',
  'rose',
  'turquoise',
  'rouge',
  'brun',
  'gris',
  'creme',
  'encre',
] as const
export type CorBroto = (typeof CORES_BROTO)[number]

/** Chapéus que o app oferece: só os do mascote original (nenhum, natal, bruxa). Os demais não contam (#917). */
export const CHAPEUS_BROTO = ['nenhum', 'natal', 'bruxa'] as const
export type ChapeuBroto = (typeof CHAPEUS_BROTO)[number]

export const NOME_CHAPEU: Record<ChapeuBroto, string> = {
  nenhum: 'Nenhum',
  natal: 'Gorro de Natal',
  bruxa: 'Chapéu de bruxa',
}

/**
 * Rostos de repouso que o agente pode ganhar sozinho: os que têm temperamento próprio. Ficam de fora
 * os que não servem de cara de todo dia (bravo, triste, assustado, às gargalhadas, surpreso, confuso).
 */
export const EXPRESSOES_AUTOMATICAS = [
  'neutre',
  'heureux',
  'attentif',
  'curieux',
  'excite',
  'fier',
  'timide',
  'mefiant',
  'blase',
  'somnolent',
] as const

/**
 * O rosto de um agente novo é automático: um dos menos usados no workspace, sorteado entre eles,
 * para o time não ficar com caras repetidas. Ninguém escolhe isso à mão.
 */
export function expressaoAutomatica(
  usadas: readonly string[],
  aleatorio: () => number = Math.random,
): string {
  const conta = new Map<string, number>(EXPRESSOES_AUTOMATICAS.map((e) => [e, 0]))
  for (const u of usadas) if (conta.has(u)) conta.set(u, (conta.get(u) ?? 0) + 1)
  const menor = Math.min(...conta.values())
  const livres = EXPRESSOES_AUTOMATICAS.filter((e) => conta.get(e) === menor)
  return livres[Math.floor(aleatorio() * livres.length)] ?? 'neutre'
}

/**
 * Aparência padrão de um agente novo (#888, #910): o primeiro par chapéu + cor que nenhum
 * outro agente do workspace usa. Só entram chapéus de verdade; se todos os pares estiverem
 * ocupados, repete o primeiro.
 */
export function aparenciaAutomatica(usados: { chapeu: string; cor: string }[]): {
  chapeu: ChapeuBroto
  cor: CorBroto
} {
  const chapeus = CHAPEUS_BROTO.filter((c) => c !== 'nenhum')
  const ocupados = new Set(usados.map((u) => `${u.chapeu}|${u.cor}`))
  // anda nos dois eixos juntos, para agentes vizinhos não parecerem iguais
  for (let k = 0; k < chapeus.length * CORES_BROTO.length; k++) {
    const chapeu = chapeus[k % chapeus.length] as ChapeuBroto
    const cor = CORES_BROTO[
      (Math.floor(k / chapeus.length) + (k % chapeus.length)) % CORES_BROTO.length
    ] as CorBroto
    if (!ocupados.has(`${chapeu}|${cor}`)) return { chapeu, cor }
  }
  return { chapeu: chapeus[0] as ChapeuBroto, cor: CORES_BROTO[0] }
}

/**
 * Um Broto sorteado para o agente novo: nome livre, uma das cores menos usadas, chapéu (às vezes
 * nenhum; em dezembro o gorro aparece mais) e o rosto automático. Tudo dá para trocar antes de criar.
 */
export function sorteiaBroto(
  usados: { nome: string; cor: string; chapeu: string; expressao: string }[],
  aleatorio: () => number = Math.random,
  mes: number = new Date().getMonth(),
): { nome: string; cor: CorBroto; chapeu: ChapeuBroto; expressao: string } {
  const nome =
    sugereNomes(
      usados.map((u) => u.nome),
      1,
      aleatorio,
    )[0] ?? 'Novo'
  const conta = new Map<string, number>(CORES_BROTO.map((c) => [c, 0]))
  for (const u of usados) if (conta.has(u.cor)) conta.set(u.cor, (conta.get(u.cor) ?? 0) + 1)
  const menor = Math.min(...conta.values())
  const cores = CORES_BROTO.filter((c) => conta.get(c) === menor)
  const cor = cores[Math.floor(aleatorio() * cores.length)] ?? CORES_BROTO[0]
  const pesos: [ChapeuBroto, number][] = [
    ['nenhum', 4],
    ['natal', mes === 11 ? 4 : 1],
    ['bruxa', mes === 9 ? 4 : 2],
  ]
  let x = aleatorio() * pesos.reduce((s, [, p]) => s + p, 0)
  let chapeu: ChapeuBroto = 'nenhum'
  for (const [c, p] of pesos) {
    x -= p
    if (x < 0) {
      chapeu = c
      break
    }
  }
  return {
    nome,
    cor,
    chapeu,
    expressao: expressaoAutomatica(
      usados.map((u) => u.expressao),
      aleatorio,
    ),
  }
}

/** Habilidades prontas: as três primeiras entram em todo workspace novo; as outras ficam na Loja. */
export const HABILIDADES_PRONTAS: Pick<Habilidade, 'nome' | 'titulo' | 'descricao' | 'instrucao'>[] = [
  {
    nome: 'o-que-ha-de-novo',
    titulo: 'O que há de novo',
    descricao: 'Resumo do que o time fez nas últimas 24 horas',
    instrucao:
      '1. Comece pelo que espera a pessoa (aprovações, perguntas).\n2. Depois, o que cada agente terminou, em uma linha cada.\n3. Termine com o que está em andamento e quando deve acabar.',
  },
  {
    nome: 'ata',
    titulo: 'Ata de reunião',
    descricao: 'Decisões, responsáveis e próximos passos',
    instrucao:
      '1. Leia a conversa ou as notas indicadas.\n2. Escreva ata.md com: Decisões, Responsáveis (quem faz o quê até quando) e Pendências.\n3. Entregue o arquivo.',
  },
  {
    nome: 'plano-da-semana',
    titulo: 'Plano da semana',
    descricao: 'Organiza as tarefas abertas em dias',
    instrucao:
      '1. Veja as tarefas a fazer e em andamento.\n2. Distribua de segunda a sexta, no máximo 3 por dia, o mais importante primeiro.\n3. Escreva plano-da-semana.md e entregue.',
  },
  {
    nome: 'revisar-texto',
    titulo: 'Revisar texto',
    descricao: 'Corrige, encurta e mantém o tom',
    instrucao:
      '1. Corrija ortografia e gramática.\n2. Corte o que repete; frases curtas.\n3. Mantenha o tom de quem escreveu.\n4. Devolva o texto revisado e, embaixo, a lista do que mudou.',
  },
  {
    nome: 'pesquisa-rapida',
    titulo: 'Pesquisa rápida',
    descricao: 'Três a cinco fontes, com links, fato separado de opinião',
    instrucao:
      '1. Busque de 3 a 5 fontes recentes.\n2. Para cada uma: o que diz, em uma linha, e o link.\n3. Separe fatos de opiniões.\n4. Termine com a conclusão em duas frases.',
  },
  {
    nome: 'responder-cliente',
    titulo: 'Responder cliente',
    descricao: 'Rascunho de resposta educada e direta',
    instrucao:
      '1. Entenda o pedido do cliente.\n2. Escreva um rascunho curto: agradecimento, resposta, próximo passo.\n3. Não envie: deixe o rascunho para a pessoa aprovar.',
  },
]

export * from './ambiente'
export * from './autonomia'
export * from './caixa'
export * from './cartao'
export * from './cerebro'
export * from './computador'
export * from './conversaMarkdown'
export * from './equipe'
export * from './escopoConversa'
export * from './fluxos'
export * from './gestao'
export * from './gravacao'
export * from './horario'
export * from './icone'
export * from './id'
export * from './instalarServidor'
export * from './lacoProjeto'
export * from './leituraDeApp'
export * from './logSeguro'
export * from './maquina'
export * from './notch'
export * from './operacao'
export * from './papeis'
export * from './reuniao'
export * from './rotinaGithub'
export * from './segredo'
export * from './skill'
export * from './visibilidade'
export * from './voz'

/** Versão nova do servidor (ADR 0058): o que a tela de Servidor e a faixa de aviso mostram. */
export type ModoInstalacao = 'vps' | 'docker' | 'nenhum'

export interface NovidadeServidor {
  versao: string
  notas: string
  endereco: string
  publicadaEm: number | null
}

export interface ResultadoAtualizacao {
  ok: boolean
  versao: string | null
  erro: string | null
  em: number
}

export interface EstadoAtualizacao {
  modo: ModoInstalacao
  atual: string
  nova: NovidadeServidor | null
  procurouEm: number | null
  erro: string | null
  automatica: boolean
  /** o botão funciona: VPS com o atualizador instalado */
  podeAplicar: boolean
  /** sem botão: o comando para rodar no servidor */
  comando: string | null
  /** pedido feito e ainda sem resultado */
  atualizandoDesde: number | null
  /** a última tentativa, depois de um pedido */
  resultado: ResultadoAtualizacao | null
}

/** Um arquivo enviado numa conversa, antes e depois de ir numa mensagem (ADR 0068). */
export interface Anexo {
  id: Id
  workspaceId: Id
  conversaId: Id
  pessoaId: Id
  mensagemId: Id | null
  nome: string
  mime: string
  tamanho: number
  criadoEm: number
}

/** Onde o agente acha o anexo na pasta dele: recebidos/<6 do id>-<nome>. */
export const caminhoRecebido = (a: { id: Id; nome: string }) => `recebidos/${a.id.slice(-6)}-${a.nome}`

/**
 * Onde uma entrega de outro agente aparece na pasta de quem lê a conversa:
 * recebidos/<6 do id>-<título como nome de arquivo>.<formato>.
 */
export const caminhoEntregaRecebida = (e: { entregaId: Id; titulo: string; formato: string }) => {
  const limpo = e.titulo
    .slice(0, 200)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w.-]+/g, '-')
  // tira os hífens das pontas sem regex: "^-+|-+$" fica lento num título cheio de hífens
  let ini = 0
  let fim = limpo.length
  while (ini < fim && limpo[ini] === '-') ini++
  while (fim > ini && limpo[fim - 1] === '-') fim--
  const nome = limpo.slice(ini, fim).slice(0, 60) || 'entrega'
  const formato = e.formato.replace(/[^\w]/g, '').slice(0, 10) || 'bin'
  return `recebidos/${e.entregaId.slice(-6)}-${nome}${nome.toLowerCase().endsWith(`.${formato.toLowerCase()}`) ? '' : `.${formato}`}`
}

/** Tamanho para gente: 840 B, 34 KB, 2,1 MB. */
export function tamanhoLegivel(b: number) {
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${Math.round(b / 1024)} KB`
  return `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
}

/** Formatos que nunca são texto, mesmo quando os primeiros bytes parecem. */
export const FORMATOS_BINARIOS = new Set([
  'png',
  'jpg',
  'jpeg',
  'webp',
  'gif',
  'bmp',
  'ico',
  'heic',
  'avif',
  'tif',
  'tiff',
  'webm',
  'mp4',
  'mov',
  'm4v',
  'mkv',
  'avi',
  'mp3',
  'wav',
  'ogg',
  'oga',
  'm4a',
  'flac',
  'opus',
  'zip',
  'gz',
  'tgz',
  'tar',
  'bz2',
  'xz',
  '7z',
  'rar',
  'zst',
  'pdf',
  'xlsx',
  'xls',
  'docx',
  'doc',
  'pptx',
  'ppt',
  'odt',
  'ods',
  'odp',
  'epub',
  'bin',
  'exe',
  'dmg',
  'pkg',
  'deb',
  'rpm',
  'apk',
  'ipa',
  'so',
  'dylib',
  'dll',
  'wasm',
  'class',
  'jar',
  'sqlite',
  'db',
  'woff',
  'woff2',
  'ttf',
  'otf',
  'psd',
  'sketch',
  'fig',
])

/** Os primeiros bytes de um arquivo parecem texto: sem byte nulo, UTF-8 válido, pouco controle. */
export function pareceTexto(bytes: Uint8Array) {
  const amostra = bytes.subarray(0, 4096)
  if (amostra.includes(0)) return false
  let controle = 0
  for (const b of amostra) if (b < 32 && b !== 9 && b !== 10 && b !== 13 && b !== 12) controle++
  if (controle > amostra.length * 0.05) return false
  try {
    // um caractere cortado no fim da amostra não conta como erro
    new TextDecoder('utf-8', { fatal: true }).decode(amostra.subarray(0, Math.max(0, amostra.length - 3)))
    return true
  } catch {
    return false
  }
}

/** Um resumo de texto que veio de um arquivo binário (bytes trocados por �, controle no meio). */
export function resumoEstragado(t: string) {
  for (const ch of t) {
    const c = ch.codePointAt(0) ?? 0
    // substituto de byte inválido, controle C0 (menos tab e quebras) e controle C1
    if (c === 0xfffd || (c < 32 && c !== 9 && c !== 10 && c !== 13) || (c >= 0x7f && c <= 0x9f)) return true
  }
  return false
}

/** A primeira linha de um arquivo para o cartão: o começo do texto, ou o tamanho se for binário. */
export function resumoDeArquivo(formato: string, bytes: Uint8Array, tamanho: number) {
  if (FORMATOS_BINARIOS.has(formato.toLowerCase()) || !pareceTexto(bytes)) return tamanhoLegivel(tamanho)
  return new TextDecoder().decode(bytes.subarray(0, 2048)).replace(/\s+/g, ' ').trim().slice(0, 140)
}

/** A contagem de uma enquete: votos por opção, quem votou em cada uma e quantas pessoas votaram. */
export function contaEnquete(e: { opcoes: string[]; votos: Record<Id, number[]> }) {
  const porOpcao = e.opcoes.map(() => [] as Id[])
  for (const [quem, escolhas] of Object.entries(e.votos))
    for (const i of escolhas) if (porOpcao[i]) (porOpcao[i] as Id[]).push(quem)
  return { porOpcao, votantes: Object.keys(e.votos).length }
}

/** Um chat do Telegram que fala com um agente em nome de uma pessoa (ADR 0071). */
export interface ChatTelegram {
  id: Id
  workspaceId: Id
  pessoaId: Id
  agenteId: Id
  /** a conversa direta da pessoa com o agente, onde tudo fica registrado */
  conversaId: Id
  chatId: string
  nomeChat: string
  criadoEm: number
}

/**
 * Uma vigia (ADR 0080): o agente volta a esta conversa quando algo acontece. `processo`: um
 * processo em segundo plano terminou; `gancho`: um link exclusivo foi chamado; `pagina`: uma página
 * passou a mostrar (ou deixou de mostrar) um texto.
 */
export interface Vigia {
  id: Id
  workspaceId: Id
  agenteId: Id
  conversaId: Id | null
  threadId: Id | null
  pessoaId: Id | null
  tipo: 'processo' | 'gancho' | 'pagina'
  alvo: Record<string, unknown>
  motivo: string
  estado: 'ativa' | 'disparou' | 'vencida' | 'cancelada'
  proximaEm: number
  expiraEm: number
  criadoEm: number
  disparouEm: number | null
}
export * from './time'
export * from './timeClaudeCode'
