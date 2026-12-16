/** Taxa que os modelos de voz leem: o áudio do ditado vai assim para o servidor. */
export const TAXA_DITADO = 16000

/** Amostras de -1 a 1 em WAV PCM de 16 bits, mono. */
export function codificaWav(amostras: Float32Array, taxa: number): Uint8Array<ArrayBuffer> {
  const dados = amostras.length * 2
  const v = new DataView(new ArrayBuffer(44 + dados))
  const tag = (i: number, t: string) => {
    for (let k = 0; k < 4; k++) v.setUint8(i + k, t.charCodeAt(k))
  }
  tag(0, 'RIFF')
  v.setUint32(4, 36 + dados, true)
  tag(8, 'WAVE')
  tag(12, 'fmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, 1, true)
  v.setUint32(24, taxa, true)
  v.setUint32(28, taxa * 2, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  tag(36, 'data')
  v.setUint32(40, dados, true)
  for (let i = 0; i < amostras.length; i++) {
    const x = Math.max(-1, Math.min(1, amostras[i] ?? 0))
    v.setInt16(44 + i * 2, x < 0 ? x * 32768 : x * 32767, true)
  }
  return new Uint8Array(v.buffer)
}

/** A gravação do navegador (WebM ou MP4) em WAV mono de 16 kHz, decodificada aqui mesmo. */
export async function paraWav(audio: Blob): Promise<Uint8Array<ArrayBuffer>> {
  const bruto = await audio.arrayBuffer()
  const decodificado = await new OfflineAudioContext(1, 1, TAXA_DITADO).decodeAudioData(bruto).catch(() => {
    throw new Error('Não deu para ler o áudio gravado. Grave de novo.')
  })
  // um contexto de um canal na taxa certa mistura e reamostra sozinho
  const ctx = new OfflineAudioContext(
    1,
    Math.max(1, Math.ceil(decodificado.duration * TAXA_DITADO)),
    TAXA_DITADO,
  )
  const fonte = ctx.createBufferSource()
  fonte.buffer = decodificado
  fonte.connect(ctx.destination)
  fonte.start()
  const r = await ctx.startRendering()
  return codificaWav(r.getChannelData(0), TAXA_DITADO)
}

/**
 * Põe o ditado onde está o cursor (ou no lugar do que está selecionado), com espaço dos dois lados
 * quando precisa. Devolve o texto novo e onde o cursor fica.
 */
export function insereDitado(
  texto: string,
  ditado: string,
  inicio = texto.length,
  fim = inicio,
): { texto: string; cursor: number } {
  const dito = ditado.trim()
  if (!dito) return { texto, cursor: fim }
  const antes = texto.slice(0, inicio)
  const depois = texto.slice(fim)
  const abre = antes && !/\s$/.test(antes) ? ' ' : ''
  const fecha = depois && !/^[\s.,;:!?)]/.test(depois) ? ' ' : ''
  const meio = `${abre}${dito}${fecha}`
  return { texto: `${antes}${meio}${depois}`, cursor: antes.length + meio.length }
}
