import { type AlvoPiloto, problemasNoAlvo } from './contrato'

export const MEDIDAS_DESEMPENHO = [
  'abertura-ms',
  'digitacao-ms',
  'memoria-js-bytes',
  'bundle-bytes',
  'bundle-gzip-bytes',
] as const

export type MedidaDesempenho = (typeof MEDIDAS_DESEMPENHO)[number]

export type Medidas = Record<MedidaDesempenho, number>

export interface ReferenciaDesempenho {
  referencia: number
  folga: number
}

export interface CatracaDesempenho {
  versao: 1
  rodadas: number
  abertura: { rota: string; pronta: AlvoPiloto }
  conversaLonga: { rota: string; campo: AlvoPiloto; teclas: number }
  bundle: { construir: string; pasta: string }
  medidas: Record<MedidaDesempenho, ReferenciaDesempenho>
}

export interface Comparacao {
  medida: MedidaDesempenho
  referencia: number
  medido: number
  limite: number
  piorou: boolean
  melhorou: boolean
}

const ehTexto = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0
const ehPositivo = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0

export function mediana(valores: number[]): number {
  const v = valores.filter((x) => Number.isFinite(x)).sort((a, b) => a - b)
  if (!v.length) return Number.NaN
  const meio = Math.floor(v.length / 2)
  return v.length % 2 ? (v[meio] as number) : ((v[meio - 1] as number) + (v[meio] as number)) / 2
}

export function variacao(valores: number[]): { min: number; max: number; espalhamento: number } {
  const v = valores.filter((x) => Number.isFinite(x))
  if (!v.length) return { min: Number.NaN, max: Number.NaN, espalhamento: Number.NaN }
  const min = Math.min(...v)
  const max = Math.max(...v)
  const m = mediana(v)
  return { min, max, espalhamento: m > 0 ? (max - min) / m : 0 }
}

export function validaCatracaDesempenho(
  bruto: unknown,
): { ok: true; catraca: CatracaDesempenho } | { ok: false; erros: string[] } {
  const erros: string[] = []
  const b = (bruto ?? {}) as Record<string, unknown>
  if (b.versao !== 1) erros.push('versao precisa ser 1')
  if (!(Number.isInteger(b.rodadas) && (b.rodadas as number) >= 1))
    erros.push('rodadas é um inteiro de 1 para cima')
  const abertura = (b.abertura ?? {}) as Record<string, unknown>
  if (!ehTexto(abertura.rota) || !abertura.rota.startsWith('/')) erros.push('abertura.rota começa com /')
  erros.push(...problemasNoAlvo(abertura.pronta, 'abertura.pronta'))
  const conversa = (b.conversaLonga ?? {}) as Record<string, unknown>
  if (!ehTexto(conversa.rota) || !conversa.rota.startsWith('/')) erros.push('conversaLonga.rota começa com /')
  erros.push(...problemasNoAlvo(conversa.campo, 'conversaLonga.campo'))
  if (!(Number.isInteger(conversa.teclas) && (conversa.teclas as number) >= 5))
    erros.push('conversaLonga.teclas é um inteiro de 5 para cima')
  const bundle = (b.bundle ?? {}) as Record<string, unknown>
  if (!ehTexto(bundle.construir)) erros.push('bundle.construir precisa do comando que monta o app')
  if (!ehTexto(bundle.pasta)) erros.push('bundle.pasta precisa da pasta com os arquivos montados')
  const medidas = (b.medidas ?? {}) as Record<string, unknown>
  for (const id of MEDIDAS_DESEMPENHO) {
    const m = (medidas[id] ?? {}) as Record<string, unknown>
    if (!ehPositivo(m.referencia)) erros.push(`medidas.${id}.referencia precisa ser um número positivo`)
    if (!(typeof m.folga === 'number' && m.folga >= 0 && m.folga <= 1))
      erros.push(`medidas.${id}.folga é uma fração de 0 a 1`)
  }
  for (const id of Object.keys(medidas))
    if (!(MEDIDAS_DESEMPENHO as readonly string[]).includes(id))
      erros.push(`medidas.${id}: medida desconhecida`)
  if (erros.length) return { ok: false, erros }
  return { ok: true, catraca: b as unknown as CatracaDesempenho }
}

export const limiteDaMedida = (r: ReferenciaDesempenho) => r.referencia * (1 + r.folga)

export function comparaDesempenho(catraca: CatracaDesempenho, medidas: Partial<Medidas>): Comparacao[] {
  return MEDIDAS_DESEMPENHO.flatMap((medida) => {
    const medido = medidas[medida]
    if (medido === undefined || !Number.isFinite(medido)) return []
    const r = catraca.medidas[medida]
    const limite = limiteDaMedida(r)
    return [
      {
        medida,
        referencia: r.referencia,
        medido,
        limite,
        piorou: medido > limite,
        melhorou: medido < r.referencia,
      },
    ]
  })
}

export function desceDesempenho(catraca: CatracaDesempenho, medidas: Partial<Medidas>): CatracaDesempenho {
  const novas = { ...catraca.medidas }
  for (const c of comparaDesempenho(catraca, medidas))
    if (c.melhorou) novas[c.medida] = { ...novas[c.medida], referencia: arredonda(c.medida, c.medido) }
  return { ...catraca, medidas: novas }
}

export const arredonda = (medida: MedidaDesempenho, valor: number) =>
  medida.endsWith('-ms') ? Math.round(valor * 100) / 100 : Math.round(valor)
