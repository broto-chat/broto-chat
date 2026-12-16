/**
 * As reacoes do Broto: gestos curtos (1 a 4 s) que tocam por cima do que ele
 * estiver fazendo e voltam sozinhos ao repouso. Servem para cada Broto da
 * plataforma ter vida propria: olhar em volta, virar o corpo, ver o horizonte,
 * seguir o ponteiro por um tempo, reagir a quem digita no chat dele.
 *
 * Uma reacao nao e uma acao: ela nao troca o estado. O motor mistura a pose dela
 * com a da acao atual por um envelope (entra e sai suave), entao a reacao pode
 * comecar e acabar a qualquer momento sem salto.
 *
 * O corpo da reacao e um AJUSTE (soma em x, y, rot e giroPetala; multiplica sx,
 * sy e petala): a respiracao e o jeito da expressao continuam por baixo. O olhar
 * e absoluto (radianos, os mesmos da expressao). Os olhos sao ajustes por cima
 * dos olhos atuais.
 */
import { clamp, curvas, R, TAU } from './base'
import type { PoseCorpo } from './forma'
import { estrela, exclamacao, gota, ze, type Marca } from './marcas'
import type { FormaOlho } from './olhos'
import { FECHADO } from './vida'

export type GrupoReacao = 'olhar' | 'corpo' | 'ponteiro' | 'plataforma' | 'emocao'

export const GRUPOS_REACAO: { id: GrupoReacao; nome: string; descricao: string }[] = [
  { id: 'olhar', nome: 'Olhar', descricao: 'olha em volta sem sair do lugar' },
  { id: 'corpo', nome: 'Corpo', descricao: 'vira, estica, pula, cochila' },
  { id: 'ponteiro', nome: 'Ponteiro', descricao: 'reage ao mouse; as que seguem pedem o ponteiro' },
  { id: 'plataforma', nome: 'Plataforma', descricao: 'reage ao que acontece no chat e na tela' },
  { id: 'emocao', nome: 'Emoção', descricao: 'sentimento rápido, sem trocar a expressão' }
]

/** Ajuste do corpo: soma em x, y (fracao de R), rot e giroPetala (graus); multiplica sx, sy e petala. */
export type AjusteCorpo = Partial<Pick<PoseCorpo, 'x' | 'y' | 'rot' | 'giroPetala' | 'sx' | 'sy' | 'petala'>>

export interface PoseReacao {
  corpo?: AjusteCorpo
  /** para onde olhar, em radianos; ausente = o olhar da acao */
  olhar?: { guinada: number; arfagem: number }
  /** ajustes de forma por cima dos olhos atuais: [esquerdo, direito] */
  olhos?: [Partial<FormaOlho>, Partial<FormaOlho>]
  /** abertura de cada olho, 1 aberto */
  abertura?: [number, number]
  /** a piscada automatica continua? (padrao: sim) */
  pisca?: boolean
  atras?: Marca[]
  frente?: Marca[]
}

export interface ReacaoDef {
  id: string
  nome: string
  grupo: GrupoReacao
  /** quando usar: o gatilho para quem sorteia as reacoes */
  quando: string
  /** duracao total, em segundos */
  duracao: number
  /** o olhar segue o ponteiro durante a reacao (quem desenha precisa mandar a mira) */
  segue?: boolean
  pose(t: number): PoseReacao
}

const { suave, saida, arco } = curvas

/** Sobe de 0 a 1 entre `a` e `b`. */
const sobe = (t: number, a: number, b: number) => suave(clamp((t - a) / (b - a)))
/** Sobe entre a e b, fica em 1, desce entre c e d. */
const janela = (t: number, a: number, b: number, c: number, d: number) => sobe(t, a, b) * (1 - sobe(t, c, d))
/** Salto rapido entre fixacoes (como uma sacada): quase degrau, sem deslizar. */
const salto = (t: number, a: number) => saida(clamp((t - a) / 0.07))

/** Pulo com antecipacao e pouso, como ajuste de corpo. */
function pulo(t: number, inicio: number, duracao: number, altura: number): AjusteCorpo {
  const q = (t - inicio) / duracao
  const prepara = t < inicio && t > inicio - 0.08 ? arco((t - inicio + 0.08) / 0.16) : 0
  const noAr = q >= 0 && q <= 1 ? arco(q) : 0
  const pousa = q > 0.85 && q < 1.25 ? arco((q - 0.85) / 0.4) : 0
  return {
    y: -altura * noAr,
    sy: 1 + 0.05 * noAr - 0.07 * pousa - 0.05 * prepara,
    sx: 1 - 0.03 * noAr + 0.05 * pousa + 0.04 * prepara
  }
}

/** Soma dois ajustes de corpo. */
function junta(...ajustes: AjusteCorpo[]): AjusteCorpo {
  const out: AjusteCorpo = {}
  for (const a of ajustes)
    for (const [k, v] of Object.entries(a) as [keyof AjusteCorpo, number][]) {
      const multiplica = k === 'sx' || k === 'sy' || k === 'petala'
      out[k] = multiplica ? (out[k] ?? 1) * v : (out[k] ?? 0) + v
    }
  return out
}

const ambos = (f: Partial<FormaOlho>): [Partial<FormaOlho>, Partial<FormaOlho>] => [f, f]
const olhar = (guinada: number, arfagem: number) => ({ guinada, arfagem })
/** Fecha os dois olhos na proporcao `f` (0 aberto, 1 fechado). */
const fecha = (f: number): [number, number] => [1 - (1 - FECHADO) * f, 1 - (1 - FECHADO) * f]
/** Uma piscada rapida centrada em `c`. */
const piscaEm = (t: number, c: number) => arco(clamp((t - c + 0.09) / 0.18))

