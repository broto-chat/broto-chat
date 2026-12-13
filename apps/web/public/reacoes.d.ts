// Tipos do reacoes.js (catálogo do broto-chat-mascot; ESM sem DOM, copiado também para o notch).
export const VERSAO: number
export const HUMORES: string[]
export interface ReacaoCatalogo {
  id: string
  nome: string
  pose: string
  expressao: string | null
  duracaoMs: number
  quadroParado: boolean
  importante: boolean
}
export const REACOES: Record<string, ReacaoCatalogo>
export const EVENTOS: Record<string, string>
export type FiltroReacoes = 'todas' | 'poucas' | 'nenhuma'
export function reacaoDoEvento(evento: string, filtro?: FiltroReacoes | string): ReacaoCatalogo | null
export function humorVencedor(ids: string[]): string | null
export const CHAPEUS: { id: string; nome: string; acessorio: string | null }[]
export const CHAPEU_CORES: { id: string; nome: string }[]
export const ROSTOS: { id: string; nome: string; expressao: string | null }[]
export const CORES: { id: string; nome: string; cor: string | null }[]
export const TAMANHOS: Record<'pequeno' | 'medio' | 'grande', number>
export const PREFS_PADRAO: import('@broto/tipos').BrotoPrefs
export function chapeuDaEstacao(data: Date): string
export function normalizaPrefs(p: unknown): import('@broto/tipos').BrotoPrefs
export function aparenciaDasPrefs(
  prefs: unknown,
  data?: Date,
): {
  acessorio: string
  chapeuCor: string
  expressao: string | null
  cor: string | null
  tamanho: number
  segue: boolean
}
