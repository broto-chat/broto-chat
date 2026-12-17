import { describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import {
  chaveDoValor,
  proxyDasAcoes,
  useAcoesNaJanela,
  useMandaParaOApp,
  useMudancasDoComputador,
  useRelataVoltaDaAtualizacao,
} from './ponte'

let mandados = 0
function Tela() {
  useMandaParaOApp(3, () => mandados++)
  useAcoesNaJanela('__teste', { abrir: () => {} })
  useMudancasDoComputador({ ouve: () => () => {} }, () => mandados++)
  useRelataVoltaDaAtualizacao(true, () => mandados++, [])
  return <p>ok</p>
}

describe('chaveDoValor', () => {
  test('mesmo conteúdo, mesma chave', () => {
    expect(chaveDoValor({ a: 1, b: [2] })).toBe(chaveDoValor({ a: 1, b: [2] }))
    expect(chaveDoValor({ a: 1 })).not.toBe(chaveDoValor({ a: 2 }))
    expect(chaveDoValor(undefined)).toBe('undefined')
  })
})

describe('proxyDasAcoes', () => {
  test('chama sempre a ação mais nova', () => {
    let atual: Record<string, () => string> = { abrir: () => 'velha' }
    const p = proxyDasAcoes(() => atual, ['abrir'])
    atual = { abrir: () => 'nova' }
    expect((p.abrir as () => string)()).toBe('nova')
  })

  test('sem ações, não quebra', () => {
    const p = proxyDasAcoes(() => null, ['abrir'])
    expect((p.abrir as () => unknown)()).toBeUndefined()
  })
})

describe('ganchos da ponte', () => {
  test('nada vai ao app durante o render', () => {
    expect(renderToString(<Tela />)).toContain('ok')
    expect(mandados).toBe(0)
  })
})
