/**
 * Utilitarios do motor do Broto: repere, matematica e curvas.
 *
 * Nada aqui conhece o Vue nem o relogio. O motor inteiro e uma funcao do tempo,
 * e e isso que permite congelar uma imagem, exportar um ciclo quadro a quadro e
 * testar sem navegador.
 */

/** Raio de referencia do corpo, em unidades do viewBox. */
export const R = 100
/** Meia largura do viewBox: sobra espaco para aneis, orbitas e glifos. */
export const VB = 158

export const TAU = Math.PI * 2

export const clamp = (v: number, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Parte fracionaria, sempre em [0, 1), inclusive para negativos. */
export const frac = (v: number) => v - Math.floor(v)

export const curvas = {
  linear: (t: number) => t,
  suave: (t: number) => t * t * (3 - 2 * t),
  entrada: (t: number) => t * t * t,
  saida: (t: number) => 1 - (1 - t) ** 3,
  saidaForte: (t: number) => 1 - (1 - t) ** 5,
  vaivem: (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t),
  /** sobe e desce uma vez em [0, 1], 0 nas pontas */
  arco: (t: number) => Math.sin(Math.PI * clamp(t))
}

/**
 * Gerador pseudoaleatorio determinista (mulberry32). As agendas de piscadas e de
 * sacadas sao sorteadas uma vez, no carregamento do modulo, com sementes fixas:
 * dois Brotos na mesma pagina, ou o mesmo Broto exportado duas vezes, fazem
 * exatamente os mesmos gestos.
 */
export function sorteio(semente: number) {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Arredonda para escrever caminhos SVG curtos e estaveis. */
export const n = (v: number) => +v.toFixed(3)

/** Mistura duas cores hexadecimais (#rrggbb). */
export function misturaHex(de: string, para: string, t: number): string {
  const a = parseInt(de.slice(1), 16)
  const b = parseInt(para.slice(1), 16)
  const c = (s: number) =>
    Math.round(lerp((a >> s) & 255, (b >> s) & 255, clamp(t)))
      .toString(16)
      .padStart(2, '0')
  return `#${c(16)}${c(8)}${c(0)}`
}

export interface Ponto {
  x: number
  y: number
}

/**
 * Caminho fechado e liso por uma lista de pontos (Catmull-Rom convertido em
 * Bezier cubicas). E o unico jeito de desenhar curvas do motor: corpo, olhos e
 * orbitas passam todos por aqui.
 */
export function caminhoFechado(p: Ponto[], tensao = 1 / 6): string {
  const k = p.length
  if (k < 3) return ''
  let d = `M${n(p[0]!.x)} ${n(p[0]!.y)}`
  for (let i = 0; i < k; i++) {
    const p0 = p[(i - 1 + k) % k]!
    const p1 = p[i]!
    const p2 = p[(i + 1) % k]!
    const p3 = p[(i + 2) % k]!
    d +=
      `C${n(p1.x + (p2.x - p0.x) * tensao)} ${n(p1.y + (p2.y - p0.y) * tensao)} ` +
      `${n(p2.x - (p3.x - p1.x) * tensao)} ${n(p2.y - (p3.y - p1.y) * tensao)} ` +
      `${n(p2.x)} ${n(p2.y)}`
  }
  return `${d}Z`
}

/** Caminho aberto e liso, para tracos (orbitas, glifos curvos). */
export function caminhoAberto(p: Ponto[], tensao = 1 / 6): string {
  const k = p.length
  if (k < 2) return ''
  let d = `M${n(p[0]!.x)} ${n(p[0]!.y)}`
  for (let i = 0; i < k - 1; i++) {
    const p0 = p[Math.max(0, i - 1)]!
    const p1 = p[i]!
    const p2 = p[i + 1]!
    const p3 = p[Math.min(k - 1, i + 2)]!
    d +=
      `C${n(p1.x + (p2.x - p0.x) * tensao)} ${n(p1.y + (p2.y - p0.y) * tensao)} ` +
      `${n(p2.x - (p3.x - p1.x) * tensao)} ${n(p2.y - (p3.y - p1.y) * tensao)} ` +
      `${n(p2.x)} ${n(p2.y)}`
  }
  return d
}

/** Matriz afim 2D [a b c d e f], na ordem do `matrix()` do SVG. */
export type Matriz = [number, number, number, number, number, number]

export const identidade = (): Matriz => [1, 0, 0, 1, 0, 0]

/** m1 · m2: aplica m2 primeiro, depois m1. */
export function multiplica(m1: Matriz, m2: Matriz): Matriz {
  const [a1, b1, c1, d1, e1, f1] = m1
  const [a2, b2, c2, d2, e2, f2] = m2
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1
  ]
}

export const translada = (x: number, y: number): Matriz => [1, 0, 0, 1, x, y]
export const escala = (sx: number, sy = sx): Matriz => [sx, 0, 0, sy, 0, 0]
export function gira(graus: number): Matriz {
  const r = (graus * Math.PI) / 180
  const c = Math.cos(r)
  const s = Math.sin(r)
  return [c, s, -s, c, 0, 0]
}

export function aplica(m: Matriz, p: Ponto): Ponto {
  return { x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] }
}

/** Inversa de uma matriz 2D afim. */
export function inversa(m: Matriz): Matriz {
  const [a, b, c, d, e, f] = m
  const det = a * d - b * c
  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det]
}

export const matrizSvg = (m: Matriz) => `matrix(${m.map(n).join(' ')})`
