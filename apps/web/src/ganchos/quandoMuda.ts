import { useState } from 'react'

export function mudou(antes: readonly unknown[] | null, agora: readonly unknown[]) {
  return !antes || antes.length !== agora.length || agora.some((v, i) => !Object.is(v, antes[i]))
}

export function useQuandoMuda(chaves: readonly unknown[], f: () => void) {
  const [vistas, setVistas] = useState<readonly unknown[] | null>(null)
  if (mudou(vistas, chaves)) {
    setVistas(chaves)
    f()
  }
}
