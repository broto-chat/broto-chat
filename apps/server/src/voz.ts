/**
 * Transcrição das mensagens de voz (ADR 0077), no formato da API da OpenAI
 * (`/audio/transcriptions`), que também é o do Groq e dos servidores Whisper locais.
 */
export interface MotorDeVoz {
  url: string
  chave: string
  modelo: string
}

/**
 * Qual motor usar: o próprio da voz (`VOZ_URL`, `VOZ_API_KEY`, `VOZ_MODELO`) ou, sem ele, a conta
 * compatível com OpenAI que o time já pôs. Sem nenhum, não transcreve.
 */
export function motorDeVoz(chave: (nome: string) => string | undefined): MotorDeVoz | null {
  const url = chave('VOZ_URL')?.trim()
  const k = chave('VOZ_API_KEY')?.trim()
  if (url || k)
    return {
      url: (url || 'https://api.openai.com/v1').replace(/\/+$/, ''),
      chave: k ?? '',
      modelo: chave('VOZ_MODELO')?.trim() || 'whisper-1',
    }
  const openai = chave('OPENAI_API_KEY')?.trim()
  if (!openai) return null
  const base = (chave('OPENAI_BASE_URL')?.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '')
  // o Groq fala o mesmo formato, com outro nome de modelo; o OpenRouter não transcreve
  if (/openrouter\.ai/.test(base)) return null
  return { url: base, chave: openai, modelo: /groq\.com/.test(base) ? 'whisper-large-v3-turbo' : 'whisper-1' }
}

/** O que foi dito, ou null quando o motor não entendeu nada ou falhou. */
export async function transcreve(
  m: MotorDeVoz,
  audio: Uint8Array,
  mime: string,
  o: { nomes?: string[]; busca?: typeof fetch; prazoMs?: number } = {},
): Promise<string | null> {
  const form = new FormData()
  const ext = /ogg/.test(mime)
    ? 'ogg'
    : /mp4|m4a|aac/.test(mime)
      ? 'm4a'
      : /mpeg|mp3/.test(mime)
        ? 'mp3'
        : /wav/.test(mime)
          ? 'wav'
          : 'webm'
  form.append('file', new Blob([audio], { type: mime }), `voz.${ext}`)
  form.append('model', m.modelo)
  form.append('response_format', 'json')
  // os nomes do time (agentes, pessoas, canais) ajudam o motor a escrever certo
  if (o.nomes?.length) form.append('prompt', o.nomes.slice(0, 60).join(', '))
  const r = await (o.busca ?? fetch)(`${m.url}/audio/transcriptions`, {
    method: 'POST',
    headers: m.chave ? { authorization: `Bearer ${m.chave}` } : {},
    body: form,
    signal: AbortSignal.timeout(o.prazoMs ?? 90_000),
  })
  if (!r.ok) throw new Error(`o motor de voz respondeu ${r.status}`)
  const j = (await r.json().catch(() => ({}))) as { text?: string }
  const t = (j.text ?? '').replace(/\s+/g, ' ').trim()
  return t || null
}