/** Olha para um lado e volta: o modelo de olha-esquerda e olha-direita. */
function olhaPara(lado: -1 | 1): (t: number) => PoseReacao {
  return (t) => {
    const j = janela(t, 0.05, 0.3, 1.15, 1.5)
    return {
      corpo: { x: lado * 0.02 * j, rot: lado * 3 * j },
      olhar: olhar(lado * 0.46 * j, 0.02 * j)
    }
  }
}

/** Vira o corpo inteiro para um lado (o giro 3D vem do olhar) e fica um pouco. */
function viraPara(lado: -1 | 1): (t: number) => PoseReacao {
  return (t) => {
    const j = janela(t, 0, 0.45, 1.8, 2.35)
    return {
      corpo: { x: lado * 0.04 * j, rot: lado * 2 * j },
      olhar: olhar(lado * 0.6 * j, -0.03 * j)
    }
  }
}

export const REACOES: ReacaoDef[] = [
  /* ------------------------------------------------------------ olhar */
  {
    id: 'olha-esquerda',
    nome: 'Olha para a esquerda',
    grupo: 'olhar',
    quando: 'algo mudou do lado esquerdo da tela (lista, menu)',
    duracao: 1.6,
    pose: olhaPara(-1)
  },
  {
    id: 'olha-direita',
    nome: 'Olha para a direita',
    grupo: 'olhar',
    quando: 'algo mudou do lado direito da tela',
    duracao: 1.6,
    pose: olhaPara(1)
  },
  {
    id: 'olha-cima',
    nome: 'Olha para cima',
    grupo: 'olhar',
    quando: 'notificação ou barra no alto da tela; ocioso',
    duracao: 1.8,
    pose: (t) => {
      const j = janela(t, 0.05, 0.35, 1.25, 1.7)
      return { corpo: { sy: 1 + 0.02 * j, y: -0.01 * j }, olhar: olhar(0.05 * j, -0.38 * j) }
    }
  },
  {
    id: 'olha-baixo',
    nome: 'Olha para baixo',
    grupo: 'olhar',
    quando: 'o campo de mensagem ganhou foco; ocioso',
    duracao: 1.8,
    pose: (t) => {
      const j = janela(t, 0.05, 0.35, 1.25, 1.7)
      return { corpo: { y: 0.01 * j }, olhar: olhar(0, 0.36 * j), olhos: ambos({ palpebra: 0.2 * j }) }
    }
  },
  {
    id: 'olha-horizonte',
    nome: 'Vê o horizonte',
    grupo: 'olhar',
    quando: 'ocioso por muito tempo; agente esperando algo demorado',
    duracao: 3.8,
    pose: (t) => {
      const j = janela(t, 0.1, 0.9, 3, 3.7)
      return {
        corpo: { x: 0.03 * j, rot: 4 * j, sy: 1 + 0.015 * j },
        olhar: olhar(0.5 * j + Math.sin(t * 0.9) * 0.03 * j, -0.08 * j),
        olhos: ambos({ palpebra: 0.28 * j, palpebraAng: -4 * j })
      }
    }
  },
  {
    id: 'varre-sala',
    nome: 'Varre a sala',
    grupo: 'olhar',
    quando: 'ocioso; acabou de chegar na tela',
    duracao: 3.4,
    pose: (t) => {
      const j = janela(t, 0, 0.3, 3, 3.4)
      const g = -0.48 + 0.96 * curvas.vaivem(clamp((t - 0.3) / 2.7))
      return { corpo: { rot: g * 6 * j, x: g * 0.025 * j }, olhar: olhar(g * j, -0.05 * j) }
    }
  },
  {
    id: 'espiadinha',
    nome: 'Espiadinha',
    grupo: 'olhar',
    quando: 'ocioso; outro agente fez algo',
    duracao: 1.5,
    pose: (t) => {
      // duas sacadas: direita, esquerda, de volta ao centro
      const g = 0.38 * salto(t, 0.1) - 0.72 * salto(t, 0.5) + 0.34 * salto(t, 0.95)
      return { olhar: olhar(g, -0.03 * (salto(t, 0.1) - salto(t, 0.95))) }
    }
  },
  {
    id: 'olha-por-cima-do-ombro',
    nome: 'Olha por cima do ombro',
    grupo: 'olhar',
    quando: 'algo aconteceu atrás, fora da tela; desconfiado',
    duracao: 2.4,
    pose: (t) => {
      const j = janela(t, 0.05, 0.45, 1.6, 2.3)
      return {
        corpo: { rot: -8 * j, x: -0.03 * j, sy: 1 - 0.02 * j },
        olhar: olhar(0.58 * j, -0.06 * j),
        olhos: ambos({ palpebra: 0.18 * j })
      }
    }
  },
  {
    id: 'segue-mosca',
    nome: 'Segue uma mosca',
    grupo: 'olhar',
    quando: 'ocioso, brincalhão',
    duracao: 3.4,
    pose: (t) => {
      const j = janela(t, 0, 0.3, 3, 3.4)
      return {
        corpo: { rot: Math.sin(t * 2.1) * 3 * j },
        olhar: olhar(Math.sin(t * 2.1) * 0.42 * j, (Math.sin(t * 3.3) * 0.22 - 0.08) * j),
        olhos: ambos({ tamanho: 1 + 0.05 * j })
      }
    }
  },
  {
    id: 'olha-o-ceu',
    nome: 'Olha o céu',
    grupo: 'olhar',
    quando: 'ocioso, sonhador; pensando longe',
    duracao: 2.8,
    pose: (t) => {
      const j = janela(t, 0.1, 0.6, 2, 2.7)
      return {
        corpo: { sy: 1 + 0.04 * j, sx: 1 - 0.02 * j, y: -0.02 * j },
        olhar: olhar(0, -0.42 * j),
        olhos: ambos({ tamanho: 1 + 0.06 * j })
      }
    }
  },
  {
    id: 'revira-olhos',
    nome: 'Revira os olhos',
    grupo: 'olhar',
    quando: 'pedido repetido; pouca paciência (com humor)',
    duracao: 1.8,
    pose: (t) => {
      const j = janela(t, 0, 0.2, 1.4, 1.8)
      const a = Math.PI * (1 - suave(clamp((t - 0.2) / 1)))
      return {
        corpo: { rot: -3 * j },
        olhar: olhar(Math.cos(a) * 0.4 * j, -Math.sin(a) * 0.36 * j),
        olhos: ambos({ palpebra: 0.32 * j })
      }
    }
  },
  {
    id: 'desconfia',
    nome: 'Desconfia',
    grupo: 'olhar',
    quando: 'resposta estranha; algo não bate',
    duracao: 2.4,
    pose: (t) => {
      const j = janela(t, 0.05, 0.4, 1.8, 2.3)
      return {
        corpo: { rot: 3 * j, x: 0.015 * j },
        olhar: olhar(0.34 * j, 0.04 * j),
        olhos: ambos({ palpebra: 0.45 * j, palpebraAng: 10 * j })
      }
    }
  },

  /* ------------------------------------------------------------ corpo */
  {
    id: 'vira-esquerda',
    nome: 'Vira para a esquerda',
    grupo: 'corpo',
    quando: 'quem fala está à esquerda; algo chamou a atenção ao lado',
    duracao: 2.4,
    pose: viraPara(-1)
  },
  {
    id: 'vira-direita',
    nome: 'Vira para a direita',
    grupo: 'corpo',
    quando: 'quem fala está à direita; algo chamou a atenção ao lado',
    duracao: 2.4,
    pose: viraPara(1)
  },
  {
    id: 'espreguica',
    nome: 'Espreguiça',
    grupo: 'corpo',
    quando: 'voltou depois de muito tempo parado; início do dia',
    duracao: 2.8,
    pose: (t) => {
      const estica = janela(t, 0.2, 0.9, 1.5, 2)
      const solta = arco(clamp((t - 1.8) / 0.6))
      return {
        corpo: { sy: 1 + 0.12 * estica - 0.05 * solta, sx: 1 - 0.08 * estica + 0.04 * solta, y: -0.04 * estica, rot: Math.sin(t * 3) * 3 * estica },
        olhar: olhar(0, -0.2 * estica),
        abertura: fecha(janela(t, 0.3, 0.6, 1.5, 1.9)),
        pisca: false
      }
    }
  },
  {
    id: 'boceja',
    nome: 'Boceja',
    grupo: 'corpo',
    quando: 'tarde da noite; muito tempo sem atividade',
    duracao: 2.6,
    pose: (t) => {
      const abre = janela(t, 0.2, 0.9, 1.4, 2)
      return {
        corpo: { sy: 1 + 0.07 * abre, sx: 1 - 0.03 * abre, rot: -4 * abre, y: -0.015 * abre },
        olhar: olhar(-0.05 * abre, -0.12 * abre),
        abertura: fecha(abre * 0.95),
        olhos: ambos({ sorriso: 0.1 * abre }),
        pisca: false
      }
    }
  },
  {
    id: 'cochila',
    nome: 'Cochila e acorda',
    grupo: 'corpo',
    quando: 'esperando muito tempo; madrugada',
    duracao: 3.4,
    pose: (t) => {
      const cai = sobe(t, 0.1, 2.1) * (1 - salto(t, 2.2))
      const susto = arco(clamp((t - 2.2) / 0.5))
      const z = clamp((t - 0.8) / 1.4)
      return {
        corpo: junta({ y: 0.05 * cai, rot: 7 * cai, sy: 1 - 0.04 * cai }, pulo(t, 2.22, 0.3, 0.05)),
        olhar: olhar(0.02, 0.16 * cai - 0.08 * susto),
        abertura: fecha(cai),
        olhos: ambos({ tamanho: 1 + 0.12 * susto }),
        pisca: false,
        frente: t < 2.2 ? [ze(0.7 * R + z * 0.2 * R, -0.85 * R - z * 0.3 * R, 0.16 * R, arco(z) * 0.8)] : []
      }
    }
  },
  {
    id: 'balanca',
    nome: 'Balança',
    grupo: 'corpo',
    quando: 'ocioso, contente; música, clima leve',
    duracao: 2.8,
    pose: (t) => {
      const j = janela(t, 0, 0.3, 2.4, 2.8)
      const b = Math.sin((t * TAU) / 1.4)
      return { corpo: { rot: 7 * b * j, x: 0.02 * b * j }, olhar: olhar(0.12 * b * j, -0.04 * j) }
    }
  },
  {
    id: 'pulinho',
    nome: 'Pulinho',
    grupo: 'corpo',
    quando: 'pequena alegria; tarefa simples concluída',
    duracao: 1.1,
    pose: (t) => ({ corpo: pulo(t, 0.12, 0.45, 0.1), olhar: olhar(0, -0.08 * arco(clamp(t / 0.8))) })
  },
  {
    id: 'pulo-duplo',
    nome: 'Pulo duplo',
    grupo: 'corpo',
    quando: 'animado; recebeu algo bom',
    duracao: 1.6,
    pose: (t) => ({
      corpo: junta(pulo(t, 0.1, 0.4, 0.1), pulo(t, 0.62, 0.42, 0.12)),
      olhar: olhar(0, -0.1 * arco(clamp(t / 1.3))),
      olhos: ambos({ tamanho: 1 + 0.06 * arco(clamp(t / 1.3)) })
    })
  },
  {
    id: 'encolhe',
    nome: 'Encolhe',
    grupo: 'corpo',
    quando: 'levou bronca; erro do próprio agente',
    duracao: 2,
    pose: (t) => {
      const j = janela(t, 0, 0.3, 1.5, 2)
      return {
        corpo: { sy: 1 - 0.1 * j, sx: 1 + 0.06 * j, y: 0.045 * j },
        olhar: olhar(-0.1 * j, 0.25 * j),
        olhos: ambos({ palpebra: 0.22 * j, palpebraAng: -10 * j, tamanho: 1 - 0.05 * j })
      }
    }
  },
  {
    id: 'inclina-curioso',
    nome: 'Inclina curioso',
    grupo: 'corpo',
    quando: 'pergunta nova; algo diferente apareceu',
    duracao: 2.2,
    pose: (t) => {
      const j = janela(t, 0.05, 0.4, 1.6, 2.1)
      return {
        corpo: { rot: 11 * j, x: 0.01 * j },
        olhar: olhar(0.1 * j, -0.06 * j),
        olhos: [{ tamanho: 1 - 0.03 * j }, { tamanho: 1 + 0.08 * j, h: 0.62 + 0.04 * j }]
      }
    }
  },
  {
    id: 'rodopio',
    nome: 'Rodopio',
    grupo: 'corpo',
    quando: 'comemoração rápida; trocou de modo',
    duracao: 1.4,
    pose: (t) => {
      const p = saida(clamp((t - 0.05) / 1.1))
      return { corpo: { rot: 360 * p, sy: 1 - 0.08 * arco(p), sx: 1 - 0.08 * arco(p) } }
    }
  },
  {
    id: 'respira-fundo',
    nome: 'Respira fundo',
    grupo: 'corpo',
    quando: 'antes de uma tarefa grande; depois de um erro',
    duracao: 3,
    pose: (t) => {
      const enche = janela(t, 0.1, 1.2, 1.5, 2.6)
      const esvazia = arco(clamp((t - 1.5) / 1.3))
      return {
        corpo: { sy: 1 + 0.06 * enche - 0.03 * esvazia, sx: 1 + 0.03 * enche + 0.02 * esvazia, y: -0.015 * enche },
        olhar: olhar(0, -0.12 * enche + 0.08 * esvazia),
        abertura: fecha(janela(t, 0.9, 1.2, 1.7, 2.1)),
        pisca: false
      }
    }
  },
  {
    id: 'treme-frio',
    nome: 'Treme de frio',
    grupo: 'corpo',
    quando: 'brincadeira de inverno; susto pequeno',
    duracao: 2,
    pose: (t) => {
      const j = janela(t, 0, 0.2, 1.6, 2)
      return {
        corpo: { x: Math.sin(t * 47) * 0.012 * j, sy: 1 - 0.04 * j, sx: 1 + 0.02 * j },
        olhar: olhar(0, 0.06 * j),
        olhos: ambos({ palpebra: 0.2 * j, tamanho: 1 - 0.05 * j })
      }
    }
  },

  /* ------------------------------------------------------------ ponteiro */
  {
    id: 'segue-ponteiro',
    nome: 'Segue o ponteiro',
    grupo: 'ponteiro',
    quando: 'o mouse passou perto ou parou sobre o card do agente',
    duracao: 4,
    segue: true,
    pose: () => ({})
  },
  {
    id: 'encara-ponteiro',
    nome: 'Encara o ponteiro',
    grupo: 'ponteiro',
    quando: 'o mouse ficou parado em cima do agente',
    duracao: 3.2,
    segue: true,
    pose: (t) => {
      const j = janela(t, 0, 0.3, 2.8, 3.2)
      return { olhos: ambos({ tamanho: 1 + 0.1 * j, w: 0.3 + 0.03 * j }), pisca: false }
    }
  },
  {
    id: 'vigia-ponteiro',
    nome: 'Vigia o ponteiro',
    grupo: 'ponteiro',
    quando: 'o mouse rondando sem clicar; desconfiado',
    duracao: 3.6,
    segue: true,
    pose: (t) => {
      const j = janela(t, 0, 0.4, 3.1, 3.6)
      return { corpo: { rot: 3 * j }, olhos: ambos({ palpebra: 0.42 * j, palpebraAng: 9 * j }) }
    }
  },
  {
    id: 'brinca-ponteiro',
    nome: 'Brinca com o ponteiro',
    grupo: 'ponteiro',
    quando: 'o mouse mexendo rápido perto do agente',
    duracao: 3.2,
    segue: true,
    pose: (t) => ({
      corpo: junta(pulo(t, 0.3, 0.32, 0.05), pulo(t, 1.2, 0.32, 0.05), pulo(t, 2.1, 0.32, 0.05)),
      olhos: ambos({ tamanho: 1 + 0.06 * janela(t, 0, 0.3, 2.8, 3.2), sorriso: 0.2 * janela(t, 0, 0.3, 2.8, 3.2) })
    })
  },
  {
    id: 'ignora-ponteiro',
    nome: 'Ignora o ponteiro',
    grupo: 'ponteiro',
    quando: 'o mouse insiste; o agente está ocupado',
    duracao: 2.4,
    pose: (t) => {
      const olha = janela(t, 0.05, 0.25, 0.7, 0.8)
      const vira = janela(t, 0.75, 1.1, 1.9, 2.4)
      return {
        corpo: { rot: -6 * vira, x: -0.02 * vira },
        olhar: olhar(0.3 * olha - 0.45 * vira, -0.05 * olha - 0.12 * vira),
        olhos: ambos({ palpebra: 0.38 * vira })
      }
    }
  },

  /* ------------------------------------------------------------ plataforma */
  {
    id: 'le-mensagem',
    nome: 'Lê a mensagem',
    grupo: 'plataforma',
    quando: 'chegou uma mensagem para o agente; abriu a conversa',
    duracao: 3.6,
    pose: (t) => {
      const j = janela(t, 0, 0.3, 3.2, 3.6)
      // tres linhas: cada uma varre da esquerda para a direita e pula para a proxima
      const u = Math.max(0, t - 0.3)
      const linha = Math.min(2, Math.floor(u))
      const dentro = clamp((u - linha) / 0.85)
      return {
        corpo: { y: 0.01 * j },
        olhar: olhar((-0.3 + 0.6 * dentro) * j, (0.14 + 0.08 * linha) * j),
        olhos: ambos({ palpebra: 0.14 * j })
      }
    }
  },
  {
    id: 'acompanha-digitacao',
    nome: 'Acompanha quem digita',
    grupo: 'plataforma',
    quando: 'alguém está escrevendo no chat deste agente',
    duracao: 3.2,
    pose: (t) => {
      const j = janela(t, 0, 0.3, 2.8, 3.2)
      const tique = Math.abs(Math.sin(t * 9.5))
      return {
        corpo: { y: -0.008 * tique * j },
        olhar: olhar((0.05 + Math.sin(t * 2.4) * 0.12) * j, 0.34 * j),
        olhos: ambos({ tamanho: 1 + 0.03 * j })
      }
    }
  },
  {
    id: 'ouve-atento',
    nome: 'Ouve atento',
    grupo: 'plataforma',
    quando: 'alguém fala com o agente (áudio, chamada); mensagem longa chegando',
    duracao: 2.8,
    pose: (t) => {
      const j = janela(t, 0, 0.35, 2.3, 2.8)
      return {
        corpo: { sy: 1 + 0.03 * j, y: -0.012 * j },
        olhar: olhar(0, -0.04 * j),
        olhos: ambos({ h: 0.62 + 0.06 * j, tamanho: 1 + 0.06 * j })
      }
    }
  },
  {
    id: 'chegou-mensagem',
    nome: 'Chegou mensagem',
    grupo: 'plataforma',
    quando: 'nova mensagem para o agente, antes de abrir',
    duracao: 1.8,
    pose: (t) => {
      const olha = janela(t, 0.15, 0.3, 1.2, 1.6)
      const q = clamp((t - 0.12) / 0.4)
      const ang = (-42 * Math.PI) / 180
      return {
        corpo: pulo(t, 0, 0.38, 0.07),
        olhar: olhar(0.32 * olha, -0.24 * olha),
        frente: [{ k: 'ponto', cx: Math.cos(ang) * R, cy: Math.sin(ang) * R, r: 0.11 * R * saida(clamp(q * 3)), a: 1 - sobe(t, 1.3, 1.7), cor: 'aviso', borda: true }]
      }
    }
  },
  {
    id: 'enviou',
    nome: 'Enviou',
    grupo: 'plataforma',
    quando: 'o agente acabou de mandar uma resposta',
    duracao: 1.6,
    pose: (t) => {
      const empurra = arco(clamp((t - 0.1) / 0.5))
      const segue = janela(t, 0.3, 0.6, 1.1, 1.5)
      return {
        corpo: { sy: 1 - 0.05 * arco(clamp(t / 0.25)) + 0.04 * empurra, y: -0.03 * empurra },
        olhar: olhar(0.3 * segue, -0.35 * segue),
        olhos: ambos({ sorriso: 0.25 * segue })
      }
    }
  },
  {
    id: 'confere-lista',
    nome: 'Confere a lista',
    grupo: 'plataforma',
    quando: 'listando tarefas, arquivos ou resultados',
    duracao: 3.2,
    pose: (t) => {
      const j = janela(t, 0, 0.3, 2.8, 3.2)
      // desce em degraus, como quem marca item por item
      const a = -0.1 + 0.11 * (salto(t, 0.4) + salto(t, 0.9) + salto(t, 1.4) + salto(t, 1.9))
      return {
        corpo: { y: 0.008 * j },
        olhar: olhar(-0.15 * j, a * j),
        olhos: ambos({ palpebra: 0.12 * j })
      }
    }
  },
  {
    id: 'espera-resposta',
    nome: 'Espera a resposta',
    grupo: 'plataforma',
    quando: 'o agente perguntou algo e espera o humano',
    duracao: 3.2,
    pose: (t) => {
      const j = janela(t, 0, 0.3, 2.8, 3.2)
      const bate = junta(pulo(t, 0.4, 0.18, 0.015), pulo(t, 0.9, 0.18, 0.015), pulo(t, 1.4, 0.18, 0.015), pulo(t, 1.9, 0.18, 0.015))
      return {
        corpo: junta(bate, { rot: 2 * j }),
        olhar: olhar(0.3 * janela(t, 0.2, 0.4, 1.3, 1.5) - 0.2 * janela(t, 1.6, 1.8, 2.5, 2.8), 0.04 * j)
      }
    }
  },
  {
    id: 'concorda',
    nome: 'Concorda',
    grupo: 'plataforma',
    quando: 'recebeu uma instrução clara; humano confirmou',
    duracao: 1.6,
    pose: (t) => {
      const j = janela(t, 0, 0.15, 1.3, 1.6)
      const aceno = Math.abs(Math.sin(clamp((t - 0.15) / 1.1) * TAU))
      return { corpo: { y: 0.015 * aceno * j }, olhar: olhar(0, (0.26 * aceno - 0.04) * j), olhos: ambos({ sorriso: 0.2 * j }) }
    }
  },
  {
    id: 'discorda',
    nome: 'Discorda',
    grupo: 'plataforma',
    quando: 'pedido que o agente não pode fazer; erro de entrada',
    duracao: 1.6,
    pose: (t) => {
      const j = janela(t, 0, 0.15, 1.2, 1.6)
      const nao = Math.sin(t * 17) * Math.exp(-t * 1.6)
      return {
        corpo: { rot: 3 * nao * j, x: 0.01 * nao * j },
        olhar: olhar(0.3 * nao * j, 0.04 * j),
        olhos: ambos({ palpebra: 0.16 * j })
      }
    }
  },
  {
    id: 'pensa-rapido',
    nome: 'Pensa rápido',
    grupo: 'plataforma',
    quando: 'pergunta curta; o agente vai responder logo',
    duracao: 2,
    pose: (t) => {
      const j = janela(t, 0, 0.25, 1.5, 1.95)
      const bolha = arco(clamp((t - 0.25) / 1.4))
      return {
        corpo: { rot: 4 * j },
        olhar: olhar(0.28 * j, -0.28 * j),
        olhos: ambos({ palpebra: 0.1 * j, palpebraAng: -6 * j }),
        frente: [{ k: 'ponto', cx: 0.82 * R, cy: -1.12 * R, r: 0.07 * R * bolha, a: bolha, cor: 'corpo' }]
      }
    }
  },
  {
    id: 'eureca',
    nome: 'Eureca',
    grupo: 'plataforma',
    quando: 'o agente achou a solução ou a causa de um problema',
    duracao: 1.8,
    pose: (t) => {
      const brilho = clamp((t - 0.15) / 0.8)
      return {
        corpo: pulo(t, 0.1, 0.4, 0.11),
        olhar: olhar(0, -0.15 * arco(clamp(t / 1.5))),
        olhos: ambos({ tamanho: 1 + 0.15 * arco(clamp(t / 1.5)), w: 0.3 + 0.04 * arco(clamp(t / 1.5)) }),
        frente: [estrela(0.7 * R, -1.05 * R, 0.14 * R * arco(brilho), 1, brilho * 80)]
      }
    }
  },
  {
    id: 'ops',
    nome: 'Ops',
    grupo: 'plataforma',
    quando: 'erro pequeno; ferramenta falhou e o agente vai tentar de novo',
    duracao: 1.9,
    pose: (t) => {
      const susto = arco(clamp(t / 0.4))
      const sem_graca = janela(t, 0.4, 0.7, 1.4, 1.9)
      const p = clamp((t - 0.3) / 1.3)
      return {
        corpo: { x: -0.025 * susto, sy: 1 - 0.04 * susto, rot: -4 * sem_graca },
        olhar: olhar(-0.1 * sem_graca, 0.12 * sem_graca),
        olhos: ambos({ w: 0.3 + 0.04 * susto, tamanho: 1 + 0.08 * susto, palpebra: 0.2 * sem_graca }),
        frente: [gota(0.7 * R, -0.7 * R + p * 0.25 * R, 0.12 * R, arco(p) * 0.85)]
      }
    }
  },
  {
    id: 'comemora',
    nome: 'Comemora',
    grupo: 'plataforma',
    quando: 'tarefa grande concluída; deploy, PR aprovado',
    duracao: 2.2,
    pose: (t) => {
      const feliz = janela(t, 0, 0.2, 1.8, 2.2)
      const estrelas = [
        [-1.1, -0.6, -20],
        [1.15, -0.75, 15],
        [0.85, -1.2, -35]
      ].map(([x, y, g], k) => {
        const p = clamp((t - 0.1 - k * 0.12) / 0.9)
        return estrela(x! * R, y! * R, 0.11 * R * arco(p), 1, g! + p * 90)
      })
      return {
        corpo: junta(pulo(t, 0.05, 0.42, 0.12), pulo(t, 0.62, 0.34, 0.06)),
        olhar: olhar(0, -0.08 * feliz),
        olhos: ambos({ sorriso: 0.55 * feliz, w: 0.3 + 0.03 * feliz }),
        pisca: false,
        frente: estrelas
      }
    }
  },
  {
    id: 'carregando',
    nome: 'Carregando',
    grupo: 'plataforma',
    quando: 'esperando uma ferramenta ou página carregar',
    duracao: 3,
    pose: (t) => {
      const j = janela(t, 0, 0.3, 2.6, 3)
      const a = t * 4.2
      return {
        corpo: { giroPetala: 40 * t * j },
        olhar: olhar(Math.cos(a) * 0.25 * j, Math.sin(a) * 0.16 * j - 0.04 * j)
      }
    }
  },
  {
    id: 'percebe-alerta',
    nome: 'Percebe um problema',
    grupo: 'plataforma',
    quando: 'apareceu um aviso na tela; algo precisa de atenção',
    duracao: 1.8,
    pose: (t) => {
      const s = saida(clamp((t - 0.05) / 0.2))
      const some = 1 - sobe(t, 1.3, 1.75)
      return {
        corpo: { y: -0.04 * arco(clamp(t / 0.25)), x: Math.sin(t * 40) * 0.012 * Math.exp(-t * 3) },
        olhar: olhar(0.2 * some, -0.1 * some),
        olhos: ambos({ w: 0.3 + 0.04 * some, h: 0.62 + 0.08 * some, tamanho: 1 + 0.1 * some }),
        frente: exclamacao(0.9 * R, -1.02 * R, 0.28 * R * s, some, 8)
      }
    }
  },

  /* ------------------------------------------------------------ emocao */
  {
    id: 'ri',
    nome: 'Ri',
    grupo: 'emocao',
    quando: 'humano mandou uma piada ou um emoji de riso',
    duracao: 2,
    pose: (t) => {
      const j = janela(t, 0, 0.15, 1.6, 2)
      const sacode = Math.abs(Math.sin(t * 14)) * Math.exp(-t * 0.6)
      return {
        corpo: { y: -0.022 * sacode * j, sy: 1 + 0.02 * sacode * j, rot: Math.sin(t * 7) * 3 * j },
        olhar: olhar(0, -0.1 * j),
        olhos: ambos({ sorriso: 0.65 * j, palpebra: 0.1 * j }),
        pisca: false
      }
    }
  },
  {
    id: 'suspira',
    nome: 'Suspira',
    grupo: 'emocao',
    quando: 'tarefa chata ou repetida; esperou muito',
    duracao: 2.4,
    pose: (t) => {
      const enche = arco(clamp(t / 0.6))
      const murcha = janela(t, 0.5, 1.1, 1.8, 2.4)
      return {
        corpo: { sy: 1 + 0.03 * enche - 0.06 * murcha, sx: 1 + 0.04 * murcha, y: 0.03 * murcha },
        olhar: olhar(-0.05 * murcha, 0.18 * murcha),
        olhos: ambos({ palpebra: 0.36 * murcha, palpebraAng: -12 * murcha })
      }
    }
  },
  {
    id: 'assusta',
    nome: 'Assusta',
    grupo: 'emocao',
    quando: 'mudança brusca na tela; som alto; erro grave',
    duracao: 1.6,
    pose: (t) => {
      const j = janela(t, 0, 0.08, 1.1, 1.6)
      const amortece = Math.exp(-t * 3)
      return {
        corpo: { y: -0.06 * arco(clamp(t / 0.26)), x: Math.sin(t * 44) * 0.02 * amortece, sy: 1 + 0.05 * amortece * Math.cos(t * 18) },
        olhar: olhar(0, -0.05 * j),
        olhos: ambos({ w: 0.3 + 0.05 * j, h: 0.62 + 0.12 * j, tamanho: 1 + 0.14 * j }),
        pisca: false
      }
    }
  },
  {
    id: 'timido',
    nome: 'Tímido',
    grupo: 'emocao',
    quando: 'recebeu um elogio; agradeceram o agente',
    duracao: 2.6,
    pose: (t) => {
      const j = janela(t, 0.05, 0.45, 2, 2.6)
      return {
        corpo: { sy: 1 - 0.04 * j, sx: 1 + 0.02 * j, y: 0.02 * j, rot: -5 * j },
        olhar: olhar(-0.34 * j, 0.28 * j),
        olhos: ambos({ palpebra: 0.22 * j, sorriso: 0.25 * j })
      }
    }
  },
  {
    id: 'bravo',
    nome: 'Bravinho',
    grupo: 'emocao',
    quando: 'muitos cliques seguidos; tarefa cancelada no meio (com humor)',
    duracao: 2,
    pose: (t) => {
      const j = janela(t, 0, 0.2, 1.5, 2)
      return {
        corpo: { x: Math.sin(t * 30) * 0.008 * j, sy: 1 - 0.03 * j, sx: 1 + 0.02 * j },
        olhar: olhar(0, 0.04 * j),
        olhos: ambos({ palpebra: 0.3 * j, palpebraAng: 22 * j }),
        atras: [{ k: 'anel', cx: 0, cy: 0, r: R * (1.02 + 0.3 * clamp(t / 0.6)), w: 2.5 * (1 - clamp(t / 0.6)), a: 0.4 * (1 - clamp(t / 0.6)), cor: 'alerta' }]
      }
    }
  },
  {
    id: 'orgulhoso',
    nome: 'Orgulhoso',
    grupo: 'emocao',
    quando: 'o agente entregou algo difícil; elogio pelo resultado',
    duracao: 2.4,
    pose: (t) => {
      const j = janela(t, 0.05, 0.45, 1.9, 2.4)
      return {
        corpo: { sy: 1 + 0.05 * j, sx: 1 - 0.015 * j, y: -0.015 * j, rot: 3 * j },
        olhar: olhar(0.05 * j, -0.12 * j),
        olhos: ambos({ palpebra: 0.34 * j, sorriso: 0.3 * j }),
        pisca: false
      }
    }
  },
  {
    id: 'piscada-dupla',
    nome: 'Piscada dupla',
    grupo: 'emocao',
    quando: 'surpresa leve; "como assim?"',
    duracao: 1.1,
    pose: (t) => {
      const f = Math.max(piscaEm(t, 0.2), piscaEm(t, 0.5))
      return { abertura: fecha(f), olhos: ambos({ tamanho: 1 + 0.05 * arco(clamp(t / 1)) }), pisca: false }
    }
  },
  {
    id: 'confuso',
    nome: 'Confuso',
    grupo: 'emocao',
    quando: 'pedido ambíguo; o agente vai fazer uma pergunta',
    duracao: 2.4,
    pose: (t) => {
      const j = janela(t, 0, 0.3, 2, 2.4)
      const lado = Math.sin(clamp((t - 0.2) / 1.8) * TAU)
      return {
        corpo: { rot: 7 * lado * j },
        olhar: olhar(0.2 * lado * j, -0.1 * j),
        olhos: [{ tamanho: 1 - 0.1 * j, palpebra: 0.15 * j }, { tamanho: 1 + 0.1 * j }]
      }
    }
  },
  {
    id: 'aliviado',
    nome: 'Aliviado',
    grupo: 'emocao',
    quando: 'um erro foi resolvido; o teste passou depois de falhar',
    duracao: 2.4,
    pose: (t) => {
      const solta = janela(t, 0.3, 0.9, 1.8, 2.4)
      return {
        corpo: { sy: 1 + 0.03 * arco(clamp(t / 0.5)) - 0.05 * solta, sx: 1 + 0.03 * solta, y: 0.02 * solta },
        olhar: olhar(0, 0.04 * solta),
        olhos: ambos({ sorriso: 0.3 * solta }),
        abertura: fecha(0.85 * janela(t, 0.3, 0.6, 1.4, 1.8)),
        pisca: false
      }
    }
  },

  /* ------------------------------------------------------------ mais olhar e corpo */
  {
    id: 'olha-diagonal',
    nome: 'Olha para o canto de cima',
    grupo: 'olhar',
    quando: 'lembrando de algo; procurando uma ideia',
    duracao: 2,
    pose: (t) => {
      const j = janela(t, 0.05, 0.3, 1.5, 1.9)
      return { corpo: { rot: -3 * j }, olhar: olhar(-0.36 * j, -0.3 * j), olhos: ambos({ palpebra: 0.1 * j }) }
    }
  },
  {
    id: 'olha-chao',
    nome: 'Olha o canto de baixo',
    grupo: 'olhar',
    quando: 'perto da lista de conversas ou do rodapé; ocioso',
    duracao: 1.9,
    pose: (t) => {
      const j = janela(t, 0.05, 0.3, 1.4, 1.85)
      return { corpo: { rot: 3 * j }, olhar: olhar(0.34 * j, 0.32 * j) }
    }
  },
  {
    id: 'saltita',
    nome: 'Saltita',
    grupo: 'corpo',
    quando: 'muito animado; várias boas notícias seguidas',
    duracao: 2.2,
    pose: (t) => ({
      corpo: junta(pulo(t, 0.05, 0.3, 0.06), pulo(t, 0.55, 0.3, 0.06), pulo(t, 1.05, 0.3, 0.06), pulo(t, 1.55, 0.3, 0.06)),
      olhos: ambos({ sorriso: 0.3 * janela(t, 0, 0.2, 1.8, 2.2) })
    })
  },
  {
    id: 'estica-para-ver',
    nome: 'Estica para ver',
    grupo: 'corpo',
    quando: 'algo apareceu acima do agente na tela',
    duracao: 2.2,
    pose: (t) => {
      const j = janela(t, 0.05, 0.5, 1.6, 2.2)
      return {
        corpo: { sy: 1 + 0.1 * j, sx: 1 - 0.06 * j, y: -0.05 * j, rot: 2 * j },
        olhar: olhar(0.12 * j, -0.32 * j),
        olhos: ambos({ tamanho: 1 + 0.06 * j })
      }
    }
  },
  {
    id: 'murcha',
    nome: 'Murcha',
    grupo: 'emocao',
    quando: 'tarefa falhou de vez; conversa encerrada sem sucesso',
    duracao: 2.6,
    pose: (t) => {
      const j = janela(t, 0.05, 0.7, 2, 2.6)
      return {
        corpo: { sy: 1 - 0.08 * j, sx: 1 + 0.05 * j, y: 0.04 * j, rot: -4 * j, petala: 1 - 0.25 * j },
        olhar: olhar(-0.06 * j, 0.2 * j),
        olhos: ambos({ palpebra: 0.3 * j, palpebraAng: -18 * j, tamanho: 1 - 0.05 * j })
      }
    }
  }
]

export const REACAO_BY_ID = new Map<string, ReacaoDef>(REACOES.map((r) => [r.id, r]))

/** Duracao das bordas do envelope: quanto a reacao leva para entrar e para sair. */
export const ENTRA_REACAO = 0.22
export const SAI_REACAO = 0.35

/**
 * Peso da reacao no instante local `u`: sobe no comeco, desce no fim, 0 fora.
 * As poses ja comecam e terminam perto do repouso; o envelope garante que a
 * troca nunca salta.
 */
export function pesoDaReacao(def: ReacaoDef, u: number): number {
  if (u < 0 || u >= def.duracao) return 0
  return Math.min(suave(clamp(u / ENTRA_REACAO)), suave(clamp((def.duracao - u) / SAI_REACAO)))
}

