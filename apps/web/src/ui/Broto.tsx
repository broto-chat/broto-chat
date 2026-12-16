import { criarAgendador, criarReator, type OpcoesReage, temperamento } from '@broto/mascote/comportamento'
import {
  CHAPEUS_BROTO,
  ESTADO_BROTO,
  type EstadoAgente,
  EXPRESSOES_BROTO,
  NOME_EXPRESSAO,
} from '@broto/tipos'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { BrotoPetElement } from '../broto.d'
import { useEstado } from '../store'
import { criarOrcamento } from './orcamentoBroto'

/**
 * Ponto único das reações de um agente (lista, conversa, galeria): prioridade, intervalo
 * mínimo e troca pelo temperamento. Eventos vão para todos os Brotos do agente; `so` toca
 * num só (ponteiro em cima de um card). Os ids são os do catálogo do broto-chat-mascot
 * (`customElements.get('broto-pet').reacoes`); expressões e ações (`heureux`, `swirl`) passam direto.
 */
const reator = criarReator()
/** os Brotos que se mexem ao mesmo tempo na página (os outros param numa pose) */
const orcamento = criarOrcamento()
const agendador = criarAgendador()

export function reage(agenteId: string, reacao: string, opcoes?: OpcoesReage) {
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

/** 3 cliques em 1 s no Broto: ele fica bravo (com humor). */
const BRAVO_CLIQUES = 3
const BRAVO_JANELA_MS = 1000
/** o primeiro Broto grande e interativo da sessão olha a sala ao abrir */
let chegou = false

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
  /** chapéu do mascote (nenhum, natal, bruxa); sem ele vale o do agente */
  chapeu?: string | undefined
  /** entrega o elemento, para quem quer tocar um gesto do catálogo */
  aoMontar?: (el: BrotoPetElement | null) => void
}) {
  const ref = useRef<BrotoPetElement>(null)
  const doAgente = useEstado((e) => (agenteId ? e.painel?.agentes.find((a) => a.id === agenteId) : undefined))
  const expressaoFinal = expressao
  const idChapeu = chapeu ?? doAgente?.chapeu ?? 'nenhum'
  const acessorio = (CHAPEUS_BROTO as readonly string[]).includes(idChapeu) ? idChapeu : 'nenhum'
  const caixa = useRef<HTMLSpanElement>(null)
  // a pessoa escrevendo acorda o agente dormindo (só a cara: o estado real não muda)
  const acordado = useAcordado(agenteId)
  const estado = acordado && estadoDoAgente === 'dormindo' ? 'parado' : estadoDoAgente
  const ocioso = useOcioso() && estado === 'parado' && !interativo
  const foraDaTela = useRef(false)
  const [visivel, setVisivel] = useState(true)
  const [temVez, setTemVez] = useState(false)
  // reação que chegou com o Broto parado: ele ganha a vez e toca quando voltar a se mexer
  const [reagindo, setReagindo] = useState(0)
  const pendente = useRef<string | null>(null)
  const congela = ocioso || !temVez
  const vaga = useRef<ReturnType<typeof orcamento.entra> | null>(null)
  const ocupado = estado === 'pensando' || estado === 'trabalhando'
  const pedido = { visivel: visivel && !ocioso, interativo, reagindo: reagindo > 0, ocupado, tamanho }
  const pedidoRef = useRef(pedido)
  pedidoRef.current = pedido
  useEffect(() => {
    const v = orcamento.entra(pedidoRef.current, setTemVez)
    vaga.current = v
    return () => {
      v.sai()
      vaga.current = null
    }
  }, [])
  useEffect(() => {
    vaga.current?.muda(pedido)
  })
  useEffect(() => {
    if (!reagindo) return
    const t = setTimeout(() => setReagindo(0), 3000)
    return () => clearTimeout(t)
  }, [reagindo])
  useEffect(() => {
    if (congela || !pendente.current) return
    const r = pendente.current
    pendente.current = null
    const t = setTimeout(() => ref.current?.reage?.(r), 120)
    return () => clearTimeout(t)
  }, [congela])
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
      toca: (r) => {
        setReagindo(Date.now())
        if (dados.current.congela) {
          pendente.current = r
          return true
        }
        return ref.current?.reage?.(r)
      },
      temperamento: () => temperamento(agenteId, dados.current.expressao),
    })
  }, [agenteId])
  // fora da tela não gasta gesto
  useEffect(() => {
    const el = caixa.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const o = new IntersectionObserver((es) => {
      for (const e of es) {
        foraDaTela.current = !e.isIntersecting
        setVisivel(e.isIntersecting)
      }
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
  // cliques seguidos no Broto: ele fica bravo (gesto `bravo` do catálogo)
  useEffect(() => {
    const el = ref.current
    if (!agenteId || !interativo || !el) return
    let toques: number[] = []
    const f = () => {
      const t = Date.now()
      toques = [...toques.filter((x) => t - x < BRAVO_JANELA_MS), t]
      if (toques.length >= BRAVO_CLIQUES) {
        toques = []
        reage(agenteId, 'bravo', { prioridade: 'evento', so: caixa.current })
      }
    }
    el.addEventListener('broto-toque', f)
    return () => el.removeEventListener('broto-toque', f)
  }, [agenteId, interativo])
  // chegada: o primeiro Broto grande e interativo da sessão olha a sala ao abrir
  useEffect(() => {
    if (!agenteId || !interativo || tamanho < 40 || chegou) return
    const t = setTimeout(() => {
      if (chegou) return
      chegou = true
      reage(agenteId, 'varre-sala', { prioridade: 'ocioso', so: caixa.current })
    }, 900)
    return () => clearTimeout(t)
  }, [agenteId, interativo, tamanho])
  useEffect(() => {
    if (!reacao) return
    setReagindo(Date.now())
    if (dados.current.congela) {
      pendente.current = reacao
      return
    }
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
        color={cor}
        state={ESTADO_BROTO[estado] ?? 'idle'}
        size={tamanho}
        follow={seguir || undefined}
        {...(acessorio !== 'nenhum' ? { acessorio } : {})}
        interactive={interativo || undefined}
        {...(expressaoFinal ? { expression: expressaoFinal } : {})}
        {...(olhar ? { look: olhar } : {})}
        {...(agenteId ? { semente: agenteId } : {})}
      />
    </span>
  )
}
