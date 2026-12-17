import type { Id } from './index'

/**
 * Uma reunião transcrita: o app de computador ouve o microfone (a pessoa) e o som do sistema (os
 * outros), cada pausa vira um trecho de texto e, no fim, a IA do workspace escreve o resumo a
 * partir das notas da pessoa e da transcrição. É só de quem gravou.
 */
export type EstadoReuniao = 'gravando' | 'resumindo' | 'pronta' | 'falhou'

/** Quem falou num trecho: o microfone é a pessoa; o som do sistema, os outros da chamada. */
export type LadoDaFala = 'eu' | 'outros'

/** O evento da agenda de onde a reunião veio, quando veio de um. */
export interface EventoDaReuniao {
  id: string
  provedor: 'google'
  /** endereço da chamada (Meet, Zoom, Teams), quando o evento tem */
  link: string | null
  participantes: { nome: string | null; email: string }[]
  /** a série do evento repetido (a daily de toda manhã): o formato das notas vale para todas */
  serie?: string | null
}

export interface Reuniao {
  id: Id
  workspaceId: Id
  pessoaId: Id
  titulo: string
  inicio: number
  fim: number | null
  estado: EstadoReuniao
  /** o que a pessoa escreveu durante a reunião, em markdown */
  notas: string
  /** o que já estava nas notas quando a gravação começou (o resumo de antes, a pauta) */
  notasInicio: string
  /** a série do evento repetido, quando a reunião veio de um */
  serie: string | null
  /** o resumo da IA, em markdown; a pessoa pode editar */
  resumo: string | null
  /** o formato do resumo */
  modelo: ModeloReuniao
  erro: string | null
  evento: EventoDaReuniao | null
  criadaEm: number
}

export interface TrechoReuniao {
  id: Id
  reuniaoId: Id
  quem: LadoDaFala
  /** contados desde o começo da gravação */
  inicioMs: number
  fimMs: number
  texto: string
}

/**
 * Os trechos das reuniões: no mínimo 3 s (palavra solta perde o contexto e o motor de voz erra
 * mais), mirando 20 s, no máximo 25 s. Cortados nas pausas naturais, cada vez mais curtas conforme
 * o trecho cresce.
 */
export const TRECHO_REUNIAO_MINIMO_MS = 3000
export const TRECHO_REUNIAO_ALVO_MS = 20_000
export const TRECHO_REUNIAO_MAXIMO_MS = 25_000
/** Reunião mais longa que isso para de gravar sozinha. */
export const REUNIAO_MAXIMA_MS = 4 * 60 * 60_000

/** Um evento da agenda da pessoa, como o broto mostra e segue. */
export interface EventoAgenda {
  id: string
  titulo: string
  inicio: number
  fim: number
  diaInteiro: boolean
  /** endereço da chamada (Meet, Zoom, Teams), quando o evento tem */
  link: string | null
  participantes: { nome: string | null; email: string }[]
  /** a pessoa recusou o convite: o broto não avisa */
  recusado: boolean
  /** a reunião gravada a partir deste evento, se já tem */
  reuniaoId: string | null
  /** a série do evento repetido (Google: recurringEventId) */
  serie?: string | null
}

export interface SituacaoAgenda {
  /** se este servidor tem o app do Google configurado (GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET) */
  disponivel: boolean
  conectada: boolean
  email: string | null
  /** os eventos de hoje e das próximas 24 horas */
  eventos: EventoAgenda[]
  /** a agenda não respondeu (chave revogada, rede) */
  erro: string | null
}

/** Quanto antes do começo o broto avisa que a reunião vai começar. */
export const AVISO_REUNIAO_ANTES_MS = 5 * 60_000

/** O formato do resumo: cada modelo pede seções diferentes à IA. */
export type ModeloReuniao = 'geral' | 'daily' | 'um-a-um' | 'cliente' | 'entrevista' | 'planejamento'

export const MODELOS_REUNIAO: { id: ModeloReuniao; nome: string; secoes: string }[] = [
  {
    id: 'geral',
    nome: 'Geral',
    secoes:
      'um "### " para cada assunto discutido; "### Decisões", só se houve alguma; "### Próximos passos"',
  },
  {
    id: 'daily',
    nome: 'Daily',
    secoes:
      'um "### " por pessoa que falou, com o que fez, o que vai fazer e o que a bloqueia; "### Bloqueios" juntando os que precisam de ajuda; "### Próximos passos"',
  },
  {
    id: 'um-a-um',
    nome: '1:1',
    secoes:
      '"### Como está", com o clima e o que preocupa; um "### " para cada assunto; "### Feedback", nos dois sentidos, só se houve; "### Combinados"',
  },
  {
    id: 'cliente',
    nome: 'Conversa com cliente',
    secoes:
      '"### Contexto do cliente"; "### Dores e necessidades"; "### Objeções e dúvidas"; "### Interesse e orçamento", só o que foi dito; "### Próximos passos"',
  },
  {
    id: 'entrevista',
    nome: 'Entrevista',
    secoes:
      '"### Sobre a pessoa", com a trajetória que ela contou; "### Pontos fortes"; "### Pontos de atenção"; "### Perguntas dela"; "### Próximos passos"',
  },
  {
    id: 'planejamento',
    nome: 'Planejamento',
    secoes:
      '"### Objetivo"; "### Opções discutidas"; "### Decisões"; "### Riscos", só se apareceram; "### Próximos passos", com responsável e prazo',
  },
]

/** Uma pergunta feita sobre reuniões, e a resposta da IA, em markdown. */
export interface PerguntaReuniao {
  pergunta: string
  resposta: string
}

/** O áudio de um trecho, guardado antes de virar texto (o arquivo fica na pasta de dados). */
export interface AudioDeReuniao {
  id: Id
  reuniaoId: Id
  quem: LadoDaFala
  inicioMs: number
  fimMs: number
  /** o tipo do arquivo (audio/wav) */
  tipo: string
  /** pendente: ainda não virou texto; feito: virou; vazio: não tinha fala; falhou: desistiu */
  estado: 'pendente' | 'feito' | 'vazio' | 'falhou'
  tentativas: number
  erro: string | null
  criadoEm: number
}

/** Tentativas de transcrever um trecho antes de desistir dele. */
export const TENTATIVAS_DO_TRECHO = 6
/** Quantos dias o áudio de uma reunião fica guardado depois que ela termina. */
export const DIAS_DO_AUDIO_DA_REUNIAO = 30

/** Um próximo passo das notas, como dado: quem faz, até quando, se já foi, e a tarefa que virou. */
export interface AcaoDeReuniao {
  id: Id
  reuniaoId: Id
  texto: string
  dono: string | null
  prazo: string | null
  feita: boolean
  /** a tarefa do quadro que esta ação virou (os agentes veem o quadro) */
  tarefaId: Id | null
  criadaEm: number
}

/** Uma versão das notas da IA num formato: trocar o formato não perde a anterior. */
export interface ResumoDeReuniao {
  id: Id
  modelo: ModeloReuniao
  texto: string
  criadoEm: number
}

/** O resumo de antes da reunião: uma frase e até três pontos, das reuniões anteriores. */
export interface ResumoAntes {
  abertura: string
  pontos: string[]
  /** as reuniões de onde veio */
  de: { id: Id; titulo: string; inicio: number }[]
}
