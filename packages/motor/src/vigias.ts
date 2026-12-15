/**
 * Vigias de página e de link (ADR 0081): o agente pede para voltar quando um texto aparecer ou
 * sumir de uma página, quando ela mudar, ou quando alguém chamar um endereço. Aqui só a parte que
 * não depende do motor: ler a página e decidir se a condição aconteceu.
 */
import { createHash } from 'node:crypto'
import { htmlParaTexto } from './conteudoDeFora'
import { buscaSegura, type OpcoesRede } from './destinoSeguro'

export type CondicaoPagina = 'aparecer' | 'sumir' | 'mudar'

export interface AlvoPagina {
  url: string
  condicao: CondicaoPagina
  /** o texto que deve aparecer ou sumir (sem diferença de maiúsculas e espaços) */
  texto?: string
  /** de quantos em quantos minutos conferir */
  aCada: number
  /** impressão do texto da página na última leitura, para "mudar" */
  hash?: string
  /** leituras seguidas que falharam */
  falhas?: number
}

/** Leituras seguidas com erro antes de avisar o agente que a página não abre. */
export const MAX_FALHAS_PAGINA = 6
/** Menor intervalo entre conferências de uma página, em minutos. */
export const MIN_MINUTOS_PAGINA = 5

const normaliza = (t: string) => t.toLowerCase().replace(/\s+/g, ' ').trim()

/** O texto visível da página e a impressão dele. */
export async function lePagina(url: string, rede: OpcoesRede, sinal?: AbortSignal) {
  const tempo = AbortSignal.timeout(20_000)
  const r = await buscaSegura(
    url,
    { signal: sinal ? AbortSignal.any([sinal, tempo]) : tempo, headers: { 'user-agent': 'broto.chat' } },
    rede,
  )
  if (r.status >= 400) throw new Error(`a página respondeu HTTP ${r.status}`)
  const corpo = (await r.text()).slice(0, 2_000_000)
  const texto = (r.headers.get('content-type') ?? '').includes('html') ? htmlParaTexto(corpo) : corpo
  return { texto, hash: createHash('sha256').update(normaliza(texto)).digest('hex') }
}

/** Se a condição aconteceu nesta leitura. */
export function condicaoAtendida(alvo: AlvoPagina, leitura: { texto: string; hash: string }) {
  if (alvo.condicao === 'mudar') return Boolean(alvo.hash) && alvo.hash !== leitura.hash
  const tem = normaliza(leitura.texto).includes(normaliza(alvo.texto ?? ''))
  return alvo.condicao === 'aparecer' ? tem : !tem
}

/** Um trecho da página em volta do texto procurado (ou o começo), para o aviso. */
export function trechoDaPagina(texto: string, procura?: string, max = 1200) {
  const limpo = texto.replace(/\s+/g, ' ').trim()
  const i = procura ? limpo.toLowerCase().indexOf(normaliza(procura)) : -1
  const ini = i < 0 ? 0 : Math.max(0, i - Math.floor(max / 3))
  const t = limpo.slice(ini, ini + max)
  return `${ini > 0 ? '…' : ''}${t}${ini + max < limpo.length ? '…' : ''}`
}

/** "quando aparecer «x»", para o motivo e o aviso. */
export function descreveCondicao(alvo: Pick<AlvoPagina, 'condicao' | 'texto'>) {
  if (alvo.condicao === 'mudar') return 'quando mudar'
  return `quando ${alvo.condicao === 'aparecer' ? 'aparecer' : 'sumir'} "${alvo.texto ?? ''}"`
}

/** O segredo de um link de retorno (24 bytes em base64url) e o que fica guardado dele. */
export function novoGancho() {
  const token = Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString('base64url')
  return { token, hash: hashDoGancho(token) }
}
export const hashDoGancho = (token: string) => createHash('sha256').update(token).digest('hex')
