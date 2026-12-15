import { corAgente } from '@broto/tokens'
import type { CSSProperties } from 'react'
import { iniciais } from './base'

const CORES = Object.keys(corAgente).filter((c) => !['gris', 'creme', 'encre', 'brun', 'ambre'].includes(c))

/** Cor fixa de cada workspace, tirada do id: o mesmo time tem sempre a mesma cor em todo lugar. */
export function corDoWorkspace(id: string): string {
  // FNV-1a: ids com o mesmo começo (gerados em sequência) ainda caem em cores diferentes
  let h = 0x811c9dc5
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0
  return corAgente[CORES[h % CORES.length] ?? 'ouro'] ?? '#f2c94c'
}

/**
 * O quadradinho do workspace: as iniciais do nome sobre a cor dele. A cor escolhida em Ajustes
 * (ADR 0066) vale; sem ela, a cor tirada do id.
 */
export function MarcaWorkspace({
  id,
  nome,
  cor: escolhida,
  tamanho = 28,
}: {
  id: string
  nome: string
  cor?: string | null | undefined
  tamanho?: number
}) {
  const cor = escolhida && /^#[0-9a-f]{6}$/i.test(escolhida) ? escolhida : corDoWorkspace(id)
  return (
    <span
      className="marca-workspace"
      aria-hidden="true"
      style={
        {
          '--cor-ws': cor,
          width: tamanho,
          height: tamanho,
          fontSize: Math.round(tamanho * 0.4),
        } as CSSProperties
      }
    >
      {iniciais(nome) || '?'}
    </span>
  )
}
