import { expect, test } from 'bun:test'
import { acentoDoTema } from '@broto/tokens'
import { cssDoAcento } from './acentoWorkspace'

test('sem cor não há CSS; com cor, os três seletores do tema', () => {
  expect(cssDoAcento(null)).toBe('')
  const css = cssDoAcento('#7c5cff')
  expect(css).toContain(
    `:root, [data-tema="escuro"] { --acento: ${acentoDoTema('#7c5cff', 'escuro').acento};`,
  )
  expect(css).toContain(`[data-tema="claro"] { --acento: ${acentoDoTema('#7c5cff', 'claro').acento};`)
  expect(css).toContain(':root:not([data-tema])')
})
