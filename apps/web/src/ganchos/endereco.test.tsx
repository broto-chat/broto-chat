import { describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { caminhoDaHash, leVolta, useRotaPelaHash, useVoltaNoEndereco } from './endereco'

function Tela() {
  useVoltaNoEndereco(() => true)
  useRotaPelaHash('w1', true, () => {})
  return <p>ok</p>
}

describe('caminhoDaHash', () => {
  test('hash com caminho vira rota do workspace', () => {
    expect(caminhoDaHash('#/c/abc', 'w1')).toBe('/w/w1/c/abc')
    expect(caminhoDaHash('#/', 'w1')).toBe('/w/w1')
    expect(caminhoDaHash('#%2Fajustes', 'w1')).toBe('/w/w1/ajustes')
  })

  test('hash sem barra não é rota', () => {
    expect(caminhoDaHash('#bilhete=1', 'w1')).toBeNull()
    expect(caminhoDaHash('', 'w1')).toBeNull()
  })
})

describe('leVolta', () => {
  test('quem trata diz se o endereço fica limpo', () => {
    const busca = new URLSearchParams('agenda=ligada')
    expect(leVolta(({ busca: b }) => b.has('agenda'), { busca, hash: '' })).toBe(true)
    expect(leVolta(({ hash }) => Boolean(hash), { busca, hash: '' })).toBe(false)
  })
})

describe('ganchos do endereço', () => {
  test('não leem o endereço durante o render', () => {
    expect(renderToString(<Tela />)).toContain('ok')
  })
})
