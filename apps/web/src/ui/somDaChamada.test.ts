import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { situacaoDoSom } from './gravaReuniao'

type Faixa = { kind: string; readyState: string; enabled: boolean; parou: boolean; stop: () => void }
const faixa = (kind: string, readyState = 'live'): Faixa => {
  const f: Faixa = { kind, readyState, enabled: true, parou: false, stop: () => {} }
  f.stop = () => {
    f.parou = true
  }
  return f
}
class FluxoFalso {
  constructor(readonly faixas: Faixa[] = []) {}
  getAudioTracks = () => this.faixas.filter((f) => f.kind === 'audio')
  getVideoTracks = () => this.faixas.filter((f) => f.kind === 'video')
  getTracks = () => this.faixas
}
const original = (globalThis as { MediaStream?: unknown }).MediaStream
beforeAll(() => {
  ;(globalThis as { MediaStream?: unknown }).MediaStream = FluxoFalso
})
afterAll(() => {
  ;(globalThis as { MediaStream?: unknown }).MediaStream = original
})
const fluxo = (...f: Faixa[]) => new FluxoFalso(f) as unknown as MediaStream

describe('situacaoDoSom', () => {
  test('áudio vivo: ouvindo, com o vídeo desligado mas vivo', () => {
    const v = faixa('video')
    const r = situacaoDoSom(fluxo(faixa('audio'), v), true)
    expect(r.situacao).toBe('ouvindo')
    expect(v.enabled).toBe(false)
    expect(v.parou).toBe(false)
    expect(r.stream?.getTracks()).toHaveLength(2)
  })
  test('no Mac sem permissão a faixa chega encerrada: sem permissão, e solta tudo', () => {
    const v = faixa('video')
    const r = situacaoDoSom(fluxo(faixa('audio', 'ended'), v), true)
    expect(r).toEqual({ stream: null, situacao: 'recusado' })
    expect(v.parou).toBe(true)
  })
  test('no navegador, tela escolhida sem áudio: sem som', () => {
    expect(situacaoDoSom(fluxo(faixa('video')), false).situacao).toBe('sem-som')
  })
})
