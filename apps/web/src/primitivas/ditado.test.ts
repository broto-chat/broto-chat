import { expect, test } from 'bun:test'
import { codificaWav, Fatiador, insereDitado, juntaDitos, pausaParaFechar, Reamostrador } from './ditado'

test('o WAV do ditado é PCM de 16 bits, mono, com as amostras limitadas', () => {
  const wav = codificaWav(new Float32Array([0, 0.5, -1, 2]), 16000)
  const v = new DataView(wav.buffer)
  const tag = (i: number) => String.fromCharCode(...wav.slice(i, i + 4))
  expect([tag(0), tag(8), tag(12), tag(36)]).toEqual(['RIFF', 'WAVE', 'fmt ', 'data'])
  expect(v.getUint16(20, true)).toBe(1)
  expect(v.getUint16(22, true)).toBe(1)
  expect(v.getUint32(24, true)).toBe(16000)
  expect(v.getUint16(34, true)).toBe(16)
  expect(v.getUint32(40, true)).toBe(8)
  expect([0, 1, 2, 3].map((i) => v.getInt16(44 + i * 2, true))).toEqual([0, 16383, -32768, 32767])
})

test('o ditado entra onde está o cursor, com os espaços certos', () => {
  expect(insereDitado('', ' revisa o PR ')).toEqual({ texto: 'revisa o PR', cursor: 11 })
  expect(insereDitado('@Teo', 'revisa o PR')).toEqual({ texto: '@Teo revisa o PR', cursor: 16 })
  expect(insereDitado('Oi  tudo bem', 'Teo,', 3)).toEqual({ texto: 'Oi Teo, tudo bem', cursor: 7 })
  expect(insereDitado('Oi, beleza?', 'Teo', 2)).toEqual({ texto: 'Oi Teo, beleza?', cursor: 6 })
  // o selecionado sai e o ditado entra no lugar
  expect(insereDitado('manda o arquivo velho hoje', 'novo', 16, 21).texto).toBe('manda o arquivo novo hoje')
  expect(insereDitado('fica igual', '   ')).toEqual({ texto: 'fica igual', cursor: 10 })
})

/** Som de teste: fala é uma senoide alta, silêncio um chiado baixo. */
const som = (partes: [tipo: 'fala' | 'quieto', ms: number][], taxa = 16000) => {
  const n = partes.reduce((s, [, ms]) => s + (ms * taxa) / 1000, 0)
  const x = new Float32Array(n)
  let i = 0
  for (const [tipo, ms] of partes)
    for (let k = 0; k < (ms * taxa) / 1000; k++, i++)
      x[i] = tipo === 'fala' ? 0.3 * Math.sin((2 * Math.PI * 220 * i) / taxa) : 0.001 * Math.sin(i * 1.7)
  return x
}
const ms = (t: Float32Array) => Math.round((t.length / 16000) * 1000)

test('o fatiador fecha um trecho em cada pausa e ignora o silêncio', () => {
  const f = new Fatiador()
  const x = som([
    ['quieto', 2000],
    ['fala', 1500],
    ['quieto', 1000],
    ['fala', 900],
    ['quieto', 3000],
  ])
  // em pedaços do tamanho que o navegador entrega
  const trechos: Float32Array[] = []
  for (let i = 0; i < x.length; i += 2048) trechos.push(...f.empurra(x.subarray(i, i + 2048)))
  expect(trechos).toHaveLength(2)
  // cada um com a fala, um pouco antes e um respiro depois; nada dos 2 s de silêncio do começo
  expect(ms(trechos[0] as Float32Array)).toBeGreaterThanOrEqual(1500)
  expect(ms(trechos[0] as Float32Array)).toBeLessThan(2100)
  expect(ms(trechos[1] as Float32Array)).toBeGreaterThanOrEqual(900)
  expect(ms(trechos[1] as Float32Array)).toBeLessThan(1500)
  expect(f.aberto()).toBeNull()
  expect(f.fecha()).toBeNull()
})

