import { type EstadoAgente, EXPRESSOES_BROTO, NOME_EXPRESSAO } from '@broto/tipos'
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { CHAPEUS } from '../../public/reacoes.js'
import type { BrotoPetElement } from '../broto.d'
import { useEstado } from '../store'
import { criarAgendador } from './agendador'
import {
  aparenciaDasPrefs,
  cumprimentaHoje,
  gestoPermitido,
  poseDoEstado,
  prefsBroto,
  usePrefsBroto,
} from './prefsBroto'
import { criarReator, type OpcoesReage } from './reator'
import { temperamento } from './temperamento'

/**
 * Ponto único das reações de um agente (lista, conversa, galeria): prioridade, intervalo
 * mínimo e troca pelo temperamento. Eventos vão para todos os Brotos do agente; `so` toca
 * num só (ponteiro em cima de um card). Expressões antigas (`heureux`, `swirl`) passam direto.
 */
const reator = criarReator()
const agendador = criarAgendador()

export function reage(agenteId: string, reacao: string, opcoes?: OpcoesReage) {
  // 'poucas' deixa só o que pede a pessoa e 'nenhuma' cala os gestos (preferência do Broto, #795)
  if (!gestoPermitido(reacao, prefsBroto().reacoes)) return false
  return reator.reage(agenteId, reacao, opcoes)
}

/**
 * Agentes dormindo que a pessoa acordou ao começar a escrever para eles (#554): ficam de olhos
 * abertos enquanto ela digita e um pouco depois, e voltam a dormir sozinhos.
 */
export const ACORDADO_MS = 15000
const acordados = new Map<string, ReturnType<typeof setTimeout>>()
const ouvemAcordar = new Set<() => void>()
const avisaAcordar = () => {
  for (const f of ouvemAcordar) f()
}

/** Abre os olhos dos Brotos do agente; devolve se ele estava dormindo (acabou de acordar). */
export function acorda(agenteId: string): boolean {
  const antes = acordados.get(agenteId)
  if (antes !== undefined) clearTimeout(antes)
  acordados.set(
    agenteId,
    setTimeout(() => {
      acordados.delete(agenteId)
      avisaAcordar()
    }, ACORDADO_MS),
  )
  if (antes === undefined) avisaAcordar()
  return antes === undefined
}

function useAcordado(agenteId: string | undefined) {
  return useSyncExternalStore(
    (f) => {
      ouvemAcordar.add(f)
      return () => ouvemAcordar.delete(f)
    },
    () => (agenteId ? acordados.has(agenteId) : false),
    () => false,
  )
}

/** 3 cutucadas em 1,7 s deixam tonto (spec #786); o tonto dura o que a pose dura (3,3 s) */
const TONTO_CUTUCADAS = 3
const TONTO_JANELA_MS = 1700
let cumprimentou = false

/** Brotos vivos no agendador (para o espreguiçar na volta). */
const vivos = new Set<{ agenteId: string; el: HTMLElement | null }>()
const VOLTA_LONGA_MS = 30 * 60 * 1000
let ociosoDesde = 0

function espreguica() {
  const lista = [...vivos].filter((v) => v.el)
  for (let i = 0; i < 2 && lista.length; i++) {
    const v = lista.splice(Math.floor(Math.random() * lista.length), 1)[0]
    if (v) reage(v.agenteId, 'espreguica', { prioridade: 'ocioso', so: v.el })
  }
}

/** `espiadinha` em até 2 Brotos visíveis de outros agentes (alguém fez algo: entrega, tarefa feita). */
export function espiadinha(origem: string) {
  const vh = typeof innerHeight === 'number' ? innerHeight : 0
  const vw = typeof innerWidth === 'number' ? innerWidth : 0
  const porAgente = new Map<string, HTMLElement>()
  for (const v of vivos) {
    if (v.agenteId === origem || !v.el || !v.el.isConnected || porAgente.has(v.agenteId)) continue
    const r = v.el.getBoundingClientRect()
    if (r.width > 0 && r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw)
      porAgente.set(v.agenteId, v.el)
  }
  const lista = [...porAgente]
  for (let i = 0; i < 2 && lista.length; i++) {
    const [id, el] = lista.splice(Math.floor(Math.random() * lista.length), 1)[0] as [string, HTMLElement]
    reage(id, 'espiadinha', { prioridade: 'ocioso', so: el })
  }
}

/**
 * Ocioso: sem ponteiro, teclado ou toque por 20s, os Brotos em repouso congelam numa pose.
 * Cada <broto-pet> tem seu laço de animação (~30 quadros por segundo) e o app aberto parado
 * gastava CPU e GPU à toa (#155). Qualquer atividade os acorda.
 */
