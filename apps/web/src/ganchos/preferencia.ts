import { useState } from 'react'

export function usePreferencia<T>(chave: string, inicial: T): [T, (v: T | ((x: T) => T)) => void] {
  const [v, setV] = useState<T>(() => {
    try {
      const s = localStorage.getItem(`broto:${chave}`)
      return s === null ? inicial : (JSON.parse(s) as T)
    } catch {
      return inicial
    }
  })
  const muda = (x: T | ((y: T) => T)) =>
    setV((atual) => {
      const novo = typeof x === 'function' ? (x as (y: T) => T)(atual) : x
      try {
        localStorage.setItem(`broto:${chave}`, JSON.stringify(novo))
      } catch {}
      return novo
    })
  return [v, muda]
}
