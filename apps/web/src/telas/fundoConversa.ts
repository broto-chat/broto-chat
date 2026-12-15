/**
 * Fundo das conversas (ADR 0070): escolha de cada pessoa, guardada neste navegador, por
 * workspace. Um fundo para todas e, se quiser, um próprio por conversa, que vence.
 */
export type Fundo = 'nenhum' | 'pontos' | 'brotos' | 'ceu' | 'cor'
export const FUNDOS: { id: Fundo; nome: string }[] = [
  { id: 'nenhum', nome: 'Nenhum' },
  { id: 'pontos', nome: 'Pontos' },
  { id: 'brotos', nome: 'Brotos' },
  { id: 'ceu', nome: 'Céu' },
  { id: 'cor', nome: 'Cor' },
]
const VALIDOS = new Set<string>(FUNDOS.map((f) => f.id))

export interface PrefsFundo {
  todas: Fundo
  conversas: Record<string, Fundo>
}
export const SEM_FUNDO: PrefsFundo = { todas: 'nenhum', conversas: {} }

/** Lê o que está guardado; o que não for um fundo conhecido vira nenhum. */
export function lePrefs(bruto: string | null): PrefsFundo {
  try {
    const p = JSON.parse(bruto ?? 'null') as Partial<PrefsFundo> | null
    if (!p || typeof p !== 'object') return SEM_FUNDO
    const conversas: Record<string, Fundo> = {}
    for (const [k, v] of Object.entries(p.conversas ?? {})) if (VALIDOS.has(v)) conversas[k] = v as Fundo
    return { todas: VALIDOS.has(p.todas as string) ? (p.todas as Fundo) : 'nenhum', conversas }
  } catch {
    return SEM_FUNDO
  }
}

/** O fundo de uma conversa: o dela, se tiver; senão o de todas. */
export const fundoDe = (p: PrefsFundo, conversaId: string): Fundo => p.conversas[conversaId] ?? p.todas

/** Muda o de todas (e tira o próprio desta conversa) ou só o desta conversa. */
export function mudaFundo(p: PrefsFundo, escopo: 'todas' | 'esta', conversaId: string, f: Fundo): PrefsFundo {
  if (escopo === 'esta') return { ...p, conversas: { ...p.conversas, [conversaId]: f } }
  const { [conversaId]: _, ...resto } = p.conversas
  return { todas: f, conversas: resto }
}

/** Esta conversa tem um fundo só dela. */
export const temProprio = (p: PrefsFundo, conversaId: string) => conversaId in p.conversas
