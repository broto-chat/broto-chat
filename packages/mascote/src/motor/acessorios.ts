/**
 * Acessorios do Broto: chapeus em 3D no alto da flor (gorro de Natal e chapeu de bruxa).
 *
 * Cada chapeu e um modelo 3D proprio (src/chapeu3d/), desenhado ao vivo pela
 * interface. O motor nao conhece o 3D: ele so sabe onde o chapeu assenta, o
 * tamanho, o encaixe e as medidas da geometria (src/motor/chapeus3d.ts, gerado
 * por `pnpm chapeus`). Com isso ele decide, a cada
 * quadro, a matriz do chapeu e quais fotos mostrar.
 *
 * O repere do chapeu tem a origem no ponto onde ele assenta, x para a direita e
 * y para baixo, na mesma escala do corpo (R = 100).
 */
import { MEDIDAS_CHAPEU } from './chapeus3d'

export type AcessorioId = 'nenhum' | 'natal' | 'bruxa'

export interface AcessorioDef {
  id: AcessorioId
  /**
   * Onde o chapeu assenta, em fracao do raio do alto da flor: menos de 1 afunda o
   * chapeu na petala de cima, que fica escondida por ele.
   */
  assento: number
  /** quanto o chapeu acompanha o giro da cabeca (0 a 1) */
  giro: number
  /** tamanho do chapeu no corpo */
  escala: number
  /** inclinacao propria, em graus (positivo = horario), e deslocamento lateral, em unidades */
  inclinacao: number
  dx: number
}

/**
 * O encaixe de cada chapeu. O gorro desce ate logo acima dos olhos e abraca a
 * cabeca: a barra cobre a largura da flor nessa altura. O chapeu de bruxa pousa
 * mais alto, com a aba larga passando da cabeca dos dois lados.
 */
export const ACESSORIOS: AcessorioDef[] = [
  { id: 'nenhum', assento: 0, giro: 0, escala: 1, inclinacao: 0, dx: 0 },
  { id: 'natal', assento: 0.47, giro: 1, escala: 1, inclinacao: -3, dx: -2 },
  { id: 'bruxa', assento: 0.72, giro: 1, escala: 0.9, inclinacao: -3, dx: -2 }
]

export const ACESSORIO_BY_ID = new Map<string, AcessorioDef>(ACESSORIOS.map((a) => [a.id, a]))
export const DEFAULT_ACESSORIO: AcessorioId = 'nenhum'

/** Medidas da geometria de um chapeu (base, topo, meia largura da base, largura, contorno), ja na escala do encaixe. */
export function medidasDe(id: string) {
  const def = ACESSORIO_BY_ID.get(id)
  const m = MEDIDAS_CHAPEU[id]
  if (!def || !m) return null
  const k = def.escala
  return {
    fundo: m.fundo * k,
    topo: m.topo * k,
    meiaLargura: m.meiaLargura * k,
    largura: m.largura * k,
    colunasBase: m.colunasBase.map((x) => x * k),
    basePorVista: m.basePorVista.map((y) => (y <= -999 ? y : y * k)),
    contorno: m.contorno.map(([x, y]) => [x * k, y * k] as [number, number])
  }
}

/**
 * Teto dos chapeus: quanto o desenho pode subir acima do centro do corpo, em
 * unidades do viewBox. Passa do viewBox (158) de proposito: o chapeu sai por cima
 * do quadro, o `<svg>` deixa transbordar e a exportacao sobe o quadro ate aqui.
 * Um teste garante que nenhum chapeu passa disso em nenhuma acao.
 */
export const TETO_CHAPEU = 214
