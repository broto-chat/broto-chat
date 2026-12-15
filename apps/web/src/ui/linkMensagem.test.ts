import { describe, expect, test } from 'bun:test'
import { linkDaMensagem, mensagemDoLink, semMensagem } from './linkMensagem'

describe('link da mensagem', () => {
  test('monta o endereço com a conversa e a mensagem', () => {
    expect(linkDaMensagem('https://broto.exemplo', 'w1', 'c 2', 'm/3')).toBe(
      'https://broto.exemplo/w/w1/c/c%202?m=m%2F3',
    )
  })
  test('lê a mensagem do endereço', () => {
    expect(mensagemDoLink('?m=abc')).toBe('abc')
    expect(mensagemDoLink('?x=1&m=m%2F3')).toBe('m/3')
    expect(mensagemDoLink('')).toBeNull()
    expect(mensagemDoLink('?m=')).toBeNull()
  })
  test('tira só o ?m do endereço', () => {
    expect(semMensagem('/w/w1/c/c2', '?m=abc')).toBe('/w/w1/c/c2')
    expect(semMensagem('/w/w1/c/c2', '?x=1&m=abc')).toBe('/w/w1/c/c2?x=1')
  })
})
