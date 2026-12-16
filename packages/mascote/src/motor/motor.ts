/**
 * O motor do Broto.
 *
 * `amostra(t)` diz como o Broto esta no instante `t`. Ela so le o que foi
 * combinado antes (acao atual e anterior, expressao, mira do olhar) e o relogio
 * que recebe: nao guarda nada, nao le `Date.now()`. Por isso a mesma chamada
 * devolve sempre o mesmo quadro, e a pagina pode congelar, voltar e exportar.
 *
 * O unico estado que evolui por conta propria e a mira do olhar que segue o
 * ponteiro: ela persegue o alvo, e uma perseguicao depende do quadro anterior.
 * Fica isolada em `mira()`, chamada pelo renderizador antes de amostrar.
 */
import { aplica, clamp, type Ponto, curvas, escala, gira, inversa, lerp, multiplica, R, translada, matrizSvg, type Matriz } from './base'
import { ACESSORIO_BY_ID, DEFAULT_ACESSORIO, medidasDe, type AcessorioId } from './acessorios'
import { ANGULOS_CHAPEU, ARFAGENS_CHAPEU } from './chapeus3d'
import { STATE_BY_ID, type PoseAcao, type StateId } from './acoes'
import { misturaExpressao, NEUTRA, type Expressao } from './expressoes'
import { caminhoDoCorpo, contorno, CORPO_REPOUSO, misturaCorpo, raioDaFlor, type PoseCorpo } from './forma'
import type { Marca } from './marcas'
import {
  ARFAGEM_MAX,
  caminhoDoOlho,
  GUINADA_MAX,
  matrizDoOlho,
  misturaOlho,
  misturaPar,
  type FormaOlho,
  type ParDeOlhos
} from './olhos'
import { pesoDaReacao, REACAO_BY_ID, type ReacaoDef } from './reacoes'
import { persegue, piscada, sacada, PERSEGUE } from './vida'

export interface Olhar {
  guinada: number
  arfagem: number
}

/** Um quadro pronto para desenhar. Coordenadas no viewBox (±158). */
export interface Quadro {
  corpo: string
  alphaCorpo: number
  /** giro 3D do corpo: x e y de -0.7 a 0.7, ox/oy o deslocamento em unidades */
  giro: { x: number; y: number; ox: number; oy: number }
  olhos: { d: string; matriz: string; m: Matriz }[]
  /** centro das marcas: o corpo pulando leva as marcas junto */
  ancora: { x: number; y: number }
  atras: Marca[]
  frente: Marca[]
  /** sombra no chao: centro x e escala (encolhe quando o corpo sobe) */
  sombra: { x: number; s: number }
  /**
   * chapeu no alto da flor, ja posto no lugar; `null` sem acessorio. A matriz poe
   * o desenho do chapeu (a caixa dele em `CAIXA_CHAPEU`) no corpo; o giro e a arfagem dizem
   * em que pose desenhar o chapeu 3D, e `vistas`, que fotos usar sem 3D. `base` e a
   * base do chapeu no repere dele, coluna a coluna (`colunasBase` das medidas),
   * para o giro e a arfagem atuais; `fundo`, a base no meio (deitado, a frente sobe).
   */
  acessorio: {
    matriz: string
    m: Matriz
    /** pose do chapeu 3D, em graus: giro da cabeca e arfagem (negativa olhando para cima) */
    giro: number
    arfagem: number
    vistas: VistaChapeu[]
    fundo: number
    base: number[]
    /**
     * a cabeca no repere do chapeu (y para baixo): centro e raios da elipse do corpo,
     * e a silhueta de verdade dele (x e y seguidos)
     */
    cabeca: { x: number; y: number; rx: number; ry: number; silhueta: number[] }
  } | null
}

interface Resolvida {
  corpo: PoseCorpo
  olhar: Olhar
  olhos: ParDeOlhos
  abertura: [number, number]
  pisca: number
  vagueia: number
  segue: number
  atras: Marca[]
  frente: Marca[]
}

/**
 * Uma foto do chapeu a mostrar quando ele nao e desenhado ao vivo (guia, sem
 * WebGL): `i` e o indice em `ANGULOS_CHAPEU`, `a` a opacidade. Entre dois angulos,
 * o de baixo fica inteiro e o de cima aparece aos poucos: nada fica transparente
 * no meio da troca.
 */
