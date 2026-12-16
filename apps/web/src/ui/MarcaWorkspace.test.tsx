import { describe, expect, test } from 'bun:test'
import { simboloDoId } from '@broto/tipos'
import { renderToStaticMarkup } from 'react-dom/server'
import { MarcaWorkspace } from './MarcaWorkspace'

describe('marca do workspace', () => {
  test('a logo vem antes do símbolo', () => {
    const h = renderToStaticMarkup(
      <MarcaWorkspace id="x" simbolo="icone:estrela:bleu" logo="data:image/png;base64,abc" />,
    )
    expect(h).toContain('<img')
    expect(h).not.toContain('agente-bleu')
  })

  test('sem logo, o símbolo escolhido', () => {
    expect(renderToStaticMarkup(<MarcaWorkspace id="x" simbolo="icone:estrela:bleu" />)).toContain(
      '--cor-perfil:var(--agente-bleu)',
    )
  })

  test('sem símbolo, ou com o Broto, o tirado do id', () => {
    const doId = `--cor-perfil:var(--agente-${simboloDoId('x').cor})`
    expect(renderToStaticMarkup(<MarcaWorkspace id="x" />)).toContain(doId)
    expect(renderToStaticMarkup(<MarcaWorkspace id="x" simbolo="icone:mascote:ouro" />)).toContain(doId)
  })
})
