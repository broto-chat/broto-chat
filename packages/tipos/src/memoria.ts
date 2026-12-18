import type { Id } from './id'

export interface Memoria {
  id: Id
  workspaceId: Id
  agenteId: Id
  texto: string
  origem: 'agente' | 'pessoa'
  estado: 'ativa' | 'sugerida'
  criadoEm: number
}

export interface Habilidade {
  id: Id
  workspaceId: Id
  agenteId: Id | null
  nome: string
  titulo: string
  descricao: string
  instrucao: string
  estado?: 'proposta' | 'ativa'
  versao?: number
  usos: number
  criadoEm: number
  atualizadoEm: number
}

export interface PaginaWiki {
  id: Id
  workspaceId: Id
  slug: string
  titulo: string
  corpo: string
  tipo: string
  resumo: string
  tags: string[]
  setorId: Id | null
  estado: 'ativa' | 'sugerida' | 'arquivada'
  revisadaEm: number
  proposta: PropostaNota | null
  autorTipo: 'pessoa' | 'agente'
  autorId: Id | null
  editorTipo: 'pessoa' | 'agente'
  editorId: Id | null
  fixada: boolean
  sempre: boolean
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
