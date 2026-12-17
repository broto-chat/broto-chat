import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { silencioAntes, situacaoDoSom } from './gravaReuniao'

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
  test('áudio vivo: ouvindo, e o vídeo exigido sai na hora', () => {
    const v = faixa('video')
    const r = situacaoDoSom(fluxo(faixa('audio'), v), true)
    expect(r.situacao).toBe('ouvindo')
    expect(v.parou).toBe(true)
    expect(r.stream?.getTracks()).toHaveLength(1)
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

describe('silencioAntes', () => {
  test('buraco da captura refeita vira silêncio; folga do relógio não', () => {
    // 16 kHz: 1 s recebido, bloco novo diz 3 s: 2 s de silêncio antes
    expect(silencioAntes(16_000, 3000)).toBe(32_000)
    expect(silencioAntes(16_000, 1050)).toBe(0)
    // bloco atrasado não volta no tempo
    expect(silencioAntes(16_000, 500)).toBe(0)
    // no máximo 10 min de uma vez
    expect(silencioAntes(0, 3_600_000)).toBe(16_000 * 600)
  })
})