export interface VistaChapeu {
  i: number
  a: number
}

/** Posicao fracionaria de `v` numa lista crescente: indice de baixo e fracao ate o de cima. */
function entre(lista: number[], v: number): [number, number] {
  const passo = (lista[lista.length - 1]! - lista[0]!) / (lista.length - 1)
  const f = clamp((v - lista[0]!) / passo, 0, lista.length - 1)
  const i = Math.min(Math.floor(f), lista.length - 2)
  return [i, f - i]
}

/** Giro da cabeca em graus, como o chapeu e fotografado e desenhado: 0,7 de giro e o ultimo angulo. */
const grausDoGiro = (g: number) => clamp(g / 0.7, -1, 1) * ANGULOS_CHAPEU[ANGULOS_CHAPEU.length - 1]!

/** As fotos do chapeu para o giro `g` da cabeca (-0,7 a 0,7, o mesmo do corpo). */
function vistasDoGiro(g: number): VistaChapeu[] {
  const [c, fc] = entre(ANGULOS_CHAPEU, grausDoGiro(g))
  if (fc > 0.98) return [{ i: c + 1, a: 1 }]
  return fc < 0.02 ? [{ i: c, a: 1 }] : [{ i: c, a: 1 }, { i: c + 1, a: fc }]
}

/**
 * A base do chapeu coluna a coluna de x (as `colunasBase` das medidas) para o giro
 * e a arfagem atuais, entre as quatro fotos vizinhas. Coluna sem chapeu: -999.
 */
function baseDaVista(med: { colunasBase: number[]; basePorVista: number[] }, g: number, arf: number): number[] {
  const n = ANGULOS_CHAPEU.length
  const k = med.colunasBase.length
  const [c, fc] = entre(ANGULOS_CHAPEU, grausDoGiro(g))
  const [l, fl] = entre(ARFAGENS_CHAPEU, arf)
  const foto = (li: number, ci: number, x: number) => med.basePorVista[(li * n + ci) * k + x]!
  // onde uma das fotos nao tem chapeu, vale a outra: a base nunca some no meio da troca
  const mistura = (a: number, b: number, f: number) => (a <= -999 ? b : b <= -999 ? a : lerp(a, b, f))
  return med.colunasBase.map((_, x) =>
    mistura(mistura(foto(l, c, x), foto(l, c + 1, x), fc), mistura(foto(l + 1, c, x), foto(l + 1, c + 1, x), fc), fl)
  )
}

/** A base do chapeu na posicao `x` do repere dele (-999 onde nao ha chapeu). */
export function baseEm(colunas: number[], base: number[], x: number): number {
  const passo = colunas[1]! - colunas[0]!
  const f = (x - colunas[0]!) / passo
  if (f < -0.5 || f > colunas.length - 0.5) return -999
  const i = clamp(Math.floor(f), 0, colunas.length - 2)
  const t = clamp(f - i, 0, 1)
  const a = base[i]!
  const b = base[i + 1]!
  // perto da ponta, vale a coluna que tem chapeu (a mais baixa das duas, por garantia)
  if (a <= -999 || b <= -999) return Math.max(a, b)
  return lerp(a, b, t)
}

/** Raio da cabeca para esconder o chapeu atras dela: o raio medio da flor (0,9 a 1,06). */
const RAIO_CABECA = 0.98

/** Espaco minimo entre a base do chapeu e o alto dos olhos. */
const FOLGA_OLHOS = 0.04 * R

/** Os cantos da caixa de um olho no referencial do corpo (a capsula, ja projetada). */
function cantosDoOlho(f: FormaOlho, lado: -1 | 1, guinada: number, arfagem: number, abertura: number): Ponto[] {
  const m = matrizDoOlho(f, lado, guinada, arfagem, abertura)
  const w = (f.w * R) / 2
  const h = (Math.max(f.h * (1 - 0.15 * f.sorriso), f.w) * R) / 2
  return [-w, w].flatMap((x) => [-h, h].map((y) => aplica(m, { x, y })))
}

/** Duracao da troca de expressao. */
const TROCA_EXPRESSAO = 0.35

