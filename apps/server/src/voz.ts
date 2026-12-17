/**
 * Transcrição das mensagens de voz (ADR 0077), no formato da API da OpenAI
 * (`/audio/transcriptions`), que também é o do Groq e dos servidores Whisper locais.
 */
import {
  type ContaIa,
  MODELOS_VOZ_LOCAIS,
  type ModeloVozLocal,
  type MotorVoz,
  PROVEDORES_VOZ,
  provedorVozDoEndereco,
} from '@broto/tipos'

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
  o: { nomes?: string[]; contexto?: string; busca?: typeof fetch; prazoMs?: number } = {},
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
  // os nomes do time (agentes, pessoas, canais) ajudam o motor a escrever certo, e o fim do que foi
  // dito antes dá o contexto (e a língua) para a frase que continua
  const prompt = [o.nomes?.length ? `${o.nomes.slice(0, 60).join(', ')}.` : '', o.contexto ?? '']
    .filter(Boolean)
    .join(' ')
    .slice(-800)
  if (prompt) form.append('prompt', prompt)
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

/** O motor que vai transcrever de fato, com o nome em texto para a tela. */
export type MotorEscolhido =
  | ({ tipo: 'api'; descricao: string } & MotorDeVoz)
  | { tipo: 'local'; modelo: ModeloVozLocal; descricao: string }

const nomeDoProvedor = (url: string) =>
  PROVEDORES_VOZ.find((p) => p.id === provedorVozDoEndereco(url))?.nome ?? 'Serviço compatível'

/**
 * O motor do workspace: o escolhido em Ajustes, ou o automático (segredos VOZ_* e a conta
 * OpenAI ou Groq). Conta removida, pausada ou sem chave, ou chave que falta, não transcrevem.
 */
export function escolheMotorDeVoz(o: {
  motor: MotorVoz | null | undefined
  chave: (nome: string) => string | undefined
  contas: ContaIa[]
  chaveDaConta: (id: string) => string
}): MotorEscolhido | null {
  const m = o.motor
  if (!m) {
    const auto = motorDeVoz(o.chave)
    return auto ? { tipo: 'api', ...auto, descricao: `${nomeDoProvedor(auto.url)}, ${auto.modelo}` } : null
  }
  if (m.tipo === 'local') {
    const nome = MODELOS_VOZ_LOCAIS.find((x) => x.id === m.modelo)?.nome
    return nome ? { tipo: 'local', modelo: m.modelo, descricao: `${nome}, neste servidor` } : null
  }
  if (m.tipo === 'conta') {
    const conta = o.contas.find((c) => c.id === m.contaId)
    if (!conta || conta.removidaEm || conta.estado === 'desativada' || conta.provedor !== 'openai')
      return null
    const url = (conta.enderecoBase || 'https://api.openai.com/v1').replace(/\/+$/, '')
    const chave = o.chaveDaConta(conta.id)
    if (!chave || !provedorVozDoEndereco(url)) return null
    return { tipo: 'api', url, chave, modelo: m.modelo, descricao: `${conta.apelido}, ${m.modelo}` }
  }
  const prov = PROVEDORES_VOZ.find((p) => p.id === m.provedor)
  const url = (m.provedor === 'outro' ? m.url : prov?.url)?.trim().replace(/\/+$/, '')
  const chave = o.chave('VOZ_API_KEY')?.trim() ?? ''
  // um servidor compatível do próprio time pode não pedir chave; OpenAI e Groq sempre pedem
  if (!url || (!chave && m.provedor !== 'outro')) return null
  return { tipo: 'api', url, chave, modelo: m.modelo, descricao: `${prov?.nome ?? 'Serviço'}, ${m.modelo}` }
}
