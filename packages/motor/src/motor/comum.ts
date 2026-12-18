import { NOME_CAMPO } from '@broto/tipos'
import type { Chamada } from '../historico'

export function rotuloMotor(execucaoId: string, etapa?: string): string {
  return etapa ? `[motor exec=${execucaoId}] ${etapa}` : `[motor exec=${execucaoId}]`
}

export const agora = () => Date.now()

export const SILENCIO = '[[silencio]]'

function valorDoResumo(v: unknown, nivel = 0): string {
  if (v === null || v === undefined || v === '') return '—'
  if (typeof v === 'boolean') return v ? 'sim' : 'não'
  if (typeof v === 'string') return v.length > 120 ? `${v.slice(0, 120)}…` : v
  if (typeof v === 'number') return String(v)
  if (Array.isArray(v)) return v.length ? v.map((x) => valorDoResumo(x, nivel + 1)).join(', ') : '—'
  if (typeof v === 'object') {
    const campos = Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined)
    if (!campos.length) return '—'
    const texto = campos.map(([k, x]) => `${NOME_CAMPO[k] ?? k}: ${valorDoResumo(x, nivel + 1)}`).join('; ')
    return nivel > 0 ? `(${texto})` : texto
  }
  return String(v)
}

export function resumoDe(c: Chamada) {
  const a = c.argumentos
  if (c.nome === 'rodar_comando') return `Comando: ${String(a.comando ?? '')}`
  if (c.nome === 'chamar_api')
    return `${String(a.metodo ?? 'POST')} ${String(a.url ?? '')}${a.corpo ? ` · corpo: ${valorDoResumo(a.corpo)}` : ''}`
  return Object.entries(a)
    .map(([k, v]) =>
      k === 'dados' && v && typeof v === 'object' && !Array.isArray(v)
        ? valorDoResumo(v)
        : `${NOME_CAMPO[k] ?? k}: ${valorDoResumo(v)}`,
    )
    .join(' · ')
}

export function textoDoPedido(quantos: number, titulo: string) {
  let fim = Math.min(titulo.length, 400)
  while (fim > 0 && /[\s.]/.test(titulo[fim - 1] as string)) fim--
  const oQue = titulo.slice(0, Math.min(fim, 160))
  if (!oQue)
    return quantos > 1 ? `Preciso do seu ok em ${quantos} pedidos.` : 'Preciso do seu ok para continuar.'
  return quantos > 1
    ? `Preciso do seu ok em ${quantos} pedidos. O último: ${oQue}.`
    : `Preciso do seu ok: ${oQue}.`
}