export class Motor {
  private atual: StateId
  private desde = 0
  private anterior: { id: StateId; desde: number } | null = null
  private congelada: Resolvida | null = null

  private expr: Expressao
  private chapeu: AcessorioId = DEFAULT_ACESSORIO
  /** reacao em curso: comeca em `desde` e acaba sozinha depois da duracao dela */
  private reacao: { def: ReacaoDef; desde: number } | null = null
  /**
   * Defasagem da agenda de piscadas e sacadas, em segundos. A agenda tem semente
   * fixa (exportacao reprodutivel); com defasagens diferentes, varios Brotos na
   * mesma tela nao piscam nem olham para o mesmo lado ao mesmo tempo.
   */
  private defasagem = 0
  private exprAntes: Expressao | null = null
  private exprDesde = 0

  /** mira do olhar que segue o ponteiro, e quanto ela pesa (0 a 1) */
  private miraAtual: Olhar = { guinada: 0, arfagem: 0 }
  private peso = 0
  private ultimaMira: number | null = null

  constructor(estado: StateId = 'idle', expressao: Expressao | null = null) {
    this.atual = estado
    this.expr = expressao ?? NEUTRA
  }

  /**
   * Da a este Broto a sua propria agenda de piscadas e sacadas: a mesma `semente`
   * da sempre a mesma agenda, sementes diferentes dao agendas diferentes. 0 e a
   * agenda padrao.
   */
  setSemente(semente: number) {
    // passo irracional: sementes vizinhas caem em pontos bem distantes da agenda
    this.defasagem = semente ? ((Math.abs(semente) * 97.31) % 600) + 13.7 : 0
  }

  /** Troca o acessorio. Nao tem transicao: o chapeu aparece ou some de uma vez. */
  setAcessorio(id: string | null) {
    this.chapeu = ACESSORIO_BY_ID.has(id ?? '') ? (id as AcessorioId) : DEFAULT_ACESSORIO
  }

  get acessorio(): AcessorioId {
    return this.chapeu
  }

  get state(): StateId {
    return this.atual
  }

  /** Troca de acao no instante `t`, com transicao. */
  setState(id: StateId, t: number) {
    if (id === this.atual) return
    const def = STATE_BY_ID.get(this.atual)!
    // trocar no meio de uma transicao: parte do que estava na tela, congelado
    this.congelada = this.anterior && t - this.desde < def.morph ? this.resolve(t) : null
    this.anterior = { id: this.atual, desde: this.desde }
    this.atual = id
    this.desde = t
  }

  /** Troca sem transicao nem historico (voltar a fita, por exemplo). */
  reset(id: StateId, t: number) {
    this.atual = id
    this.desde = t
    this.anterior = null
    this.congelada = null
  }

  /** Troca de expressao; `imediato` pula a transicao (desenho congelado). */
  setExpression(e: Expressao | null, t: number, imediato = false) {
    const nova = e ?? NEUTRA
    if (nova.id === this.expr.id) return
    this.exprAntes = imediato ? null : this.expressaoEm(t)
    this.expr = nova
    this.exprDesde = t
  }

  /**
   * Aponta o olhar para `alvo` (radianos) ou solta (`null`). Chamado a cada quadro
   * pelo renderizador enquanto o olhar segue algo; a perseguicao e suave e
   * independente da taxa de quadros.
   */
  mira(alvo: Olhar | null, t: number, constante = PERSEGUE) {
    const dt = this.ultimaMira === null ? 0 : t - this.ultimaMira
    this.ultimaMira = t
    const destino = alvo ?? { guinada: 0, arfagem: 0 }
    this.miraAtual = alvo || this.peso > 0 ? persegue(this.miraAtual, destino, dt, constante) : destino
    const k = constante <= 0 ? 1 : 1 - Math.exp(-Math.max(0, dt) / (constante * 2.5))
    this.peso = lerp(this.peso, alvo ? 1 : 0, k)
    if (!alvo && this.peso < 0.002) this.peso = 0
  }

  private expressaoEm(t: number): Expressao {
    if (!this.exprAntes) return this.expr
    const p = clamp((t - this.exprDesde) / TROCA_EXPRESSAO)
    if (p >= 1) return this.expr
    return misturaExpressao(this.exprAntes, this.expr, curvas.saida(p))
  }

