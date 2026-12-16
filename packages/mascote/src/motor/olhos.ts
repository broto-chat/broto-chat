/**
 * Os olhos do Broto: duas capsulas presas numa esfera invisivel dentro do corpo.
 *
 * ## Por que uma esfera
 *
 * Olhar para o lado nao e deslizar os olhos: e girar a cabeca. Cada olho e uma
 * marca na superficie de uma esfera de raio `CABECA`. O olhar gira a esfera
 * (guinada e arfagem) e a marca e projetada de frente, sem perspectiva. Disso
 * saem tres coisas sem nenhum ajuste fino:
 *
 * - **o olho anda**: a marca vai para o lado para onde a cabeca girou;
 * - **o olho estreita**: perto da borda da esfera a superficie fica de perfil, e
 *   um pedaco dela visto de lado e comprimido na direcao radial. E o que faz o
 *   olho do lado para onde ele olha ficar menor, e e o que vende o 3D;
 * - **o olho inclina**: numa diagonal a compressao radial nao esta alinhada com
 *   os eixos, entao a capsula se deita um pouco sozinha.
 *
 * A compressao e uma matriz, `I + (k − 1)·u·uᵀ`: encolhe por `k` na direcao
 * radial `u` e deixa a direcao tangente intacta. `k` e a profundidade agora sobre
 * a profundidade em repouso, elevada a `EXAGERO` para o efeito ler bem num avatar
 * pequeno, e nunca passa de 1: um olho que cresce ao olhar para o lado quebra a
 * ilusao na hora.
 *
 * A ideia de tratar o olho como marca numa esfera vem do Blobatar (MIT); a
 * formulacao, os numeros e o codigo sao do Broto.
 */
import {
  caminhoFechado,
  clamp,
  escala,
  gira,
  identidade,
  lerp,
  multiplica,
  R,
  translada,
  type Matriz,
  type Ponto
} from './base'

/** Raio da esfera da cabeca, em fracao de R. Menor que o corpo, para o olho nao sair. */
export const CABECA = 0.93
/** Meia distancia entre os olhos em repouso, em fracao de R. */
export const AFASTAMENTO = 0.235
/** Altura dos olhos em repouso (negativo = acima do centro). */
export const ALTURA = -0.04
/** Profundidade minima: o olho para na borda em vez de passar para tras da cabeca. */
export const BORDA = 0.3
/** Expoente da compressao: > 1 deixa o estreitamento mais visivel. */
export const EXAGERO = 1.6
/** Largura minima que um olho de lado conserva, em fracao da largura em repouso. */
export const MINIMO = 0.28
/** Guinada e arfagem maximas, em radianos. */
export const GUINADA_MAX = 0.6
export const ARFAGEM_MAX = 0.42

/** Forma de um olho, independente de onde ele esta. Medidas em fracao de R. */
export interface FormaOlho {
  /** largura da capsula */
  w: number
  /** altura da capsula */
  h: number
  /** inclinacao em graus; positivo = topo para fora do rosto */
  inclina: number
  /** 0 a 1: quanto a palpebra de cima desce */
  palpebra: number
  /** graus; positivo = canto de dentro mais baixo (bravo), negativo = de fora (triste) */
  palpebraAng: number
  /** 0 a 1: quanto a borda de baixo sobe no meio (olho feliz, em arco) */
  sorriso: number
  /** ajuste de posicao, em fracao de R */
  dx: number
  dy: number
  /** escala uniforme */
  tamanho: number
}

export const OLHO_REPOUSO: FormaOlho = {
  w: 0.3,
  h: 0.62,
  inclina: 0,
  palpebra: 0,
  palpebraAng: 0,
  sorriso: 0,
  dx: 0,
  dy: 0,
  tamanho: 1
}

/** Um par de olhos: [esquerdo, direito], do ponto de vista de quem olha a tela. */
export type ParDeOlhos = [FormaOlho, FormaOlho]

/** Monta um par simetrico, com ajustes opcionais so de um lado. */
export function par(
  base: Partial<FormaOlho> = {},
  esquerdo: Partial<FormaOlho> = {},
  direito: Partial<FormaOlho> = {}
): ParDeOlhos {
  return [
    { ...OLHO_REPOUSO, ...base, ...esquerdo },
    { ...OLHO_REPOUSO, ...base, ...direito }
  ]
}

