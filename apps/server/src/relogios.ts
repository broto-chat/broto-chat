type Relogio = ReturnType<typeof setTimeout>

export interface Relogios {
  aCada: (f: () => void, ms: number) => void
  depois: (f: () => void, ms: number) => void
  para: () => void
}

export function criaRelogios(): Relogios {
  const intervalos = new Set<Relogio>()
  const esperas = new Set<Relogio>()
  let parado = false
  return {
    aCada(f, ms) {
      if (parado) return
      const t = setInterval(f, ms)
      t.unref?.()
      intervalos.add(t)
    },
    depois(f, ms) {
      if (parado) return
      const t = setTimeout(() => {
        esperas.delete(t)
        f()
      }, ms)
      t.unref?.()
      esperas.add(t)
    },
    para() {
      parado = true
      for (const t of intervalos) clearInterval(t)
      for (const t of esperas) clearTimeout(t)
      intervalos.clear()
      esperas.clear()
    },
  }
}

export interface Encerravel {
  encerra: () => unknown
}

export async function encerraTudo(relogios: Relogios, partes: readonly Encerravel[]) {
  relogios.para()
  await Promise.all(partes.map((p) => p.encerra()))
}