  private resolveAcao(id: StateId, local: number, e: Expressao): Resolvida {
    const def = STATE_BY_ID.get(id)!
    const p: PoseAcao = def.pose(Math.max(0, local), e)
    return {
      corpo: { ...CORPO_REPOUSO, ...p.corpo },
      olhar: p.olhar ?? e.olhar,
      olhos: p.olhos ?? e.olhos,
      abertura: p.abertura ?? [1, 1],
      pisca: (p.pisca ?? true) ? 1 : 0,
      vagueia: p.vagueia ?? 0,
      segue: def.baseFace ? 1 : 0,
      atras: p.atras ?? [],
      frente: p.frente ?? []
    }
  }

  /** A pose composta no instante `t`: acao atual fundida com a anterior. */
  private resolve(t: number): Resolvida {
    const e = this.expressaoEm(t)
    const agora = this.resolveAcao(this.atual, t - this.desde, e)
    if (!this.anterior) return agora
    const def = STATE_BY_ID.get(this.atual)!
    const w = def.morph > 0 ? curvas.saida(clamp((t - this.desde) / def.morph)) : 1
    if (w >= 1) return agora
    const antes = this.congelada ?? this.resolveAcao(this.anterior.id, t - this.anterior.desde, e)
    const fade = (m: Marca[], a: number): Marca[] => m.map((x) => ({ ...x, a: x.a * a }))
    return {
      corpo: misturaCorpo(antes.corpo, agora.corpo, w),
      olhar: {
        guinada: lerp(antes.olhar.guinada, agora.olhar.guinada, w),
        arfagem: lerp(antes.olhar.arfagem, agora.olhar.arfagem, w)
      },
      olhos: misturaPar(antes.olhos, agora.olhos, w),
      abertura: [lerp(antes.abertura[0], agora.abertura[0], w), lerp(antes.abertura[1], agora.abertura[1], w)],
      pisca: lerp(antes.pisca, agora.pisca, w),
      vagueia: lerp(antes.vagueia, agora.vagueia, w),
      segue: lerp(antes.segue, agora.segue, w),
      atras: [...fade(antes.atras, 1 - w), ...fade(agora.atras, w)],
      frente: [...fade(antes.frente, 1 - w), ...fade(agora.frente, w)]
    }
  }

  /** O quadro no instante `t`. */
  /**
   * Toca a reacao `id` a partir de `t`, por cima da acao atual; uma nova reacao
   * substitui a anterior. Devolve `false` se a reacao nao existe.
   */
  reage(id: string, t: number): boolean {
    const def = REACAO_BY_ID.get(id)
    if (!def) return false
    this.reacao = { def, desde: t }
    return true
  }

  /** Interrompe a reacao em curso (sem transicao: use entre quadros parados). */
  paraReacao() {
    this.reacao = null
  }

  /** A reacao que toca em `t` e o peso dela agora, ou `null`. */
  reacaoEm(t: number): { id: string; peso: number; segue: boolean } | null {
    if (!this.reacao) return null
    const peso = pesoDaReacao(this.reacao.def, t - this.reacao.desde)
    return peso > 0 ? { id: this.reacao.def.id, peso, segue: !!this.reacao.def.segue } : null
  }

