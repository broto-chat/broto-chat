import { describe, expect, test } from 'bun:test'
import { acentoDoTema, claro, contraste, coresDoWorkspace, escuro } from './index'

describe('acento do workspace (ADR 0066)', () => {
  test('sem cor, ou com o azul de sempre, o tema fica como está', () => {
    expect(acentoDoTema(null, 'claro')).toEqual({ acento: claro.acento, sobreAcento: claro.sobreAcento })
    expect(acentoDoTema('#1F6FE5', 'escuro')).toEqual({
      acento: escuro.acento,
      sobreAcento: escuro.sobreAcento,
    })
    expect(acentoDoTema('azul', 'escuro')).toEqual({ acento: escuro.acento, sobreAcento: escuro.sobreAcento })
  })

  test('toda cor, sugerida ou não, sai legível nos dois temas', () => {
    const cores = [
      ...coresDoWorkspace.map((c) => c.hex),
      '#ffff00',
      '#ffffff',
      '#000000',
      '#ff0000',
      '#00ffcc',
    ]
    for (const hex of cores.slice(1))
      for (const tema of ['claro', 'escuro'] as const) {
        const base = tema === 'claro' ? claro : escuro
        const { acento, sobreAcento } = acentoDoTema(hex, tema)
        expect(contraste(acento, base.fundo)).toBeGreaterThanOrEqual(4.5)
        expect(contraste(acento, base.superficie)).toBeGreaterThanOrEqual(4.5)
        expect(contraste(acento, sobreAcento)).toBeGreaterThanOrEqual(4.5)
      }
  })

  test('mexe só no necessário: cor que já passa fica igual', () => {
    expect(acentoDoTema('#4b5563', 'claro').acento).toBe('#4b5563')
    expect(acentoDoTema('#e8742a', 'escuro').acento).toBe('#e8742a')
  })
})
