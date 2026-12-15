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

/** O quadradinho do workspace: as iniciais do nome sobre a cor dele. */
export function MarcaWorkspace({ id, nome, tamanho = 28 }: { id: string; nome: string; tamanho?: number }) {
  const cor = corDoWorkspace(id)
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
