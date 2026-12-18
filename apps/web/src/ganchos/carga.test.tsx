import { describe, expect, test } from 'bun:test'
import type { Aviso } from '@broto/tipos'
import { renderToString } from 'react-dom/server'
import { comecaCarga, ouveMudancas, useCarrega } from './carga'

let buscas = 0
function Tela() {
  useCarrega(() => buscas++, ['ws'], { aviso: () => true, aCada: 1000 })
  return <p>ok</p>
}

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms))

describe('comecaCarga', () => {
  test('busca na hora e de novo a cada aviso', () => {
    let vezes = 0
    let avisa = () => {}
    const para = comecaCarga(() => vezes++, {
      ouve: (r) => {
        avisa = r
        return () => {
          avisa = () => {}
        }
      },
    })
    avisa()
    expect(vezes).toBe(2)
    para()
    avisa()
    expect(vezes).toBe(2)
  })

  test('vivo vira falso depois da limpeza', () => {
    let vivo = () => true
    const para = comecaCarga((v) => {
      vivo = v
    })
    expect(vivo()).toBe(true)
    para()
    expect(vivo()).toBe(false)
  })

  test('com espera, só busca depois do tempo e a limpeza cancela', async () => {
    let vezes = 0
    const para = comecaCarga(() => vezes++, { espera: 15 })
    expect(vezes).toBe(0)
    await espera(30)
    expect(vezes).toBe(1)
    para()
    let outra = 0
    comecaCarga(() => outra++, { espera: 15 })()
    await espera(30)
    expect(outra).toBe(0)
  })

  test('aCada repete até a limpeza', async () => {
    let vezes = 0
    const para = comecaCarga(() => vezes++, { aCada: 10 })
    await espera(35)
    para()
    const ate = vezes
    expect(ate).toBeGreaterThanOrEqual(3)
    await espera(25)
    expect(vezes).toBe(ate)
  })
})

describe('useCarrega', () => {
  test('não busca durante o render', () => {
    expect(renderToString(<Tela />)).toContain('ok')
    expect(buscas).toBe(0)
  })
})

describe('ouveMudancas', () => {
  const ouvinte = <T,>() => {
    const fs = new Set<(x: T) => void>()
    return {
      ouve: (f: (x: T) => void) => {
        fs.add(f)
        return () => {
          fs.delete(f)
        }
      },
      dispara: (x: T) => {
        for (const f of fs) f(x)
      },
      quantos: () => fs.size,
    }
  }

  test('busca de novo no aviso que interessa e na recarga do tempo real', () => {
    const avisos = ouvinte<Aviso>()
    const recargas = ouvinte<unknown>()
    let vezes = 0
    const para = ouveMudancas((a) => a.tipo === 'entrega', { avisos: avisos.ouve, recargas: recargas.ouve })(
      () => vezes++,
    )
    avisos.dispara({ tipo: 'contas_ia' } as Aviso)
    expect(vezes).toBe(0)
    avisos.dispara({ tipo: 'entrega' } as Aviso)
    recargas.dispara('reaberta')
    expect(vezes).toBe(2)
    para()
    expect(avisos.quantos() + recargas.quantos()).toBe(0)
  })

  test('sem aviso, ainda relê quando o tempo real pede', () => {
    const avisos = ouvinte<Aviso>()
    const recargas = ouvinte<unknown>()
    let vezes = 0
    ouveMudancas(null, { avisos: avisos.ouve, recargas: recargas.ouve })(() => vezes++)
    expect(avisos.quantos()).toBe(0)
    recargas.dispara('outro-servidor')
    expect(vezes).toBe(1)
  })
})