  /**
   * Mistura a reacao em curso por cima da pose resolvida. O corpo da reacao e um
   * ajuste (soma ou multiplica), o olhar e a abertura sao alvos, os olhos sao
   * ajustes de forma; tudo pesado pelo envelope da reacao.
   */
  private comReacao(p: Resolvida, t: number): Resolvida {
    if (!this.reacao) return p
    const { def, desde } = this.reacao
    const u = t - desde
    const w = pesoDaReacao(def, u)
    if (w <= 0) return p
    const r = def.pose(u)
    const corpo = { ...p.corpo }
    for (const [k, v] of Object.entries(r.corpo ?? {}) as [keyof PoseCorpo, number][]) {
      if (k === 'sx' || k === 'sy' || k === 'petala') corpo[k] = p.corpo[k] * lerp(1, v, w)
      // giro pelo caminho mais curto: um rodopio de 360° nao se desfaz ao sair
      else if (k === 'rot') corpo.rot = p.corpo.rot + w * (((((v + 180) % 360) + 360) % 360) - 180)
      else corpo[k] = p.corpo[k] + w * v
    }
    const olhos = r.olhos
      ? ([0, 1] as const).map((i) => {
          const o = p.olhos[i]
          const alvo = { ...o }
          for (const [k, v] of Object.entries(r.olhos![i]) as [keyof typeof o, number][]) alvo[k] = v
          return misturaOlho(o, alvo, w)
        })
      : p.olhos
    const fade = (m: Marca[]) => m.map((x) => ({ ...x, a: x.a * w }))
    return {
      corpo,
      olhar: r.olhar
        ? { guinada: lerp(p.olhar.guinada, r.olhar.guinada, w), arfagem: lerp(p.olhar.arfagem, r.olhar.arfagem, w) }
        : p.olhar,
      olhos: olhos as Resolvida['olhos'],
      abertura: r.abertura
        ? [lerp(p.abertura[0], r.abertura[0], w), lerp(p.abertura[1], r.abertura[1], w)]
        : p.abertura,
      pisca: r.pisca === false ? p.pisca * (1 - w) : p.pisca,
      // reacao roteirizada nao vagueia; a que segue o ponteiro passa a seguir
      vagueia: p.vagueia * (1 - w),
      segue: def.segue ? lerp(p.segue, 1, w) : p.segue * (1 - w),
      atras: [...p.atras, ...fade(r.atras ?? [])],
      frente: [...p.frente, ...fade(r.frente ?? [])]
    }
  }

  amostra(t: number): Quadro {
    const p = this.comReacao(this.resolve(t), t)
    const segue = this.peso * p.segue

    // olhar: o da acao, mais as sacadas ociosas, puxado para a mira do ponteiro
    const s = sacada(t + this.defasagem)
    const solto = 1 - segue
    let guinada = p.olhar.guinada + s.guinada * p.vagueia * solto
    let arfagem = p.olhar.arfagem + s.arfagem * p.vagueia * solto
    guinada = lerp(guinada, this.miraAtual.guinada, segue)
    arfagem = lerp(arfagem, this.miraAtual.arfagem, segue)
    guinada = clamp(guinada, -GUINADA_MAX, GUINADA_MAX)
    arfagem = clamp(arfagem, -ARFAGEM_MAX, ARFAGEM_MAX)

    // giro 3D do corpo, tirado do olhar ja suavizado: o corpo nunca pula
    const gx = clamp(Math.sin(guinada) * 1.1, -0.7, 0.7)
    const gy = clamp(Math.sin(arfagem) * 1.1, -0.7, 0.7)
    const ox = gx * 0.1 * R
    const oy = gy * 0.06 * R
    const achata = Math.abs(gx) * 0.07

    const c = p.corpo
    const silhueta = contorno(c, achata, { x: ox, y: oy })
    const corpo = caminhoDoCorpo(silhueta)

    // os olhos andam presos ao corpo: mesma posicao, giro e deformacao
    const base: Matriz = multiplica(
      multiplica(translada(c.x * R + ox, c.y * R + oy), gira(c.rot)),
      escala(c.sx * (1 - achata), c.sy)
    )
    const auto = lerp(1, piscada(t + this.defasagem), p.pisca)
    const olhos = ([0, 1] as const).map((i) => {
      const lado = i === 0 ? -1 : 1
      const f = p.olhos[i]!
      const m = multiplica(base, matrizDoOlho(f, lado, guinada, arfagem, Math.min(p.abertura[i]!, auto)))
      return { d: caminhoDoOlho(f, lado), matriz: matrizSvg(m), m }
    })

    // os olhos no referencial do corpo, abertos como a acao pede: a piscada
    // fica de fora, senao o chapeu subiria e desceria a cada piscada
    const cantos = ([0, 1] as const).flatMap((i) =>
      cantosDoOlho(p.olhos[i]!, i === 0 ? -1 : 1, guinada, arfagem, p.abertura[i]!)
    )

    return {
      acessorio: this.poeChapeu(base, c, gx, gy, arfagem, cantos, silhueta),
      corpo,
      alphaCorpo: c.alpha,
      giro: { x: gx, y: gy, ox, oy },
      olhos,
      ancora: { x: c.x * R, y: c.y * R },
      atras: p.atras,
      frente: p.frente,
      sombra: { x: c.x * R + ox * 0.8, s: clamp(1 + c.y * 2.2, 0.55, 1.05) * (1 - Math.abs(gx) * 0.08) }
    }
  }

