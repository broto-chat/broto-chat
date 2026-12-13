import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'

const guardado = new Map<string, string>()
// @ts-expect-error armazenamento mínimo para os testes (sem DOM)
globalThis.localStorage = {
  getItem: (k: string) => guardado.get(k) ?? null,
  setItem: (k: string, v: string) => void guardado.set(k, v),
  removeItem: (k: string) => void guardado.delete(k),
}

let resposta: () => Promise<unknown> = async () => ({})
mock.module('../api', () => ({
  api: { brotoPrefs: () => resposta(), salvaBrotoPrefs: () => resposta() },
}))

const m = await import('./prefsBroto')

beforeEach(() => {
  guardado.clear()
  m.recebePrefs({})
})
afterEach(() => {
  resposta = async () => ({})
})

describe('preferências do Broto (broto:prefs:v1)', () => {
  test('o que o servidor manda vira a preferência e fica guardado neste aparelho', () => {
    m.recebePrefs({ tamanho: 'grande', chapeu: 'cartola', reacoes: 'poucas' })
    expect(m.prefsBroto()).toMatchObject({ tamanho: 'grande', chapeu: 'cartola', reacoes: 'poucas' })
    expect(JSON.parse(guardado.get(m.CHAVE_PREFS) ?? '{}').chapeu).toBe('cartola')
  })

  test('id que o catálogo não conhece cai no padrão', () => {
    m.recebePrefs({ chapeu: 'coelho', cor: '#12345', rosto: 'nao-existe' })
    expect(m.prefsBroto()).toMatchObject({ chapeu: 'nenhum', cor: 'padrao', rosto: 'padrao' })
  })

  test('cor em #rrggbb sobrevive ao normalizar e ao PUT seguinte', async () => {
    m.recebePrefs({ cor: '#A1b2C3' })
    expect(m.prefsBroto().cor).toBe('#A1b2C3')
    let enviado: { cor?: string } = {}
    const api = (await import('../api')).api as unknown as {
      salvaBrotoPrefs: (p: unknown) => Promise<unknown>
    }
    const antigo = api.salvaBrotoPrefs
    api.salvaBrotoPrefs = async (p) => {
      enviado = p as { cor?: string }
      return { prefs: p }
    }
    await m.salvaPrefsBroto({ chapeu: 'gorro' })
    api.salvaBrotoPrefs = antigo
    expect(enviado.cor).toBe('#A1b2C3')
    expect(m.prefsBroto().cor).toBe('#A1b2C3')
  })

  test('dois PUTs seguidos: a resposta antiga que chega depois não desfaz a escolha nova', async () => {
    const api = (await import('../api')).api as unknown as {
      salvaBrotoPrefs: (p: unknown) => Promise<unknown>
    }
    const antigo = api.salvaBrotoPrefs
    const soltas: Array<() => void> = []
    api.salvaBrotoPrefs = (p) => new Promise((ok) => soltas.push(() => ok({ prefs: p })))
    const a = m.salvaPrefsBroto({ chapeu: 'gorro' })
    const b = m.salvaPrefsBroto({ chapeu: 'cartola' })
    soltas[1]?.()
    await b
    soltas[0]?.()
    await a
    api.salvaBrotoPrefs = antigo
    expect(m.prefsBroto().chapeu).toBe('cartola')
  })

  test('salvar vale na hora; se o servidor recusar volta ao que era', async () => {
    resposta = async () => {
      throw new Error('400')
    }
    await expect(m.salvaPrefsBroto({ chapeu: 'festa' })).rejects.toThrow()
    expect(m.prefsBroto().chapeu).toBe('nenhum')
  })

  test('salvar guarda o que o servidor devolveu', async () => {
    resposta = async () => ({ prefs: { ...m.prefsBroto(), chapeu: 'gorro', olhosSeguem: false } })
    await m.salvaPrefsBroto({ chapeu: 'gorro', olhosSeguem: false })
    expect(m.prefsBroto()).toMatchObject({ chapeu: 'gorro', olhosSeguem: false })
  })

  test('sem rede, carregar deixa a cópia local', async () => {
    m.recebePrefs({ chapeu: 'palha' })
    resposta = async () => {
      throw new Error('sem rede')
    }
    await m.carregaPrefsBroto()
    expect(m.prefsBroto().chapeu).toBe('palha')
  })

  test('humor: pedido, erro e terminou usam as poses novas; poucas e nenhuma ficam com o que já era', () => {
    expect(m.poseDoEstado('esperando', 'todas')).toBe('arregalado')
    expect(m.poseDoEstado('falhou', 'todas')).toBe('achatado')
    expect(m.poseDoEstado('respondeu', 'todas')).toBe('feliz')
    expect(m.poseDoEstado('respondeu', 'poucas')).toBe('respondeu')
    expect(m.poseDoEstado('esperando', 'poucas')).toBe('arregalado')
    expect(m.poseDoEstado('esperando', 'nenhuma')).toBe('esperando')
    expect(m.poseDoEstado('dormindo', 'todas')).toBe('dormindo')
    expect(m.poseDoEstado('parado', 'todas')).toBe('idle')
  })

  test('filtro de gestos: poucas deixa só pedido e erro; nenhuma cala tudo', () => {
    expect(m.gestoPermitido('pulinho', 'todas')).toBe(true)
    expect(m.gestoPermitido('pulinho', 'poucas')).toBe(false)
    expect(m.gestoPermitido('ops', 'poucas')).toBe(true)
    expect(m.gestoPermitido('espera-resposta', 'nenhuma')).toBe(false)
  })

  test('cumprimenta só a primeira vez do dia', () => {
    const dia = new Date(2026, 11, 12, 9)
    expect(m.cumprimentaHoje(dia)).toBe(true)
    expect(m.cumprimentaHoje(new Date(2026, 11, 12, 18))).toBe(false)
    expect(m.cumprimentaHoje(new Date(2026, 11, 13, 9))).toBe(true)
  })
})
