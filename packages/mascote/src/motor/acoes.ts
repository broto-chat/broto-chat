/**
 * As acoes do Broto: o que ele faz para mostrar em que pe esta o agente.
 *
 * Cada acao e uma funcao do tempo local (segundos desde que comecou) e da
 * expressao escolhida. Ela devolve so o que muda: corpo, olhar, forma dos olhos,
 * piscadas e marcas. O que ela nao diz vem do repouso, e o motor cuida da
 * transicao entre uma acao e outra.
 */
import { clamp, curvas, frac, R, TAU } from './base'
import type { Expressao } from './expressoes'
import { CORPO_REPOUSO, type PoseCorpo } from './forma'
import { arcoEmOrbita, estrela, exclamacao, gota, ze, type Marca } from './marcas'
import { par, type ParDeOlhos } from './olhos'
import { FECHADO, respira } from './vida'

export type StateId =
  | 'idle'
  | 'trabalhando'
  | 'pensando'
  | 'esperando'
  | 'notificacao'
  | 'alerta'
  | 'respondeu'
  | 'falhou'
  | 'conectando'
  | 'dormindo'
  | 'piscadinha'
  /** entrada da tela de ajustes: fica fora da sequencia */
  | 'swirl'

export interface PoseAcao {
  corpo?: Partial<PoseCorpo>
  /** desvio do olhar, em radianos; ausente = o da expressao */
  olhar?: { guinada: number; arfagem: number }
  /** forma dos olhos; ausente = a da expressao */
  olhos?: ParDeOlhos
  /** abertura de cada olho, 1 aberto; multiplica a piscada automatica */
  abertura?: [number, number]
  /** a piscada automatica vale nesta acao? */
  pisca?: boolean
  /** peso das sacadas ociosas, 0 a 1 */
  vagueia?: number
  atras?: Marca[]
  frente?: Marca[]
}

export interface StateDef {
  id: StateId
  /** quanto a acao dura quando a sequencia completa toca */
  duration: number
  /** duracao minima de um bloco desta acao na linha do tempo */
  minDuration?: number
  /** duracao da transicao de entrada, em segundos */
  morph: number
  /** o rosto e a expressao escolhida, e o olhar pode seguir o ponteiro */
  baseFace: boolean
  pose(t: number, expressao: Expressao): PoseAcao
}

const arco = curvas.arco
const saida = curvas.saida
const suave = curvas.suave

/** Respiracao somada a ajustes do corpo. */
function corpo(t: number, periodo: number, amplitude: number, extra: Partial<PoseCorpo> = {}): Partial<PoseCorpo> {
  const b = respira(t, periodo, amplitude)
  return {
    ...extra,
    sx: b.sx * (extra.sx ?? 1),
    sy: b.sy * (extra.sy ?? 1),
    y: b.y + (extra.y ?? 0)
  }
}

/** Pulo com antecipacao e aterrissagem: altura e deformacao num instante. */
function pulo(t: number, inicio: number, duracao: number, altura: number) {
  const q = (t - inicio) / duracao
  const prepara = t < inicio && t > inicio - 0.08 ? arco((t - inicio + 0.08) / 0.16) : 0
  const no_ar = q >= 0 && q <= 1 ? arco(q) : 0
  const pousa = q > 0.85 && q < 1.25 ? arco((q - 0.85) / 0.4) : 0
  return {
    y: -altura * no_ar,
    sy: 1 + 0.05 * no_ar - 0.07 * pousa - 0.05 * prepara,
    sx: 1 - 0.03 * no_ar + 0.05 * pousa + 0.04 * prepara
  }
}

