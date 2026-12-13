import { type BrotoPrefs, ESTADO_BROTO, type EstadoAgente } from '@broto/tipos'
import { useSyncExternalStore } from 'react'
import { aparenciaDasPrefs, normalizaPrefs, PREFS_PADRAO, reacaoDoEvento } from '../../public/reacoes.js'
import { api } from '../api'

/**
 * Preferências do Broto da pessoa (#789, #795, ADR 0048). O servidor é a fonte única
 * (GET/PUT /api/broto/prefs e o aviso SSE `broto-prefs`); `broto:prefs:v1` guarda a última cópia
 * neste aparelho, para abrir já com o Broto certo e para funcionar sem rede.
 * O catálogo (ids, estação, filtro de reações) é o `reacoes.js` do mascote, o mesmo do notch.
 */
export const CHAVE_PREFS = 'broto:prefs:v1'

function lerLocal(): BrotoPrefs {
  try {
    return normalizaPrefs(JSON.parse(localStorage.getItem(CHAVE_PREFS) ?? 'null'))
  } catch {
    return PREFS_PADRAO
  }
}

let prefs: BrotoPrefs = lerLocal()
const ouvintes = new Set<() => void>()

export const prefsBroto = () => prefs

/** Guarda as preferências (vindas do servidor ou do aviso) e avisa quem desenha; igual não avisa. */
export function recebePrefs(p: unknown) {
  const novas = normalizaPrefs(p)
  if (JSON.stringify(novas) === JSON.stringify(prefs)) return
  prefs = novas
  try {
    localStorage.setItem(CHAVE_PREFS, JSON.stringify(novas))
  } catch {
    // sem armazenamento: vale só nesta sessão
  }
  for (const f of ouvintes) f()
}

/** Lê do servidor; sem rede fica a cópia deste aparelho. */
export async function carregaPrefsBroto() {
  try {
    recebePrefs((await api.brotoPrefs()).prefs)
  } catch {
    // sem rede ou sem login: fica a cópia local
  }
}

/** Conta os PUTs: só a resposta do último vale (respostas fora de ordem não desfazem a escolha mais nova). */
let envio = 0

/** Muda uma ou mais preferências: vale na hora e vai para o servidor; se ele recusar, volta ao que era. */
export async function salvaPrefsBroto(parcial: Partial<BrotoPrefs>) {
  const antes = prefs
  const meu = ++envio
  recebePrefs({ ...prefs, ...parcial })
  try {
    const resp = await api.salvaBrotoPrefs(prefs)
    if (meu === envio) recebePrefs(resp.prefs)
  } catch (e) {
    if (meu === envio) recebePrefs(antes)
    throw e
  }
}

export function usePrefsBroto(): BrotoPrefs {
  return useSyncExternalStore(
    (f) => {
      ouvintes.add(f)
      return () => ouvintes.delete(f)
    },
    () => prefs,
    () => PREFS_PADRAO,
  )
}

export { aparenciaDasPrefs }

// ---- humor e filtro de reações ----

const EVENTO_DO_ESTADO: Partial<Record<EstadoAgente, string>> = {
  esperando: 'pedido-esperando',
  falhou: 'execucao-falhou',
  respondeu: 'execucao-terminou',
}

/** A pose do <broto-pet> para o estado do agente: a do catálogo quando o filtro deixa, senão a de sempre. */
export function poseDoEstado(estado: EstadoAgente, filtro: BrotoPrefs['reacoes']): string {
  const ev = EVENTO_DO_ESTADO[estado]
  const r = ev ? reacaoDoEvento(ev, filtro) : null
  return r?.pose ?? ESTADO_BROTO[estado] ?? 'idle'
}

/** Os gestos que sobrevivem ao filtro 'poucas': o que pede a pessoa (pedido, erro). */
const GESTOS_IMPORTANTES = new Set(['espera-resposta', 'ops', 'murcha'])

/** Este gesto toca com o filtro de reações da pessoa? */
export function gestoPermitido(gesto: string, filtro: BrotoPrefs['reacoes']): boolean {
  if (filtro === 'todas') return true
  if (filtro === 'nenhuma') return false
  return GESTOS_IMPORTANTES.has(gesto)
}

// ---- cumprimento (primeira vez do dia) ----

const CHAVE_CUMPRIMENTO = 'broto:cumprimento'
const diaLocal = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Só cumprimenta a primeira vez do dia neste aparelho; devolve true e já marca o dia. */
export function cumprimentaHoje(agora = new Date()): boolean {
  const hoje = diaLocal(agora)
  try {
    if (localStorage.getItem(CHAVE_CUMPRIMENTO) === hoje) return false
    localStorage.setItem(CHAVE_CUMPRIMENTO, hoje)
  } catch {
    // sem armazenamento: cumprimenta uma vez por sessão (quem chama guarda a flag)
  }
  return true
}
