import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { corDoWorkspace, MarcaWorkspace } from './MarcaWorkspace'

describe('marca do workspace', () => {
  test('a mesma cor para o mesmo id, e ids em sequência caem em cores diferentes', () => {
    expect(corDoWorkspace('0mxo1wtgtmmgx8g')).toBe(corDoWorkspace('0mxo1wtgtmmgx8g'))
    const cores = new Set(
      ['0mxo1wtgtmmgx8g', '0mxo2380nwhpfg7', '0mxo23tgfnf8ta5', '0mxo3a1b2c3d4e5'].map(corDoWorkspace),
    )
    expect(cores.size).toBeGreaterThanOrEqual(3)
  })

  test('mostra as iniciais e a cor', () => {
    const h = renderToStaticMarkup(<MarcaWorkspace id="x" nome="Estúdio Norte" />)
    expect(h).toContain('EN')
    expect(h).toContain('--cor-ws')
  })

  test('a cor escolhida para o workspace vale; inválida, volta à do id', () => {
    expect(renderToStaticMarkup(<MarcaWorkspace id="x" nome="A" cor="#7c5cff" />)).toContain(
      '--cor-ws:#7c5cff',
    )
    expect(renderToStaticMarkup(<MarcaWorkspace id="x" nome="A" cor="red" />)).toContain(
      `--cor-ws:${corDoWorkspace('x')}`,
    )
  })
})