test('o fatiador diz onde cada trecho caiu na gravação', () => {
  const f = new Fatiador()
  const x = som([
    ['quieto', 2000],
    ['fala', 1500],
    ['quieto', 1000],
    ['fala', 800],
    ['quieto', 3000],
    ['fala', 500],
  ])
  const onde: number[] = []
  for (let i = 0; i < x.length; i += 2048)
    for (const t of f.empurraComPosicao(x.subarray(i, i + 2048))) onde.push((t.inicio / 16000) * 1000)
  const fim = f.fechaComPosicao()
  if (fim) onde.push((fim.inicio / 16000) * 1000)
  // cada um começa um pouco antes da fala (os 300 ms de antes): aos 2 s, 4,5 s e 8,3 s
  expect(onde).toHaveLength(3)
  for (const [i, fala] of [2000, 4500, 8300].entries()) {
    expect(onde[i]).toBeGreaterThanOrEqual(fala - 330)
    expect(onde[i]).toBeLessThanOrEqual(fala)
  }
})

test('o fatiador mostra o trecho em andamento e entrega o resto ao fechar', () => {
  const f = new Fatiador()
  expect(f.empurra(som([['quieto', 500]]))).toEqual([])
  expect(f.aberto()).toBeNull()
  expect(f.empurra(som([['fala', 1200]]))).toEqual([])
  expect(ms(f.aberto() as Float32Array)).toBeGreaterThanOrEqual(1200)
  expect(ms(f.fecha() as Float32Array)).toBeGreaterThanOrEqual(1200)
  expect(f.aberto()).toBeNull()
})

test('fala sem pausa é cortada no ponto mais quieto, sem perder nada', () => {
  const f = new Fatiador({ maximoMs: 6000 })
  const x = som([
    ['fala', 3000],
    ['quieto', 300],
    ['fala', 4000],
  ])
  const trechos = f.empurra(x)
  expect(trechos).toHaveLength(1)
  // o corte cai na respiração curta, entre 3 e 3,3 s
  expect(ms(trechos[0] as Float32Array)).toBeGreaterThanOrEqual(3000)
  expect(ms(trechos[0] as Float32Array)).toBeLessThanOrEqual(3300)
  const resto = f.fecha() as Float32Array
  expect((trechos[0]?.length ?? 0) + resto.length).toBe(x.length - (x.length % 480))
})

test('um estalo solto não abre trecho', () => {
  const f = new Fatiador()
  expect(
    f.empurra(
      som([
        ['quieto', 600],
        ['fala', 30],
        ['quieto', 2000],
      ]),
    ),
  ).toEqual([])
  expect(f.fecha()).toBeNull()
})

test('o reamostrador leva 48 kHz para 16 kHz aos pedaços, sem perder amostra', () => {
  const r = new Reamostrador(48000)
  const x = som([['fala', 1000]], 48000)
  let n = 0
  for (let i = 0; i < x.length; i += 1000) n += r.empurra(x.subarray(i, i + 1000)).length
  expect(n).toBe(16000)
  // 44,1 kHz não divide certo, e mesmo assim dá a conta
  const r2 = new Reamostrador(44100)
  let n2 = 0
  for (let i = 0; i < 44100; i += 4096) n2 += r2.empurra(new Float32Array(Math.min(4096, 44100 - i))).length
  expect(Math.abs(n2 - 16000)).toBeLessThanOrEqual(1)
  expect(juntaDitos([' Bom dia ', '', 'tudo bem?'])).toBe('Bom dia tudo bem?')
})

test('corte adaptativo das reuniões: falas curtas com pausa curta ficam juntas; pausa longa fecha', () => {
  const f = new Fatiador({ pausaMs: 600, minimoMs: 3000, alvoMs: 20_000, maximoMs: 25_000 })
  const x = som([
    ['fala', 1000],
    ['quieto', 700],
    ['fala', 1200],
    ['quieto', 800],
    ['fala', 1500],
    ['quieto', 3000],
  ])
  const trechos: Float32Array[] = []
  for (let i = 0; i < x.length; i += 2048) trechos.push(...f.empurra(x.subarray(i, i + 2048)))
  // as três falas viram um trecho só (contexto para o motor de voz), fechado pela pausa longa
  expect(trechos).toHaveLength(1)
  expect(ms(trechos[0] as Float32Array)).toBeGreaterThanOrEqual(5000)
})

test('a pausa exigida cai conforme o trecho cresce', () => {
  // 600 ms = 20 quadros de 30 ms; mínimo 100 quadros (3 s), alvo 667 (20 s)
  expect(pausaParaFechar(50, 20, 100, 667)).toBe(60)
  expect(pausaParaFechar(100, 20, 100, 667)).toBe(40)
  expect(pausaParaFechar(667, 20, 100, 667)).toBe(10)
  expect(pausaParaFechar(50, 20, 0, 0)).toBe(20)
})
