import { describe, expect, test } from 'bun:test'
import { createRef } from 'react'
import { renderToString } from 'react-dom/server'
import { alvoDe, assina, useEvento } from './evento'

function Tela() {
  useEvento('janela', 'keydown', () => {})
  useEvento('documento', 'pointerdown', () => {}, { captura: true, ligado: false })
  return <p>ok</p>
}

describe('assina', () => {
  test('ouve o evento e para de ouvir na limpeza', () => {
    const alvo = new EventTarget()
    let vezes = 0
    const para = assina(alvo, 'toque', () => vezes++)
    alvo.dispatchEvent(new Event('toque'))
    para()
    alvo.dispatchEvent(new Event('toque'))
    expect(vezes).toBe(1)
  })

  test('sem alvo não faz nada', () => {
    expect(() => assina(null, 'toque', () => {})()).not.toThrow()
  })
})

describe('alvoDe', () => {
  test('ref vazia não tem alvo', () => {
    expect(alvoDe(createRef<EventTarget>())).toBeNull()
  })

  test('ref com elemento devolve o elemento', () => {
    const alvo = new EventTarget()
    expect(alvoDe({ current: alvo })).toBe(alvo)
  })
})

describe('useEvento', () => {
  test('não toca no DOM durante o render', () => {
    expect(renderToString(<Tela />)).toContain('ok')
  })
})
