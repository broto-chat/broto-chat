import {
  criarAgendador,
  criarEventos,
  criarReator,
  type OpcoesReage,
  temperamento,
} from '@broto/mascote/comportamento'
import type { Aviso } from '@broto/tipos'
import { useSyncExternalStore } from 'react'
import { leEstado } from './estado'

/**
 * A vida dos Brotos do app, a mesma da web: um reator por agente (prioridade, intervalo mínimo,
 * troca pelo temperamento), os gestos ociosos e as reações aos avisos do servidor.
 */
const reator = criarReator()
export const agendador = criarAgendador()

export function reage(agenteId: string, reacao: string, opcoes?: OpcoesReage) {
  return reator.reage(agenteId, reacao, opcoes)
}

export const registraBroto = reator.registra
export const ultimoEvento = reator.ultimoEvento
export { temperamento }

/** Brotos vivos na tela, para a espiadinha. */
const vivos = new Map<object, string>()
export function marcaVivo(chave: object, agenteId: string) {
  vivos.set(chave, agenteId)
  return () => vivos.delete(chave)
}

/** `espiadinha` em até dois Brotos de outros agentes na tela (alguém fez algo). */
export function espiadinha(origem: string) {
  const porAgente = new Map<string, object>()
  for (const [chave, id] of vivos) if (id !== origem && !porAgente.has(id)) porAgente.set(id, chave)
  const lista = [...porAgente]
  for (let i = 0; i < 2 && lista.length; i++) {
    const [id, chave] = lista.splice(Math.floor(Math.random() * lista.length), 1)[0] as [string, object]
    reage(id, 'espiadinha', { prioridade: 'ocioso', so: chave })
  }
}

let aberta: string | null = null
const eventos = criarEventos({
  reage: (agenteId, reacao) => reage(agenteId, reacao),
  espia: espiadinha,
  aberta: () => aberta,
  conversa: (id) => leEstado().conversas.find((c) => c.id === id),
})

/** Cada aviso do servidor vira um gesto no Broto do agente (o mesmo mapa da web). */
export function reageAoAviso(a: Aviso, conversaAberta: string | null) {
  aberta = conversaAberta
  eventos.processa(a)
}

/**
 * Agentes dormindo que a pessoa acordou ao escrever para eles: ficam de olhos abertos enquanto
 * ela digita e um pouco depois, e voltam a dormir sozinhos.
 */
export const ACORDADO_MS = 15000
const acordados = new Map<string, ReturnType<typeof setTimeout>>()
const ouvem = new Set<() => void>()
const avisa = () => {
  for (const f of ouvem) f()
}

/** Abre os olhos dos Brotos do agente; devolve se ele estava dormindo. */
export function acorda(agenteId: string): boolean {
  const antes = acordados.get(agenteId)
  if (antes !== undefined) clearTimeout(antes)
  acordados.set(
    agenteId,
    setTimeout(() => {
      acordados.delete(agenteId)
      avisa()
    }, ACORDADO_MS),
  )
  if (antes === undefined) avisa()
  return antes === undefined
}

export function useAcordado(agenteId: string | undefined) {
  return useSyncExternalStore(
    (f) => {
      ouvem.add(f)
      return () => ouvem.delete(f)
    },
    () => (agenteId ? acordados.has(agenteId) : false),
  )
}