export const STATES: StateDef[] = [
  {
    id: 'idle',
    duration: 2.4,
    morph: 0.45,
    baseFace: true,
    pose: (t, e) => {
      const pulinho = e.saltita * Math.abs(Math.sin(t * Math.PI * 2.2))
      const treme = e.treme ? Math.sin(t * 61) * e.treme + Math.sin(t * 43) * e.treme * 0.6 : 0
      return {
        corpo: corpo(t, 3.4, 0.013, {
          x: treme,
          y: (e.corpo.y ?? 0) - pulinho,
          sx: e.corpo.sx ?? 1,
          sy: e.corpo.sy ?? 1,
          rot: e.corpo.rot ?? 0
        }),
        vagueia: 1
      }
    }
  },

  {
    // lendo e escrevendo: olhos varrem de um lado a outro, aneis saem do corpo
    id: 'trabalhando',
    duration: 3,
    morph: 0.45,
    baseFace: false,
    pose: (t) => {
      const aneis: Marca[] = [0, 1, 2].map((k) => {
        const p = frac(t / 1.6 + k / 3)
        return {
          k: 'anel',
          cx: 0,
          cy: 0,
          r: R * (1.02 + 0.5 * p),
          w: 0.8 + 4 * (1 - p),
          a: 0.42 * (1 - p) ** 1.6 * clamp(p * 8),
          cor: 'corpo'
        }
      })
      return {
        corpo: corpo(t, 1.7, 0.02, { y: -0.012 * Math.abs(Math.sin(t * Math.PI * 2.2)) }),
        olhar: { guinada: Math.sin(t * 1.4) * 0.2, arfagem: 0.1 },
        olhos: par({ palpebra: 0.14, palpebraAng: 4 }),
        pisca: true,
        atras: aneis
      }
    }
  },

  {
    // olhando para cima e de lado, com bolhas de pensamento
    id: 'pensando',
    duration: 3,
    morph: 0.5,
    baseFace: false,
    pose: (t) => {
      const entra = saida(clamp(t / 0.4))
      const bolhas: Marca[] = [
        [0.62, -0.98, 0.045],
        [0.82, -1.18, 0.065],
        [1.07, -1.36, 0.09]
      ].map(([x, y, r], k) => {
        const pulso = arco(clamp(frac(t / 1.3 - k * 0.2) * 1.6))
        return { k: 'ponto', cx: x! * R, cy: y! * R, r: r! * R * (0.85 + 0.15 * pulso) * entra, a: (0.35 + 0.65 * pulso) * entra, cor: 'corpo' }
      })
      return {
        corpo: corpo(t, 3, 0.012, { rot: 5 + Math.sin(t * 1.2) * 1.5 }),
        olhar: { guinada: 0.26 + Math.sin(t * 0.8) * 0.05, arfagem: -0.24 },
        olhos: par({ palpebra: 0.1, palpebraAng: -6 }, {}, { tamanho: 1.05 }),
        pisca: true,
        frente: bolhas
      }
    }
  },

  {
    // esperando a vez: olha devagar de um lado ao outro, e o olhar mostra o giro
    id: 'esperando',
    duration: 3,
    morph: 0.45,
    baseFace: false,
    pose: (t) => {
      const lado = Math.sin(t * 1.25)
      const pontos: Marca[] = [-1, 0, 1].map((i, k) => {
        const sobe = arco(clamp(frac(t / 1.05 - k * 0.16) * 2.2))
        return { k: 'ponto', cx: i * 0.16 * R, cy: -1.3 * R - sobe * 0.08 * R, r: 0.045 * R, a: 0.4 + 0.6 * sobe, cor: 'corpo' }
      })
      return {
        corpo: corpo(t, 3.2, 0.014, { rot: -lado * 3, x: lado * 0.02 }),
        olhar: { guinada: lado * 0.45, arfagem: 0.02 },
        pisca: true,
        frente: pontos
      }
    }
  },

  {
    // chegou algo: pula, a pastilha estoura no ombro e ele olha para ela
    id: 'notificacao',
    duration: 2.6,
    minDuration: 1.2,
    morph: 0.35,
    baseFace: false,
    pose: (t) => {
      const p = pulo(t, 0, 0.42, 0.1)
      const q = clamp((t - 0.12) / 0.45)
      const raio = 0.15 * R * (1 + 0.28 * Math.sin(q * Math.PI) * (1 - q)) * saida(clamp(q * 3))
      const ang = (-42 * Math.PI) / 180
      const olha = suave(clamp((t - 0.15) / 0.2)) * (1 - suave(clamp((t - 1.5) / 0.4)))
      return {
        corpo: corpo(t, 3, 0.012, p),
        olhar: { guinada: 0.3 * olha, arfagem: -0.22 * olha },
        olhos: par({ tamanho: 1.05 }),
        pisca: true,
        frente: [{ k: 'ponto', cx: Math.cos(ang) * R, cy: Math.sin(ang) * R, r: raio, a: 1, cor: 'aviso', borda: true }]
      }
    }
  },

  {
    // susto: da um tranco, arregala e treme, com um "!" pulando
    id: 'alerta',
    duration: 2.2,
    minDuration: 1,
    morph: 0.25,
    baseFace: false,
    pose: (t) => {
      const amortece = Math.exp(-t * 2.4)
      const s = saida(clamp(t / 0.18)) * (1 + 0.2 * arco(clamp(t / 0.3)))
      const flash = clamp(t / 0.6)
      return {
        corpo: corpo(t, 2, 0.014, {
          y: -0.06 * arco(clamp(t / 0.24)),
          sy: 1 + 0.08 * Math.exp(-t * 6) * Math.cos(t * 18),
          sx: 1 - 0.05 * Math.exp(-t * 6) * Math.cos(t * 18),
          x: Math.sin(t * 42) * 0.022 * amortece
        }),
        olhar: { guinada: 0, arfagem: -0.05 },
        olhos: par({ w: 0.34, h: 0.72, tamanho: 1.12 }),
        pisca: t > 0.6,
        atras: [{ k: 'anel', cx: 0, cy: 0, r: R * (1.02 + 0.45 * flash), w: 3 * (1 - flash) + 0.5, a: 0.5 * (1 - flash), cor: 'alerta' }],
        frente: exclamacao(0.95 * R, -1.05 * R, 0.34 * R * s, 1, 8 + Math.sin(t * 30) * 8 * amortece)
      }
    }
  },

  {
    // entregou: pula feliz com olhos em arco, e estrelas estouram em volta
    id: 'respondeu',
    duration: 2.2,
    minDuration: 1,
    morph: 0.3,
    baseFace: false,
    pose: (t) => {
      const a = pulo(t, 0.05, 0.45, 0.12)
      const b = pulo(t, 0.62, 0.3, 0.04)
      const estrelas = [
        [-1.12, -0.62, -20],
        [1.18, -0.78, 15],
        [-0.82, -1.12, 40],
        [0.9, -1.22, -35]
      ].map(([x, y, g], k) => {
        const p = clamp((frac(t / 1.8) * 1.8 - k * 0.08) / 0.7)
        return estrela(x! * R, y! * R, 0.12 * R * arco(p), 1, g! + p * 90)
      })
      return {
        corpo: corpo(t, 2.6, 0.012, { y: a.y + b.y, sy: a.sy * b.sy, sx: a.sx * b.sx }),
        olhar: { guinada: 0, arfagem: -0.08 },
        olhos: par({ w: 0.33, sorriso: 0.55 }),
        pisca: false,
        frente: estrelas
      }
    }
  },

  {
    // falhou: murcha, balanca e sua frio
    id: 'falhou',
    duration: 2.6,
    minDuration: 1.2,
    morph: 0.5,
    baseFace: false,
    pose: (t) => {
      const p = frac(t / 1.8)
      return {
        corpo: corpo(t, 3.8, 0.01, {
          sy: 0.93,
          sx: 1.05,
          y: 0.04,
          rot: -4 + Math.sin(t * 9) * 5 * Math.exp(-t * 2.5)
        }),
        olhar: { guinada: -0.06, arfagem: 0.18 },
        olhos: par({ palpebra: 0.26, palpebraAng: -20, tamanho: 0.95 }),
        pisca: true,
        frente: [gota(-0.72 * R, -0.72 * R + p * 0.35 * R, 0.14 * R, arco(p) * 0.9)]
      }
    }
  },

  {
    // ligando a outro app: dois arcos orbitam e os olhos acompanham a ponta
    id: 'conectando',
    duration: 3,
    morph: 0.45,
    baseFace: false,
    pose: (t) => {
      const entra = saida(clamp(t / 0.5))
      const cabeca = t * TAU * 0.85
      const orbita = { rx: 1.38 * entra, ry: 0.42 * entra, inclina: -14 }
      const azul = arcoEmOrbita(orbita, cabeca, 1.6, 0.07, 'corpo')
      const lilas = arcoEmOrbita(orbita, cabeca + Math.PI, 1.6, 0.07, 'lilas')
      return {
        corpo: corpo(t, 2.4, 0.014, { giroPetala: t * 24 }),
        olhar: { guinada: Math.cos(cabeca) * 0.32 * entra, arfagem: Math.sin(cabeca) * 0.1 - 0.04 },
        olhos: par({ tamanho: 1.02 }),
        pisca: true,
        atras: [...azul.atras, ...lilas.atras],
        frente: [...azul.frente, ...lilas.frente]
      }
    }
  },

  {
    // dormindo: olhos fechados, respiracao funda e "Z" subindo
    id: 'dormindo',
    duration: 3.5,
    minDuration: 1.5,
    morph: 0.6,
    baseFace: false,
    pose: (t) => {
      const zs = [0, 1, 2].map((k) => {
        const p = frac(t / 2.6 - k / 3)
        return ze(
          0.72 * R + p * 0.38 * R + Math.sin(p * 5) * 0.04 * R,
          -0.82 * R - p * 0.6 * R,
          (0.13 + 0.11 * p) * R,
          arco(p) * 0.9
        )
      })
      return {
        corpo: corpo(t, 4.6, 0.035, { y: 0.035, rot: -4 + Math.sin(t * 0.7) }),
        olhar: { guinada: 0, arfagem: 0.12 },
        olhos: par({ sorriso: 0.12 }),
        abertura: [FECHADO, FECHADO],
        pisca: false,
        frente: zs
      }
    }
  },

  {
    // piscadinha: fecha o olho direito, inclina o corpo e solta um brilho
    id: 'piscadinha',
    duration: 2,
    minDuration: 1.1,
    morph: 0.35,
    baseFace: false,
    pose: (t) => {
      const fecha = saida(clamp((t - 0.22) / 0.12)) * (1 - saida(clamp((t - 0.9) / 0.16)))
      const inclina = suave(clamp(t / 0.3)) * (1 - suave(clamp((t - 1.3) / 0.5)))
      const p = pulo(t, 0.2, 0.3, 0.03)
      const brilho = clamp((t - 0.3) / 0.6)
      return {
        corpo: corpo(t, 3, 0.012, { rot: 6 * inclina, y: p.y, sy: p.sy, sx: p.sx }),
        olhar: { guinada: 0.05, arfagem: -0.04 },
        olhos: par({}, {}, { sorriso: 0.4 }),
        abertura: [1, 1 - (1 - FECHADO) * fecha],
        pisca: false,
        frente: [estrela(0.62 * R, -0.62 * R, 0.1 * R * arco(brilho), 1, brilho * 60)]
      }
    }
  },

  {
    // entrada da tela de ajustes: um giro inteiro que desacelera
    id: 'swirl',
    duration: 1,
    morph: 0.2,
    baseFace: true,
    pose: (t) => {
      const p = saida(clamp(t / 0.9))
      return {
        corpo: { rot: 360 * (1 - p), sx: 0.86 + 0.14 * p, sy: 0.86 + 0.14 * p },
        vagueia: p
      }
    }
  }
]

export const STATE_BY_ID = new Map<StateId, StateDef>(STATES.map((s) => [s.id, s]))

/** Instante de cada acao que melhor a resume numa imagem parada. */
export const POSES: Record<StateId, number> = {
  idle: 1,
  trabalhando: 1.2,
  pensando: 1.1,
  esperando: 1,
  notificacao: 0.9,
  alerta: 0.6,
  respondeu: 0.25,
  falhou: 0.9,
  conectando: 1.1,
  dormindo: 1.2,
  piscadinha: 0.5,
  swirl: 0.5
}

/** A sequencia completa, na ordem em que a pagina toca. */
export const SEQUENCE: StateId[] = [
  'idle',
  'trabalhando',
  'pensando',
  'esperando',
  'notificacao',
  'alerta',
  'respondeu',
  'falhou',
  'conectando',
  'dormindo',
  'piscadinha'
]

export const CORPO_BASE = CORPO_REPOUSO
