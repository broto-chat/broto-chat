import type { EstadoAgente } from './agente'
import type { EXPRESSOES_BROTO } from './aparencia'
import type { ReacaoNotch } from './notch'

type ExpressaoBroto = (typeof EXPRESSOES_BROTO)[number]

export type EstadoVivo = 'pedido' | 'erro' | 'terminou' | 'trabalhando' | 'ocioso' | 'dormindo'

export const ESTADOS_VIVO: readonly EstadoVivo[] = [
  'pedido',
  'erro',
  'trabalhando',
  'terminou',
  'ocioso',
  'dormindo',
]

export interface GestoVivo {
  entrada: string | null
  entradaPequena?: string
  enquanto: string | null
  expressao: ExpressaoBroto
  expressaoPequena?: ExpressaoBroto
  rotulo: string
}

export const GESTOS_VIVO: Record<EstadoVivo, GestoVivo> = {
  pedido: {
    entrada: 'percebe-alerta',
    enquanto: 'espera-resposta',
    expressao: 'attentif',
    rotulo: 'pede seu ok',
  },
  erro: { entrada: 'murcha', enquanto: null, expressao: 'triste', rotulo: 'deu erro' },
  terminou: {
    entrada: 'orgulhoso',
    entradaPequena: 'concorda',
    enquanto: null,
    expressao: 'fier',
    expressaoPequena: 'heureux',
    rotulo: 'terminou',
  },
  trabalhando: {
    entrada: 'pensa-rapido',
    enquanto: 'carregando',
    expressao: 'curieux',
    rotulo: 'trabalhando',
  },
  ocioso: { entrada: null, enquanto: null, expressao: 'neutre', rotulo: 'parado' },
  dormindo: { entrada: 'boceja', enquanto: 'cochila', expressao: 'somnolent', rotulo: 'dormindo' },
}

export const DORME_APOS_MS = 10 * 60 * 1000

export const PASSOS_ENTREGA_GRANDE = 8

export function gestosDoMapa(): string[] {
  const ids = new Set<string>()
  for (const g of Object.values(GESTOS_VIVO))
    for (const id of [g.entrada, g.entradaPequena, g.enquanto]) if (id) ids.add(id)
  return [...ids]
}

export function gestoDeEntrada(estado: EstadoVivo, op: { pequena?: boolean } = {}): string | null {
  const g = GESTOS_VIVO[estado]
  return (op.pequena && g.entradaPequena) || g.entrada
}

export function expressaoDoEstado(estado: EstadoVivo, op: { pequena?: boolean } = {}): ExpressaoBroto {
  const g = GESTOS_VIVO[estado]
  return (op.pequena && g.expressaoPequena) || g.expressao
}

export function estadoVivo(e: { estado: EstadoAgente; pedeOk?: boolean; paradoHaMs?: number }): EstadoVivo {
  const ativos: EstadoVivo[] = []
  if (e.pedeOk || e.estado === 'esperando') ativos.push('pedido')
  if (e.estado === 'falhou') ativos.push('erro')
  if (e.estado === 'pensando' || e.estado === 'trabalhando') ativos.push('trabalhando')
  if (e.estado === 'respondeu') ativos.push('terminou')
  if (e.estado === 'dormindo' || (e.estado === 'parado' && (e.paradoHaMs ?? 0) >= DORME_APOS_MS))
    ativos.push('dormindo')
  else if (e.estado === 'parado') ativos.push('ocioso')
  return vence(ativos)
}

export function vence(ativos: readonly EstadoVivo[]): EstadoVivo {
  return ESTADOS_VIVO.find((e) => ativos.includes(e)) ?? 'ocioso'
}

export const interrompe = (estado: EstadoVivo) => estado === 'pedido'

export const rotuloDoBroto = (nome: string, estado: EstadoVivo) => `${nome}, ${GESTOS_VIVO[estado].rotulo}`

export const GESTO_DO_AVISO_NOTCH: Record<ReacaoNotch, string> = {
  pedido: GESTOS_VIVO.pedido.entrada as string,
  entrega: GESTOS_VIVO.terminou.entrada as string,
  falha: GESTOS_VIVO.erro.entrada as string,
}
