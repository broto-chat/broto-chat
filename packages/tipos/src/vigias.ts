import type { Id } from './id'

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
