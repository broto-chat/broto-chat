/**
 * Cores do Broto e os tons derivados de cada uma. O corpo e de vidro: a cor
 * escolhida vira um degrade (luz em cima, profundidade embaixo), uma sombra e o
 * azul-marinho dos olhos.
 */
import { misturaHex } from './base'

export type ColorId =
  | 'ouro'
  | 'bleu'
  | 'vert'
  | 'violet'
  | 'orange'
  | 'ambre'
  | 'rose'
  | 'turquoise'
  | 'rouge'
  | 'brun'
  | 'gris'
  | 'creme'
  | 'encre'

export interface BotColor {
  id: ColorId
  hex: string
  /**
   * Tons quentes: olhos marrons e vidro que escurece para ambar. Sem isso o
   * amarelo herda o fundo azul das outras cores e as bordas ficam esverdeadas.
   */
  quente?: boolean
}

export const COLORS: BotColor[] = [
  { id: 'ouro', hex: '#f2c94c', quente: true },
  { id: 'bleu', hex: '#7db9ea' },
  { id: 'vert', hex: '#7fd4b4' },
  { id: 'violet', hex: '#b39deb' },
  { id: 'orange', hex: '#f3b48c' },
  { id: 'ambre', hex: '#f0d56a', quente: true },
  { id: 'rose', hex: '#ee9dbb' },
  { id: 'turquoise', hex: '#6fc3de' },
  { id: 'rouge', hex: '#f08a8a' },
  { id: 'brun', hex: '#c9a27e' },
  { id: 'gris', hex: '#b8c2cc' },
  { id: 'creme', hex: '#eef2f6' },
  { id: 'encre', hex: '#3a4a66' }
]

export const COLOR_BY_ID = new Map<string, BotColor>(COLORS.map((c) => [c.id, c]))
/** O Broto e amarelo-ouro: amarelo, a flor tambem le como uma estrelinha. */
export const DEFAULT_COLOR: ColorId = 'ouro'

/** Cores fixas das marcas, iguais em qualquer cor de corpo. */
export const LILAS = '#b39deb'
export const AVISO = '#2f8fe8'
export const ALERTA = '#f0805e'

export interface Tons {
  corpo: string
  luz: string
  fundo: string
  sombra: string
  olho: string
  olhoTopo: string
  olhoBase: string
}

/** Olhos e sombras das cores quentes. */
const OLHO_QUENTE = '#4a3320'
const FUNDO_QUENTE = '#c9850f'
const SOMBRA_QUENTE = '#8a5512'

export function tons(hex: string, quente = false): Tons {
  const olho = quente ? OLHO_QUENTE : hex === '#7db9ea' ? '#1f3d66' : misturaHex(hex, '#0b1530', 0.74)
  return {
    corpo: hex,
    luz: misturaHex(hex, '#ffffff', quente ? 0.45 : 0.38),
    fundo: misturaHex(hex, quente ? FUNDO_QUENTE : '#1c4f8f', quente ? 0.3 : 0.22),
    sombra: misturaHex(hex, quente ? SOMBRA_QUENTE : '#123a73', 0.55),
    olho,
    olhoTopo: misturaHex(olho, '#ffffff', 0.12),
    olhoBase: misturaHex(olho, '#000000', 0.12)
  }
}

/** Uma so forma: a flor. Mantido como catalogo para a interface e os nomes de arquivo. */
export type ShapeId = 'flor'
export const SHAPES: { id: ShapeId }[] = [{ id: 'flor' }]
export const DEFAULT_SHAPE: ShapeId = 'flor'
export const SHAPE_BY_ID = {
  get: (_id: string) => SHAPES[0]!,
  has: (id: string) => id === 'flor'
}

export { misturaHex as mixHex }
