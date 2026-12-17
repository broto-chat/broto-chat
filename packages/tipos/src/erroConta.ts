import { horaNoFuso } from './horario'

/** Erro de conta de IA que o motor reconhece, com código próprio. */
export type CodigoErroConta =
  | 'sem_conta'
  | 'conta_desconectada'
  | 'login_expirado'
  | 'credito_esgotado'
  | 'limite_esgotado'
  | 'falha_do_provedor'

const CODIGOS: readonly CodigoErroConta[] = [
  'sem_conta',
  'conta_desconectada',
  'login_expirado',
  'credito_esgotado',
  'limite_esgotado',
  'falha_do_provedor',
]

export const ehCodigoErroConta = (x: unknown): x is CodigoErroConta =>
  typeof x === 'string' && (CODIGOS as readonly string[]).includes(x)

/** O que a execução guarda quando parou por causa da conta de IA. */
export interface ErroContaIa {
  codigo: CodigoErroConta
  /** o nome do provedor ou da conta, como a pessoa conhece: Claude Code, OpenAI */
  conta: string
  /** quando o limite volta, em ms desde 1970, se o provedor disse */
  voltaEm?: number
}

/** O que o botão faz: abrir Contas de IA (conectar, reconectar, ver) ou pedir de novo. */
export type AcaoErroConta = 'conectar' | 'reconectar' | 'ver_contas' | 'tentar_de_novo'

export interface TextoErroConta {
  titulo: string
  apoio: string
  acao: AcaoErroConta | null
  rotulo: string | null
}

const ROTULO: Record<AcaoErroConta, string> = {
  conectar: 'Conectar conta',
  reconectar: 'Reconectar conta',
  ver_contas: 'Ver contas de IA',
  tentar_de_novo: 'Tentar de novo',
}

const PECA_A_QUEM_CUIDA = 'Peça a quem cuida das contas de IA do time.'

const dia = (ms: number, fuso: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, day: '2-digit', month: '2-digit' }).format(new Date(ms))

/** "Volta por volta das 14:30.", com o dia quando não é hoje. */
function volta(voltaEm: number | undefined, fuso: string, agora: number): string {
  if (!voltaEm || voltaEm <= agora) return 'Volta sozinha mais tarde.'
  try {
    const hora = horaNoFuso(voltaEm, fuso)
    const hoje = dia(agora, fuso)
    const d = dia(voltaEm, fuso)
    if (d === hoje) return `Volta por volta das ${hora}.`
    if (d === dia(agora + 86_400_000, fuso)) return `Volta amanhã por volta das ${hora}.`
    return `Volta dia ${d} por volta das ${hora}.`
  } catch {
    return 'Volta sozinha mais tarde.'
  }
}

/**
 * A frase curta e o botão de cada erro de conta de IA, na conversa e em Problemas. Sem o nome do
 * agente, fala dos agentes. Quem não cuida das contas do time não ganha botão que leva a elas.
 */
export function textoErroConta(
  e: { codigo: CodigoErroConta; conta?: string; voltaEm?: number },
  o: { agente?: string; fuso?: string; agora?: number; podeContas?: boolean } = {},
): TextoErroConta {
  const conta = e.conta?.trim() || 'de IA'
  const quem = o.agente ? `${o.agente} voltar` : 'os agentes voltarem'
  const agora = o.agora ?? Date.now()
  const fuso = o.fuso || 'America/Sao_Paulo'
  let titulo: string
  let apoio: string
  let acao: AcaoErroConta
  switch (e.codigo) {
    case 'sem_conta':
      titulo = 'Nenhuma conta de IA conectada.'
      apoio = 'Conecte uma para os agentes responderem.'
      acao = 'conectar'
      break
    case 'conta_desconectada':
      titulo = `A conta ${conta} saiu.`
      apoio = `Reconecte para ${quem} a responder.`
      acao = 'reconectar'
      break
    case 'login_expirado':
      titulo = `O login da conta ${conta} venceu.`
      apoio = `Entre de novo para ${quem} a responder.`
      acao = 'reconectar'
      break
    case 'credito_esgotado':
      titulo = `O crédito da conta ${conta} acabou.`
      apoio = 'Ponha crédito no provedor ou troque de conta.'
      acao = 'ver_contas'
      break
    case 'limite_esgotado':
      titulo = `A conta ${conta} chegou ao limite.`
      apoio = volta(e.voltaEm, fuso, agora)
      acao = 'ver_contas'
      break
    default:
      titulo = `A ${e.conta?.trim() || 'conta de IA'} não respondeu.`
      apoio = 'Costuma voltar em poucos minutos.'
      acao = 'tentar_de_novo'
  }
  if (acao !== 'tentar_de_novo' && o.podeContas === false) {
    return { titulo, apoio: PECA_A_QUEM_CUIDA, acao: null, rotulo: null }
  }
  return { titulo, apoio, acao, rotulo: ROTULO[acao] }
}

/** "Lia, Davi e Caio"; a partir do quarto, "e mais N". */
export function listaDeNomes(nomes: string[]): string {
  const n = [...new Set(nomes)]
  if (n.length <= 1) return n[0] ?? ''
  if (n.length <= 3) return `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}`
  return `${n.slice(0, 3).join(', ')} e mais ${n.length - 3}`
}
