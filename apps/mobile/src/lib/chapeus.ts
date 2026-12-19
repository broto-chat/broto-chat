import { useEffect, useState } from 'react'
import { leEstado } from './estado'

const fotosBaixadas = new Map<string, Promise<string[] | null>>()

function baixa(id: string): Promise<string[] | null> {
  const base = leEstado().cliente?.base
  if (!base) return Promise.resolve(null)
  const pedido = fetch(`${base}/chapeus/${encodeURIComponent(id)}.json`)
    .then((r) => (r.ok ? r.json() : null))
    .then((v: unknown) =>
      Array.isArray(v) && v.every((x) => typeof x === 'string') ? (v as string[]) : null,
    )
    .catch(() => null)
    .then((v) => {
      if (!v) fotosBaixadas.delete(id)
      return v
    })
  fotosBaixadas.set(id, pedido)
  return pedido
}

export function useFotosDoChapeu(id: string): string[] | null {
  const [lista, setLista] = useState<string[] | null>(null)
  useEffect(() => {
    if (id === 'nenhum') {
      setLista(null)
      return
    }
    let vivo = true
    void (fotosBaixadas.get(id) ?? baixa(id)).then((v) => {
      if (vivo) setLista(v)
    })
    return () => {
      vivo = false
    }
  }, [id])
  return lista
}