  /**
   * Leva o chapeu para o alto da flor. Ele herda a matriz do corpo (pulo, giro,
   * esticar e achatar) e assenta no raio de verdade do topo, que muda quando as
   * petalas giram ou viram disco. O giro 3D o inclina e o empurra um pouco para
   * o lado do olhar, e so estreita: como os olhos, nunca cresce ao virar.
   */
  private poeChapeu(
    base: Matriz,
    c: PoseCorpo,
    gx: number,
    gy: number,
    arfagem: number,
    olhos: Ponto[],
    silhueta: Ponto[]
  ): Quadro['acessorio'] {
    const def = ACESSORIO_BY_ID.get(this.chapeu)
    const med = medidasDe(this.chapeu)
    if (!def || !med || def.id === 'nenhum') return null
    const k = def.giro
    // o encaixe proprio do chapeu, mais o giro da cabeca: as fotos ja mostram o
    // chapeu virado, entao aqui so uma inclinacao leve e um passo para o lado
    const inclina = def.inclinacao + gx * 4 * k
    const hx = def.dx + gx * 0.06 * R * k
    // olhando para cima o gorro deita para tras com a cabeca, em vez de subir: o
    // desenho 3D faz a inclinacao, e o ponto de assento gira em volta do centro da
    // cabeca, o que so o aproxima um pouco do centro
    const arf = clamp((arfagem * 180) / Math.PI, ARFAGENS_CHAPEU[0]!, ARFAGENS_CHAPEU[ARFAGENS_CHAPEU.length - 1]!) * k
    const assento = -raioDaFlor(-Math.PI / 2, c.petala, c.giroPetala) * R * def.assento
    let y = assento * Math.cos((arf * Math.PI) / 180) + gy * 0.06 * R
    const base_ = baseDaVista(med, gx * k, arf)
    // ...e nunca desce sobre os olhos. No repere do chapeu (girado de `inclina`),
    // cada canto de olho tem de ficar abaixo da base naquela coluna: isso da a
    // altura maxima. Deitado, a frente da barra sobe e o chapeu quase nao precisa subir.
    const rad = (inclina * Math.PI) / 180
    const cos = Math.cos(rad)
    const sen = Math.sin(rad)
    for (const o of olhos) {
      const fundo = baseEm(med.colunasBase, base_, (o.x - hx) * cos)
      if (fundo > -999) y = Math.min(y, o.y - (fundo + FOLGA_OLHOS + sen * (o.x - hx)) / cos)
    }
    const fundo = baseEm(med.colunasBase, base_, 0)
    const m = multiplica(base, multiplica(translada(hx, y), multiplica(gira(inclina), escala(def.escala))))
    // a cabeca no repere do chapeu: quem desenha o chapeu em 3D esconde o que fica
    // atras dela. Ela nao deita com o chapeu: o corpo do Broto e desenhado de frente.
    // A silhueta e o contorno de verdade do corpo (pontos alternados, x e y seguidos)
    const paraChapeu = inversa(m)
    const contornoNoChapeu = silhueta.filter((_, i) => i % 2 === 0).flatMap((q) => {
      const l = aplica(paraChapeu, q)
      return [Math.round(l.x * 10) / 10, Math.round(l.y * 10) / 10]
    })
    const volta = multiplica(paraChapeu, base)
    const centro = aplica(volta, { x: 0, y: 0 })
    const raio = (p: Ponto) => Math.hypot(p.x - centro.x, p.y - centro.y)
    const cabeca = {
      x: centro.x,
      y: centro.y,
      rx: raio(aplica(volta, { x: RAIO_CABECA * R, y: 0 })),
      ry: raio(aplica(volta, { x: 0, y: RAIO_CABECA * R })),
      silhueta: contornoNoChapeu
    }
    return { matriz: matrizSvg(m), m, giro: grausDoGiro(gx * k), arfagem: arf, vistas: vistasDoGiro(gx * k), fundo, base: base_, cabeca }
  }


}