export function misturaOlho(a: FormaOlho, b: FormaOlho, t: number): FormaOlho {
  const out = { ...a }
  for (const k of Object.keys(a) as (keyof FormaOlho)[]) out[k] = lerp(a[k], b[k], t)
  return out
}

export const misturaPar = (a: ParDeOlhos, b: ParDeOlhos, t: number): ParDeOlhos => [
  misturaOlho(a[0], b[0], t),
  misturaOlho(a[1], b[1], t)
]

/* ------------------------------------------------------------ contorno */

const AMOSTRAS = 96
/** largura da transicao do corte, em fracao da largura do olho: arredonda os cantos */
const CANTO = 0.3

/** max(a, b) com a quina arredondada numa faixa de largura `k` */
const maxSuave = (a: number, b: number, k: number) => (a + b + Math.sqrt((a - b) ** 2 + k * k)) / 2
const minSuave = (a: number, b: number, k: number) => (a + b - Math.sqrt((a - b) ** 2 + k * k)) / 2

/**
 * Contorno do olho em coordenadas locais (centro na origem, unidades do viewBox),
 * com as palpebras ja aplicadas. `lado` e -1 para o olho esquerdo e +1 para o
 * direito: decide qual canto e o de dentro.
 */
export function contornoDoOlho(f: FormaOlho, lado: -1 | 1): Ponto[] {
  const w = f.w * R
  // o olho feliz encolhe um pouco: um arco alto demais vira uma ferradura
  const h = Math.max(f.h * (1 - 0.15 * f.sorriso), f.w) * R
  const raio = w / 2
  const reta = h / 2 - raio
  // perimetro da capsula em pe: duas retas e duas meias voltas
  const lados = [reta * 2, Math.PI * raio, reta * 2, Math.PI * raio]
  const total = lados.reduce((a, b) => a + b, 0)

  const ang = (f.palpebraAng * Math.PI) / 180
  // a palpebra acompanha de leve a curva do olho (sobe um pouco no meio), nunca uma regua
  const topo = (x: number) =>
    -h / 2 + f.palpebra * h + Math.tan(ang) * x * -lado - Math.min(1, f.palpebra * 6) * w * 0.07 * (1 - ((2 * x) / w) ** 2)
  // A borda de baixo acompanha a curva de cima, a uma espessura que o sorriso
  // diminui: o olho vira um arco de espessura igual, sem "pernas" nas pontas.
  const espessura = h - f.sorriso * (h - 0.34 * w)
  // O arco de baixo usa um circulo 25% mais largo que a capsula: ele encontra as
  // laterais num angulo aberto, e a ponta do olho feliz fica redonda, nao de agulha.
  const largo = raio * 1.25
  const baixo = (x: number) =>
    Math.min(h / 2, -reta - Math.sqrt(Math.max(0, largo * largo - x * x)) + (largo - raio) + espessura)

  // sem palpebra nem sorriso, o contorno fica intacto (o maximo suave
  // achataria o topo de um olho neutro)
  const temPalpebra = f.palpebra > 0.005 || Math.abs(f.palpebraAng) > 0.5
  const temSorriso = f.sorriso > 0.005
  const canto = w * CANTO

  const pts: Ponto[] = []
  for (let i = 0; i < AMOSTRAS; i++) {
    let s = (i / AMOSTRAS) * total
    let x = 0
    let y = 0
    if (s < lados[0]!) {
      x = raio
      y = -reta + s
    } else if ((s -= lados[0]!) < lados[1]!) {
      const a = s / raio
      x = Math.cos(a) * raio
      y = reta + Math.sin(a) * raio
    } else if ((s -= lados[1]!) < lados[2]!) {
      x = -raio
      y = reta - s
    } else {
      s -= lados[2]!
      const a = Math.PI + s / raio
      x = Math.cos(a) * raio
      y = -reta + Math.sin(a) * raio
    }
    const t = topo(x)
    const b = baixo(x)
    // Maximo e minimo SUAVES em vez de corte seco: onde a palpebra encontra o
    // contorno o canto fica arredondado, com raio ~ CANTO/2.
    if (temPalpebra) y = maxSuave(y, t, canto)
    if (temSorriso) y = minSuave(y, b, canto * 1.4)
    if (t >= b) y = (t + b) / 2
    pts.push({ x, y })
  }
  return pts
}

