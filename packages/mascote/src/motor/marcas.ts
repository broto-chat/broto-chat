/**
 * As marcas: tudo o que o Broto desenha alem do corpo e dos olhos (aneis,
 * pontinhos, o "!", os "Z", estrelinhas, a orbita). Coordenadas no viewBox,
 * relativas ao centro do corpo: o desenho acompanha o corpo quando ele pula.
 */
import { caminhoAberto, caminhoFechado, n, R, TAU, type Ponto } from './base'

/** Cores por papel; o renderizador troca pelo tom certo da cor escolhida. */
export type Cor = 'corpo' | 'olho' | 'claro' | 'lilas' | 'aviso' | 'alerta'

export type Marca =
  | { k: 'anel'; cx: number; cy: number; r: number; w: number; a: number; cor: Cor }
  | { k: 'traco'; d: string; w: number; a: number; cor: Cor }
  | { k: 'forma'; d: string; a: number; cor: Cor }
  | { k: 'ponto'; cx: number; cy: number; r: number; a: number; cor: Cor; borda?: boolean }

/** Leva pontos desenhados em unidades de 1 para o lugar: centro, tamanho e giro. */
function coloca(pts: Ponto[], x: number, y: number, s: number, graus = 0): Ponto[] {
  const r = (graus * Math.PI) / 180
  const c = Math.cos(r)
  const si = Math.sin(r)
  return pts.map((p) => ({ x: x + (p.x * c - p.y * si) * s, y: y + (p.x * si + p.y * c) * s }))
}

const polilinha = (pts: Ponto[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${n(p.x)} ${n(p.y)}`).join('')

/** A letra Z dos que dormem, como um traco so. */
export function ze(x: number, y: number, s: number, a: number, graus = -8): Marca {
  const pts = coloca(
    [
      { x: -0.5, y: -0.5 },
      { x: 0.5, y: -0.5 },
      { x: -0.5, y: 0.5 },
      { x: 0.5, y: 0.5 }
    ],
    x,
    y,
    s,
    graus
  )
  return { k: 'traco', d: polilinha(pts), w: s * 0.22, a, cor: 'olho' }
}

/** O ponto de exclamacao: uma barra e um ponto. */
export function exclamacao(x: number, y: number, s: number, a: number, graus: number): Marca[] {
  const barra = coloca(
    [
      { x: 0, y: -0.6 },
      { x: 0, y: 0.18 }
    ],
    x,
    y,
    s,
    graus
  )
  const ponto = coloca([{ x: 0, y: 0.56 }], x, y, s, graus)[0]!
  return [
    { k: 'traco', d: polilinha(barra), w: s * 0.3, a, cor: 'alerta' },
    { k: 'ponto', cx: ponto.x, cy: ponto.y, r: s * 0.16, a, cor: 'alerta' }
  ]
}

/** Estrela de quatro pontas, para comemorar. */
export function estrela(x: number, y: number, s: number, a: number, graus = 0): Marca {
  const pts: Ponto[] = []
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? 1 : 0.28
    const ang = (i / 8) * TAU - Math.PI / 2
    pts.push({ x: Math.cos(ang) * r, y: Math.sin(ang) * r })
  }
  return { k: 'forma', d: caminhoFechado(coloca(pts, x, y, s, graus), 0.05), a, cor: 'claro' }
}

/** Gota de suor, ponta para cima. */
export function gota(x: number, y: number, s: number, a: number): Marca {
  const pts: Ponto[] = []
  for (let i = 0; i < 24; i++) {
    const t = (i / 24) * TAU
    // circulo embaixo puxado numa ponta em cima
    const puxa = Math.max(0, -Math.sin(t)) ** 3
    pts.push({ x: Math.cos(t) * 0.5 * (1 - puxa * 0.85), y: Math.sin(t) * 0.5 - puxa * 0.55 })
  }
  return { k: 'forma', d: caminhoFechado(coloca(pts, x, y, s)), a, cor: 'claro' }
}

export interface Orbita {
  /** raios da elipse, em fracao de R */
  rx: number
  ry: number
  /** inclinacao da elipse, em graus */
  inclina: number
}

/**
 * Um arco que corre numa orbita em volta do corpo, cortado em pedacos da frente
 * e de tras: o de tras e desenhado antes do corpo e some atras dele.
 * `cabeca` e o angulo da ponta, `comprimento` quanto de arco ela arrasta.
 */
export function arcoEmOrbita(
  o: Orbita,
  cabeca: number,
  comprimento: number,
  largura: number,
  cor: Cor
): { atras: Marca[]; frente: Marca[] } {
  const inc = (o.inclina * Math.PI) / 180
  const ci = Math.cos(inc)
  const si = Math.sin(inc)
  const em = (th: number) => {
    const x = Math.cos(th) * o.rx * R
    const y = Math.sin(th) * o.ry * R
    return { x: x * ci - y * si, y: x * si + y * ci, frente: Math.sin(th) > 0 }
  }
  const atras: Marca[] = []
  const frente: Marca[] = []
  // tres trechos com opacidade crescente: o rastro esmaece para tras
  const trechos = 3
  const passos = 8
  for (let k = 0; k < trechos; k++) {
    const a0 = cabeca - comprimento * (1 - k / trechos)
    const a1 = cabeca - comprimento * (1 - (k + 1) / trechos)
    let lado: boolean | null = null
    let pts: Ponto[] = []
    const fecha = () => {
      if (pts.length > 1) {
        const m: Marca = { k: 'traco', d: caminhoAberto(pts), w: largura * R, a: 0.3 + 0.7 * ((k + 1) / trechos), cor }
        ;(lado ? frente : atras).push(m)
      }
    }
    for (let i = 0; i <= passos; i++) {
      const p = em(a0 + ((a1 - a0) * i) / passos)
      if (lado !== null && p.frente !== lado) {
        pts.push({ x: p.x, y: p.y })
        fecha()
        pts = []
      }
      lado = p.frente
      pts.push({ x: p.x, y: p.y })
    }
    fecha()
  }
  const ponta = em(cabeca)
  ;(ponta.frente ? frente : atras).push({ k: 'ponto', cx: ponta.x, cy: ponta.y, r: largura * R * 1.05, a: 1, cor })
  return { atras, frente }
}