const OCIOSO_MS = 20000
let ocioso = false
let relogioOcioso: ReturnType<typeof setTimeout> | undefined
const assinantes = new Set<() => void>()

function muda(v: boolean) {
  if (ocioso === v) return
  ocioso = v
  if (v) ociosoDesde = Date.now()
  else if (ociosoDesde && Date.now() - ociosoDesde > VOLTA_LONGA_MS) setTimeout(espreguica, 400)
  for (const f of assinantes) f()
}

function atividade() {
  muda(false)
  clearTimeout(relogioOcioso)
  relogioOcioso = setTimeout(() => muda(true), OCIOSO_MS)
}

function assina(f: () => void) {
  if (assinantes.size === 0 && typeof window !== 'undefined') {
    for (const e of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'focus'])
      window.addEventListener(e, atividade, { passive: true })
    atividade()
  }
  assinantes.add(f)
  return () => {
    assinantes.delete(f)
    if (assinantes.size === 0 && typeof window !== 'undefined') {
      for (const e of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'focus'])
        window.removeEventListener(e, atividade)
      clearTimeout(relogioOcioso)
      ocioso = false
    }
  }
}

function useOcioso() {
  return useSyncExternalStore(
    assina,
    () => ocioso,
    () => false,
  )
}

/** O Broto animado (Web Component do broto-chat-mascot). */
export function Broto({
  cor = 'ouro',
  estado: estadoDoAgente = 'parado',
  tamanho = 28,
  seguir = false,
  expressao,
  olhar,
  interativo = false,
  agenteId,
  reacao,
  chapeu,
  chapeuCor,
  aoMontar,
}: {
  cor?: string
  estado?: EstadoAgente
  tamanho?: number
  seguir?: boolean
  /** expressão de repouso (a personalidade do agente) */
  expressao?: string | undefined
  /** olhar parado: cima, baixo, esquerda, direita */
  olhar?: string | undefined
  /** reage ao ponteiro: atento, feliz no clique, contente com carinho */
  interativo?: boolean
  /** recebe as reações deste agente */
  agenteId?: string | undefined
  /** reação ao montar (um agente que acabou de nascer, por exemplo) */
  reacao?: string | undefined
  /** chapéu (id do catálogo) e cor do chapéu; sem eles vale o do agente (#907: aparência é por agente) */
  chapeu?: string | undefined
  chapeuCor?: string | undefined
  /** entrega o elemento, para quem quer tocar uma pose (ver feliz, tonto, acenar) */
  aoMontar?: (el: BrotoPetElement | null) => void
}) {
  const ref = useRef<BrotoPetElement>(null)
  const prefs = usePrefsBroto()
  const ap = aparenciaDasPrefs(prefs)
  const doAgente = useEstado((e) => (agenteId ? e.painel?.agentes.find((a) => a.id === agenteId) : undefined))
  // a cor livre #rrggbb do agente (#887) vale mais que a da paleta
  const corFinal = doAgente?.corLivre ?? cor
  const expressaoFinal = expressao
  const idChapeu = chapeu ?? doAgente?.chapeu ?? 'nenhum'
  const acessorio = CHAPEUS.find((c) => c.id === idChapeu)?.acessorio ?? 'nenhum'
  const corDoChapeu = chapeuCor ?? doAgente?.chapeuCor ?? 'natural'
  const caixa = useRef<HTMLSpanElement>(null)
  // a pessoa escrevendo acorda o agente dormindo (só a cara: o estado real não muda)
  const acordado = useAcordado(agenteId)
  const estado = acordado && estadoDoAgente === 'dormindo' ? 'parado' : estadoDoAgente
  const congela = useOcioso() && estado === 'parado' && !interativo
  const foraDaTela = useRef(false)
  const dados = useRef({ estado, tamanho, congela, expressao: expressaoFinal })
  dados.current = { estado, tamanho, congela, expressao: expressaoFinal }
  useEffect(() => {
    aoMontar?.(ref.current)
    return () => aoMontar?.(null)
  }, [aoMontar])
  // reações do agente (eventos, ponteiro, gestos ociosos)
  useEffect(() => {
    if (!agenteId) return
    return reator.registra(agenteId, {
      el: caixa.current,
      toca: (r) => ref.current?.reage?.(r),
      temperamento: () => temperamento(agenteId, dados.current.expressao),
    })
  }, [agenteId])
  // fora da tela não gasta gesto
  useEffect(() => {
    const el = caixa.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const o = new IntersectionObserver((es) => {
      for (const e of es) foraDaTela.current = !e.isIntersecting
    })
    o.observe(el)
    return () => o.disconnect()
  }, [])
  // gestos ociosos: só Broto de agente, 24 px ou mais e acordado
  useEffect(() => {
    if (!agenteId || tamanho < 24 || congela) return
    const v = { agenteId, el: caixa.current }
    vivos.add(v)
    const tira = agendador.registra({
      temperamento: () => temperamento(agenteId, dados.current.expressao),
      estado: () => ({
        congelado: dados.current.congela,
        foraDaTela: foraDaTela.current,
        tamanho: dados.current.tamanho,
        ocupado: dados.current.estado === 'pensando' || dados.current.estado === 'trabalhando',
        dormindo: dados.current.estado === 'dormindo',
        reacaoEventoEm: reator.ultimoEvento(agenteId),
      }),
      gesto: (id) => {
        const e = dados.current.estado
        if (
          e === 'parado' ||
          e === 'esperando' ||
          e === 'pensando' ||
          e === 'trabalhando' ||
          e === 'dormindo'
        )
          reage(agenteId, id, { prioridade: 'ocioso', so: caixa.current })
      },
    })
    return () => {
      vivos.delete(v)
      tira()
    }
  }, [agenteId, tamanho, congela])
  // cutucar: 3 cliques em 1,7 s deixam o Broto tonto por 3,3 s (movimento reduzido e 'nenhuma': sem tonto)
  useEffect(() => {
    const el = ref.current
    if (!agenteId || !interativo || !el) return
    let toques: number[] = []
    const f = () => {
      const t = Date.now()
      toques = [...toques.filter((x) => t - x < TONTO_JANELA_MS), t]
      if (toques.length >= TONTO_CUTUCADAS) {
        toques = []
        if (prefsBroto().reacoes !== 'nenhuma') ref.current?.reage?.('tonto')
      }
    }
    el.addEventListener('broto-toque', f)
    return () => el.removeEventListener('broto-toque', f)
  }, [agenteId, interativo])
  // cumprimento: o primeiro Broto grande e interativo do dia acena ao abrir o app
  useEffect(() => {
    if (!agenteId || !interativo || tamanho < 40 || cumprimentou) return
    const t = setTimeout(() => {
      if (cumprimentou || prefsBroto().reacoes !== 'todas' || !cumprimentaHoje()) return
      cumprimentou = true
      ref.current?.reage?.('acena')
    }, 900)
    return () => clearTimeout(t)
  }, [agenteId, interativo, tamanho])
  useEffect(() => {
    if (!reacao) return
    // o elemento termina de montar no próximo quadro
    const t = setTimeout(() => ref.current?.reage?.(reacao), 120)
    return () => clearTimeout(t)
  }, [reacao])
  return (
    <span
      ref={caixa}
      className={`broto ${interativo ? 'broto-interativo' : ''}`}
      style={{ width: tamanho, height: tamanho }}
      aria-hidden="true"
    >
      <broto-pet
        key={congela ? 'congelado' : 'vivo'}
        ref={ref}
        frozen={congela ? 0 : undefined}
        color={corFinal}
        state={poseDoEstado(estado, prefs.reacoes)}
        size={tamanho}
        follow={(seguir && ap.segue) || undefined}
        {...(acessorio !== 'nenhum' ? { acessorio, 'chapeu-cor': corDoChapeu } : {})}
        interactive={interativo || undefined}
        {...(expressaoFinal ? { expression: expressaoFinal } : {})}
        {...(olhar ? { look: olhar } : {})}
        {...(agenteId ? { semente: agenteId } : {})}
      />
    </span>
  )
}

/** Escolha da personalidade: cada expressão aparece no próprio Broto do agente. */
export function EscolheExpressao({
  cor,
  valor,
  muda,
  previa,
  colunas = 3,
}: {
  cor: string
  valor: string
  muda: (e: string) => void
  /** ao passar o mouse, o Broto grande mostra a personalidade antes de escolher */
  previa?: (e: string | null) => void
  colunas?: number
}) {
  return (
    <fieldset
      className="expressoes"
      aria-label="Personalidade do Broto"
      style={{ gridTemplateColumns: `repeat(${colunas}, minmax(0, 1fr))` }}
      onMouseLeave={() => previa?.(null)}
    >
      {EXPRESSOES_BROTO.map((e) => (
        <button
          key={e}
          type="button"
          aria-pressed={valor === e}
          className={valor === e ? 'sel' : ''}
          onClick={() => muda(e)}
          onMouseEnter={() => previa?.(e)}
          onFocus={() => previa?.(e)}
          onBlur={() => previa?.(null)}
        >
          <Broto cor={cor} expressao={e} tamanho={44} />
          <span>{NOME_EXPRESSAO[e]}</span>
        </button>
      ))}
    </fieldset>
  )
}