export const caminhoDoOlho = (f: FormaOlho, lado: -1 | 1) => caminhoFechado(contornoDoOlho(f, lado))

/* ------------------------------------------------------------ projecao */

export interface Projecao {
  /** centro projetado, em fracao de R */
  x: number
  y: number
  /** compressao radial, 0 a 1 */
  k: number
  /** direcao radial unitaria na tela */
  ux: number
  uy: number
}

/**
 * Leva a marca `(mx, my)` (fracao do raio da cabeca) para a superficie da
 * esfera, gira e projeta. `guinada` positiva olha para a direita da tela;
 * `arfagem` positiva olha para baixo, no sentido do y do SVG.
 */
export function projeta(mx: number, my: number, guinada: number, arfagem: number): Projecao {
  const r2 = mx * mx + my * my
  const ajuste = r2 > 1 ? 1 / Math.sqrt(r2) : 1
  const x0 = mx * ajuste
  const y0 = my * ajuste
  const z0 = Math.sqrt(Math.max(0, 1 - x0 * x0 - y0 * y0))

  // guinada em torno do eixo vertical
  const cg = Math.cos(guinada)
  const sg = Math.sin(guinada)
  const x1 = x0 * cg + z0 * sg
  const z1 = z0 * cg - x0 * sg
  // arfagem em torno do eixo horizontal (y do SVG cresce para baixo)
  const ca = Math.cos(arfagem)
  const sa = Math.sin(arfagem)
  const y1 = y0 * ca + z1 * sa
  let z = z1 * ca - y0 * sa

  let x = x1
  let y = y1
  if (z < BORDA) {
    // estaciona na borda: o olho fica bem estreito, mas nunca some
    const rho = Math.hypot(x, y) || 1
    const alvo = Math.sqrt(1 - BORDA * BORDA)
    x = (x / rho) * alvo
    y = (y / rho) * alvo
    z = BORDA
  }

  const rho = Math.hypot(x, y)
  const k = clamp((z / (z0 || 1)) ** EXAGERO, MINIMO, 1)
  return {
    x: x * CABECA,
    y: y * CABECA,
    k,
    ux: rho > 1e-6 ? x / rho : 1,
    uy: rho > 1e-6 ? y / rho : 0
  }
}

/** A matriz que encolhe por `k` na direcao `(ux, uy)` e preserva a perpendicular. */
export function compressao(p: Projecao): Matriz {
  const e = p.k - 1
  return [1 + e * p.ux * p.ux, e * p.ux * p.uy, e * p.ux * p.uy, 1 + e * p.uy * p.uy, 0, 0]
}

/**
 * Matriz final de um olho, no referencial do corpo (antes da pose do corpo).
 * `abertura` e o fechamento da piscada: 1 aberto, perto de 0 fechado.
 */
export function matrizDoOlho(
  f: FormaOlho,
  lado: -1 | 1,
  guinada: number,
  arfagem: number,
  abertura: number
): Matriz {
  const mx = (lado * AFASTAMENTO + f.dx) / CABECA
  const my = (ALTURA + f.dy) / CABECA
  const p = projeta(mx, my, guinada, arfagem)
  // a piscada fecha um pouco abaixo do centro, como uma palpebra que desce
  const eixo = Math.max(f.h, f.w) * R * 0.18
  let m = translada(p.x * R, p.y * R)
  m = multiplica(m, compressao(p))
  m = multiplica(m, gira(lado * f.inclina))
  m = multiplica(m, escala(f.tamanho))
  m = multiplica(m, translada(0, eixo))
  m = multiplica(m, escala(1, Math.max(0.06, abertura)))
  m = multiplica(m, translada(0, -eixo))
  return m
}

export { identidade }
