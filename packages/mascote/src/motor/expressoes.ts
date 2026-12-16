/**
 * As 16 expressoes de repos do Broto. Cada uma e so uma forma de olhos, um
 * desvio de olhar e, as vezes, um jeito de corpo: o motor faz o resto (piscar,
 * respirar, sacadas, seguir o ponteiro).
 *
 * O rosto so tem dois olhos, entao a emocao mora em quatro controles: altura da
 * palpebra, angulo da palpebra (bravo puxa o canto de dentro para baixo, triste o
 * de fora), a curva de baixo (o olho feliz vira um arco) e o tamanho.
 */
import { lerp } from './base'
import type { PoseCorpo } from './forma'
import { misturaPar, par, type ParDeOlhos } from './olhos'

export type ExpressionId =
  | 'neutre'
  | 'attentif'
  | 'surpris'
  | 'excite'
  | 'heureux'
  | 'hilare'
  | 'colere'
  | 'triste'
  | 'effraye'
  | 'mefiant'
  | 'confus'
  | 'curieux'
  | 'fier'
  | 'timide'
  | 'blase'
  | 'somnolent'

export interface Expressao {
  id: ExpressionId
  olhos: ParDeOlhos
  /** desvio fixo do olhar, em radianos */
  olhar: { guinada: number; arfagem: number }
  /** ajustes de corpo somados a respiracao (rotacao em graus, o resto em fracao) */
  corpo: Partial<Pick<PoseCorpo, 'y' | 'sx' | 'sy' | 'rot'>>
  /** tremor do corpo, em fracao de R (assustado) */
  treme: number
  /** pulinho continuo, em fracao de R (animado) */
  saltita: number
}

const olhar = (guinada = 0, arfagem = 0) => ({ guinada, arfagem })

function expr(
  id: ExpressionId,
  olhos: ParDeOlhos,
  extra: Partial<Omit<Expressao, 'id' | 'olhos'>> = {}
): Expressao {
  return { id, olhos, olhar: olhar(), corpo: {}, treme: 0, saltita: 0, ...extra }
}

export const EXPRESSIONS: Expressao[] = [
  expr('neutre', par()),
  expr('attentif', par({ h: 0.66, tamanho: 1.04 }), { olhar: olhar(0, -0.05) }),
  expr('surpris', par({ w: 0.34, h: 0.7, tamanho: 1.12 }), {
    olhar: olhar(0, -0.06),
    corpo: { sy: 1.025, sx: 0.985 }
  }),
  expr('excite', par({ w: 0.32, h: 0.68, sorriso: 0.12, tamanho: 1.06 }), {
    olhar: olhar(0, -0.08),
    saltita: 0.035
  }),
  expr('heureux', par({ w: 0.32, sorriso: 0.5 }), { olhar: olhar(0, -0.04) }),
  expr('hilare', par({ w: 0.34, sorriso: 0.7, palpebra: 0.08, inclina: -6 }), {
    olhar: olhar(0, -0.1),
    saltita: 0.02,
    corpo: { rot: -3 }
  }),
  expr('colere', par({ h: 0.56, palpebra: 0.3, palpebraAng: 24 }), {
    olhar: olhar(0, 0.04),
    corpo: { sy: 0.985, sx: 1.01 }
  }),
  expr('triste', par({ palpebra: 0.24, palpebraAng: -20, tamanho: 0.96 }), {
    olhar: olhar(0, 0.14),
    corpo: { sy: 0.975, sx: 1.012, y: 0.02 }
  }),
  expr('effraye', par({ w: 0.24, h: 0.7, tamanho: 0.98 }), {
    olhar: olhar(0, -0.04),
    treme: 0.006,
    corpo: { sy: 1.02, sx: 0.985 }
  }),
  expr('mefiant', par({ palpebra: 0.4, palpebraAng: 6 }), { olhar: olhar(0.2, 0.02) }),
  expr('confus', par({}, { h: 0.5, palpebra: 0.16, inclina: 8 }, { h: 0.66, inclina: -6 }), {
    olhar: olhar(-0.08, -0.06),
    corpo: { rot: -5 }
  }),
  expr('curieux', par({}, { tamanho: 0.94 }, { tamanho: 1.12, h: 0.66 }), {
    olhar: olhar(0.14, -0.06),
    corpo: { rot: 6 }
  }),
  expr('fier', par({ palpebra: 0.3, palpebraAng: -6, sorriso: 0.18 }), {
    olhar: olhar(0, -0.14),
    corpo: { sy: 1.012 }
  }),
  expr('timide', par({ sorriso: 0.28, tamanho: 0.92 }), {
    olhar: olhar(-0.22, 0.15),
    corpo: { rot: -4, sy: 0.99 }
  }),
  expr('blase', par({ palpebra: 0.46, palpebraAng: 0 }), { olhar: olhar(0.06, 0.02) }),
  expr('somnolent', par({ palpebra: 0.58, palpebraAng: -4 }), {
    olhar: olhar(0, 0.06),
    corpo: { sy: 0.98, y: 0.015 }
  })
]

export const EXPRESSION_BY_ID = new Map<string, Expressao>(EXPRESSIONS.map((e) => [e.id, e]))
export const DEFAULT_EXPRESSION: ExpressionId = 'neutre'
export const NEUTRA = EXPRESSION_BY_ID.get('neutre')!

export function misturaExpressao(a: Expressao, b: Expressao, t: number): Expressao {
  const c = (k: 'y' | 'sx' | 'sy' | 'rot', base: number) => lerp(a.corpo[k] ?? base, b.corpo[k] ?? base, t)
  return {
    id: t < 0.5 ? a.id : b.id,
    olhos: misturaPar(a.olhos, b.olhos, t),
    olhar: {
      guinada: lerp(a.olhar.guinada, b.olhar.guinada, t),
      arfagem: lerp(a.olhar.arfagem, b.olhar.arfagem, t)
    },
    corpo: { y: c('y', 0), sx: c('sx', 1), sy: c('sy', 1), rot: c('rot', 0) },
    treme: lerp(a.treme, b.treme, t),
    saltita: lerp(a.saltita, b.saltita, t)
  }
}
