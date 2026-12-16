import { expect, test } from 'bun:test'
import { codificaWav, insereDitado } from './ditado'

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
