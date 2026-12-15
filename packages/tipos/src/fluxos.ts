/**
 * Como a conversa anda entre pessoas e agentes: quem acorda com uma mensagem, até onde uma cadeia
 * de agentes vai, quando um agente não deve repetir o que já disse e quando ele prometeu voltar.
 * Só lógica pura: o servidor e o motor decidem com estas funções.
 */
import type { Id } from './index'

/** Até quantos agentes seguidos uma cadeia de chamadas por @ passa sem uma pessoa no meio. */
export const MAX_CADEIA = 6

/** Agentes chamados no texto: por @Nome, ou pelo nome no começo ("Rui, ...") ou seguido de vírgula ou dois-pontos. */
export function marcadosNoTexto(texto: string, agentes: { id: Id; nome: string }[]): Id[] {
  const achados: Id[] = []
  const baixo = texto.toLowerCase()
  for (const a of agentes) {
    const nome = a.nome.toLowerCase()
    if (!nome) continue
    const esc = nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const fim = '(?![\\p{L}\\d_-])'
    const comArroba = new RegExp(`(^|[^\\p{L}\\d_.])@${esc}${fim}`, 'u')
    // pelo nome: no começo de uma linha (depois de um "oi", "ei" ou "olá", se houver), ou com vírgula ou dois-pontos
    const noComeco = new RegExp(`(^|\\n)\\s*((oi|ei|olá|ola|e aí|e ai),?\\s+)?${esc}${fim}`, 'u')
    const chamado = new RegExp(`(^|[^\\p{L}\\d_@-])${esc}\\s*[,:]`, 'u')
    if (comArroba.test(baixo) || noComeco.test(baixo) || chamado.test(baixo)) achados.push(a.id)
  }
  return achados
}

export interface MensagemDoCanal {
  autorTipo: 'pessoa' | 'agente' | 'integracao' | 'sistema'
  autorId: Id | null
  criadoEm: number
}

/**
 * Quem responde a uma pessoa num canal quando ela não marcou ninguém: dentro de uma thread, o
 * último agente que falou nela; fora, o agente que falou por último no canal nas últimas horas; e,
 * se o canal tem um agente só, ele. Sem nenhum desses, ninguém: o canal pode ser só de pessoas.
 */
export function quemRespondeSemMarca(d: {
  agora: number
  agentesDoCanal: Id[]
  thread: MensagemDoCanal[]
  canal: MensagemDoCanal[]
  janelaMs?: number
}): Id | null {
  const noCanal = new Set(d.agentesDoCanal)
  const ultimoAgente = (ms: MensagemDoCanal[], desde: number) =>
    [...ms]
      .reverse()
      .find((m) => m.autorTipo === 'agente' && m.autorId && noCanal.has(m.autorId) && m.criadoEm >= desde)
      ?.autorId ?? null
  const daThread = ultimoAgente(d.thread, 0)
  if (daThread) return daThread
  const recente = ultimoAgente(d.canal, d.agora - (d.janelaMs ?? 3 * 3_600_000))
  if (recente) return recente
  return d.agentesDoCanal.length === 1 ? (d.agentesDoCanal[0] as Id) : null
}

/** A profundidade de uma cadeia guardada na chave do evento: fala:<mensagem>:<agente>:<n>. */
export function profundidadeDaChave(chave: string | null | undefined): number {
  const m = /^(fala|marca):[^:]+:[^:]+:(\d+)$/.exec(chave ?? '')
  return m ? Number(m[2]) : chave?.startsWith('fala:') ? 1 : 0
}

const palavras = (t: string) =>
  new Set(
    t
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .split(/[^\p{L}\d#]+/u)
      .filter((p) => p.length > 2),
  )

/** Duas mensagens dizem quase a mesma coisa (palavras em comum sobre o total). */
export function quaseIgual(a: string, b: string, limite = 0.5): boolean {
  const x = palavras(a)
  const y = palavras(b)
  if (!x.size || !y.size) return false
  let comum = 0
  for (const p of x) if (y.has(p)) comum++
  return comum / (x.size + y.size - comum) >= limite
}

/**
 * O agente prometeu voltar ("volto a olhar daqui a duas horas", "te conto assim que ele
 * responder")? Devolve em quantos minutos, ou nada.
 */
export function prometeuVoltar(texto: string): number | null {
  const t = texto.toLowerCase()
  const promessa =
    /(volto a (olhar|conferir|ver|checar)|volto (aqui|nisso|daqui)|te (conto|aviso|falo)|(aviso|conto|retorno) (quando|assim que|em seguida|daqui)|assim que (ele|ela|eles|elas|o \p{L}+|a \p{L}+) (responder|terminar|voltar)|confiro de novo|vou conferir de novo|olho de novo|sigo quando|continuo quando|quando (terminar|terminarem|acabar|acabarem)|aguardando (o fim|terminar|acabar))/u
  if (!promessa.test(t)) return null
  const numeros: Record<string, number> = {
    uma: 1,
    um: 1,
    duas: 2,
    dois: 2,
    tres: 3,
    três: 3,
    quatro: 4,
    meia: 0.5,
  }
  const m = /daqui a (\d+|uma|um|duas|dois|tr[eê]s|quatro|meia) ?(min|minutos?|h|horas?)/u.exec(t)
  if (m) {
    const n = Number(m[1]) || numeros[m[1] as string] || 1
    return Math.round(Math.min(24 * 60, m[2]?.startsWith('h') ? n * 60 : n))
  }
  return 30
}
