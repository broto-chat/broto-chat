/**
 * O Broto vivo, sem tela: o que o <broto-pet> da web faz em volta do motor (reações do catálogo,
 * ações e expressões por um tempo, toques seguidos, carinho, olhar parado, semente), puro e com o
 * relógio por fora. O app de celular desenha o quadro; a web segue com o Web Component do mascote.
 */

import { ACESSORIO_BY_ID } from './motor/acessorios'
import { STATE_BY_ID, type StateId } from './motor/acoes'
import { EXPRESSION_BY_ID } from './motor/expressoes'
import { Motor, type Olhar, type Quadro } from './motor/motor'
import { REACAO_BY_ID } from './motor/reacoes'
import { alvoDoPonteiro, olharParado } from './olhar'

/** Duração de cada ação tocada como reação, em segundos (a mesma do Web Component). */
const DURACAO: Partial<Record<StateId, number>> = {
  piscadinha: 1.4,
  notificacao: 1.8,
  alerta: 1.8,
  respondeu: 2.2,
  swirl: 1.6,
}

/** `semente` aceita um número ou qualquer texto (o id do agente): o mesmo hash do Web Component. */
export function sementeDe(v: string | number | null | undefined): number {
  if (v === null || v === undefined || v === '') return 0
  const n = Number(v)
  if (Number.isFinite(n)) return n
  const s = String(v)
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 0) % 100000 || 1
}

export interface OpcoesPet {
  estado?: string
  expressao?: string
  acessorio?: string
  semente?: string | number
  olhar?: string
}

/** A reação de um toque: feliz; vários seguidos, cada vez mais animado; demais, bravo. */
export function reacaoDoToque(vezes: number): string {
  return vezes >= 9
    ? 'colere'
    : vezes >= 6
      ? 'hilare'
      : vezes === 4
        ? 'piscadinha'
        : vezes >= 3
          ? 'excite'
          : 'heureux'
}

export class Pet {
  private motor: Motor
  private pedido: StateId = 'idle'
  private base = 'neutre'
  private emCima = false
  private olhar: Olhar | null = null
  /** o dedo em cima: o olhar segue o ponto (de -1 a 1 em volta do Broto) */
  private dedo: Olhar | null = null
  private carinho = { dist: 0, desde: 0, x: Number.NaN }
  /** reação em curso: troca estado ou expressão até o tempo acabar (em segundos do relógio) */
  private troca: { estado?: StateId; expressao?: string; ate: number } | null = null
  private toques: number[] = []
  /** força do último pulinho pedido; quem desenha consome com `pulo()` */
  private puloPendente = 0

  constructor(o: OpcoesPet = {}) {
    this.motor = new Motor('idle', null)
    this.configura(o, 0)
  }

  /** Estado, expressão, chapéu, semente e olhar; só o que mudou chega ao motor. */
  configura(o: OpcoesPet, t: number) {
    if (o.estado !== undefined)
      this.pedido = STATE_BY_ID.has(o.estado as StateId) ? (o.estado as StateId) : 'idle'
    if (o.expressao !== undefined) this.base = EXPRESSION_BY_ID.has(o.expressao) ? o.expressao : 'neutre'
    if (o.acessorio !== undefined) {
      const id = ACESSORIO_BY_ID.has(o.acessorio) ? o.acessorio : 'nenhum'
      if (id !== this.motor.acessorio) this.motor.setAcessorio(id)
    }
    if (o.semente !== undefined) this.motor.setSemente(sementeDe(o.semente))
    if (o.olhar !== undefined) this.olhar = olharParado(o.olhar)
    this.aplica(t)
  }

  /** O dedo em cima (segurando): atento, como o ponteiro em cima na web. */
  emCimaDe(sim: boolean, t: number) {
    this.emCima = sim
    if (!sim) this.dedo = null
    this.carinho = { dist: 0, desde: t, x: Number.NaN }
    this.aplica(t)
  }

  /** O dedo em `nx`, `ny` (-1 a 1 em volta do Broto): o olhar segue. */
  aponta(nx: number, ny: number) {
    this.dedo = alvoDoPonteiro(nx, ny)
  }

  /**
   * Carinho: o dedo vai e volta em cima do Broto. `x` em pontos, `lado` o tamanho do Broto.
   * Depois de andar quatro vezes o lado em 1,6 s, ele fica contente; devolve se ficou.
   */
  arrasta(x: number, lado: number, t: number): boolean {
    if (!this.emCima) return false
    if (t - this.carinho.desde > 1.6) this.carinho = { dist: 0, desde: t, x }
    this.carinho.dist += Number.isNaN(this.carinho.x) ? 0 : Math.abs(x - this.carinho.x)
    this.carinho.x = x
    if (this.carinho.dist <= Math.max(lado, 1) * 4 || this.motor.reacaoEm(t)) return false
    this.carinho = { dist: 0, desde: t, x }
    this.reage('heureux', t, 2)
    return true
  }

  /**
   * Reação curta. Um id do catálogo toca por cima do estado e volta sozinho; uma ação ou uma
   * expressão troca por um tempo, com um pulinho. Devolve se o id existe.
   */
  reage(id: string, t: number, segundos?: number): boolean {
    if (REACAO_BY_ID.has(id)) return this.motor.reage(id, t)
    const ehAcao = STATE_BY_ID.has(id as StateId)
    if (!ehAcao && !EXPRESSION_BY_ID.has(id)) return false
    const dur = segundos ?? (ehAcao ? (DURACAO[id as StateId] ?? 1.8) : 1.6)
    this.troca = { ...(ehAcao ? { estado: id as StateId } : { expressao: id }), ate: t + dur }
    this.puloPendente = ehAcao ? 1 : 0.7
    this.aplica(t)
    return true
  }

  /** Um toque: devolve quantos seguidos (em 2,5 s) e a reação que tocou. */
  toca(t: number): { vezes: number; reacao: string } {
    this.toques = [...this.toques.filter((x) => t - x < 2.5), t]
    const vezes = this.toques.length
    const reacao = reacaoDoToque(vezes)
    this.reage(reacao, t)
    return { vezes, reacao }
  }

  /** O pulinho pedido desde a última vez (0 = nenhum). */
  pulo(): number {
    const p = this.puloPendente
    this.puloPendente = 0
    return p
  }

  private aplica(t: number) {
    if (this.troca && this.troca.ate <= t) this.troca = null
    const estado = this.troca?.estado ?? this.pedido
    if (this.motor.state !== estado) this.motor.setState(estado, t)
    const expressao =
      this.troca?.expressao ?? (this.emCima && this.base === 'neutre' ? 'attentif' : this.base)
    this.motor.setExpression(EXPRESSION_BY_ID.get(expressao) ?? null, t)
  }

  /** O quadro no instante `t` (segundos de um relógio que só anda). */
  amostra(t: number): Quadro {
    if (this.troca && this.troca.ate <= t) this.aplica(t)
    const olha = STATE_BY_ID.get(this.motor.state)?.baseFace || this.motor.reacaoEm(t)?.segue
    this.motor.mira(olha ? (this.dedo ?? this.olhar) : null, t)
    return this.motor.amostra(t)
  }
}
