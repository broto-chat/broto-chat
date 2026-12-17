import type { Id } from './id'

export type TipoAchado = 'tarefa_parada' | 'tarefa_esquecida' | 'copia_pendente'

export type EstadoAchado = 'aberto' | 'cutucado' | 'perguntado' | 'adiado' | 'resolvido'

export type DecisaoZeladoria = 'continuar' | 'descontinuar' | 'depois'

export interface AchadoZeladoria {
  id: Id
  workspaceId: Id
  tipo: TipoAchado
  chave: string
  tarefaId: Id | null
  agenteId: Id | null
  pasta: string | null
  motivo: string
  pergunta: string | null
  estado: EstadoAchado
  decisao: DecisaoZeladoria | null
  ate: number | null
  criadoEm: number
  atualizadoEm: number
}

export const OPCOES_ZELADORIA: { texto: string; decisao: DecisaoZeladoria }[] = [
  { texto: 'Continuar', decisao: 'continuar' },
  { texto: 'Descontinuar', decisao: 'descontinuar' },
  { texto: 'Deixar para daqui a 2 semanas', decisao: 'depois' },
]

export function decisaoDaResposta(resposta: string): DecisaoZeladoria | null {
  const r = resposta.trim().toLowerCase()
  return OPCOES_ZELADORIA.find((o) => o.texto.toLowerCase() === r)?.decisao ?? null
}

export interface AjustesZeladoria {
  ligada: boolean
  agenteId: Id | null
}

export const ZELADORIA_PADRAO: AjustesZeladoria = { ligada: true, agenteId: null }

export const GRUPO_ZELADORIA = 'zeladoria'
