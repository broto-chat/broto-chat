export function escreveWav(amostras: Float32Array, taxa: number): Uint8Array {
  const dados = amostras.length * 2
  const wav = new Uint8Array(44 + dados)
  const v = new DataView(wav.buffer)
  const texto = (i: number, t: string) => {
    for (let k = 0; k < t.length; k++) wav[i + k] = t.charCodeAt(k)
  }
  texto(0, 'RIFF')
  v.setUint32(4, 36 + dados, true)
  texto(8, 'WAVE')
  texto(12, 'fmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, 1, true)
  v.setUint32(24, taxa, true)
  v.setUint32(28, taxa * 2, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  texto(36, 'data')
  v.setUint32(40, dados, true)
  for (let i = 0; i < amostras.length; i++) {
    const a = Math.max(-1, Math.min(1, amostras[i] ?? 0))
    v.setInt16(44 + i * 2, a < 0 ? a * 32768 : a * 32767, true)
  }
  return wav
}
