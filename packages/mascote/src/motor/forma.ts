/**
 * A forma do Broto: uma flor de seis petalas, descrita como um raio por angulo.
 *
 * Nao e uniao de circulos nem poligono: e uma funcao fechada,
 * `raio(θ) = BASE + AMPLITUDE · c^AGUDEZA`, com `c` indo de 0 (vale) a 1 (ponta
 * da petala). O expoente abaixo de 1 alarga a ponta e afina o vale, que e o que
 * faz a flor ler como petalas redondas em vez de uma estrela ondulada.
 */
import { caminhoFechado, clamp, R, TAU, type Ponto } from './base'

export const PETALAS = 6
/** raio do vale entre duas petalas, em fracao de R */
export const BASE = 0.9
/** quanto a ponta da petala passa do vale */
export const AMPLITUDE = 0.16
/** < 1: ponta larga, vale estreito */
export const AGUDEZA = 0.7
/** pontos amostrados no contorno; o caminho liso passa por todos */
const AMOSTRAS = 96

/** Pose do corpo num instante: tudo o que o motor pode mexer nele. */
export interface PoseCorpo {
  /** deslocamento, em fracao de R */
  x: number
  y: number
  /** esticar e achatar: sx < 1 e sy > 1 estica para cima */
  sx: number
  sy: number
  /** rotacao do corpo inteiro, em graus */
  rot: number
  /** multiplicador da amplitude das petalas: 1 = flor normal, 0 = disco */
  petala: number
  /** rotacao so do desenho das petalas, em graus (o corpo nao gira) */
  giroPetala: number
  /** opacidade do corpo */
  alpha: number
}

export const CORPO_REPOUSO: PoseCorpo = {
  x: 0,
  y: 0,
  sx: 1,
  sy: 1,
  rot: 0,
  petala: 1,
  giroPetala: 0,
  alpha: 1
}

/**
 * Raio da flor no angulo `θ` (radianos, 0 = direita, sentido do SVG). Uma petala
 * fica sempre no topo: `θ = -π/2`.
 */
export function raioDaFlor(theta: number, petala = 1, giroPetala = 0): number {
  const fase = theta + Math.PI / 2 - (giroPetala * Math.PI) / 180
  const c = clamp((1 + Math.cos(PETALAS * fase)) / 2)
  // sem petalas, o disco fica no raio medio da flor, nao no do vale
  return BASE + AMPLITUDE * (petala * c ** AGUDEZA + (1 - petala) * 0.55)
}

/**
 * Contorno do corpo em unidades do viewBox, ja com a pose aplicada. O giro 3D
 * entra como `achata` (estreitamento horizontal) e `desloca` (centro), calculados
 * pelo motor a partir do olhar.
 */
export function contorno(p: PoseCorpo, achata = 0, desloca: Ponto = { x: 0, y: 0 }): Ponto[] {
  const pts: Ponto[] = []
  const rot = (p.rot * Math.PI) / 180
  const cr = Math.cos(rot)
  const sr = Math.sin(rot)
  const sx = p.sx * (1 - achata)
  for (let i = 0; i < AMOSTRAS; i++) {
    const th = (i / AMOSTRAS) * TAU
    const r = raioDaFlor(th, p.petala, p.giroPetala) * R
    const x = Math.cos(th) * r * sx
    const y = Math.sin(th) * r * p.sy
    pts.push({
      x: x * cr - y * sr + p.x * R + desloca.x,
      y: x * sr + y * cr + p.y * R + desloca.y
    })
  }
  return pts
}

export const caminhoDoCorpo = (pts: Ponto[]) => caminhoFechado(pts)

export function misturaCorpo(a: PoseCorpo, b: PoseCorpo, t: number): PoseCorpo {
  const l = (k: keyof PoseCorpo) => a[k] + (b[k] - a[k]) * t
  return {
    x: l('x'),
    y: l('y'),
    sx: l('sx'),
    sy: l('sy'),
    rot: l('rot'),
    petala: l('petala'),
    giroPetala: l('giroPetala'),
    alpha: l('alpha')
  }
}
