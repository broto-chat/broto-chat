import { useEffect, useRef, useState } from 'react'
import { vai } from '../rota'
import { ouveAvisos, useEstado } from '../store'
import { avisa } from './Avisos'
import { comecaReuniao, type GravacaoReuniao, terminaReuniao, useGravacaoReuniao } from './gravaReuniao'
import { microfoneAberto, useMicrofoneAberto } from './microfoneEmUso'

/** A ponte do app de computador (preload): só existe dentro dele. */
type PonteReuniao = { estado: (e: unknown) => void }
const ponte = (): PonteReuniao | undefined =>
  (window as { brotoApp?: { reuniao?: PonteReuniao } }).brotoApp?.reuniao

/** O que o notch pode pedir à página (o app chama com o gesto da pessoa). */
interface AcoesDoNotch {
  gravar: (o?: { eventoId?: string; titulo?: string }) => Promise<void>
  terminar: () => Promise<void>
  abrir: () => void
}
declare global {
  interface Window {
    __brotoReuniao?: AcoesDoNotch
  }
}

const tituloDeAgora = () =>
  `Reunião de ${new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`

/**
 * No app de computador: conta ao notch a reunião gravando (e, depois, que as notas estão sendo
 * escritas e ficaram prontas) e se a página usa o microfone; e deixa o notch gravar, terminar e
 * abrir a reunião. Fora do app, não faz nada.
 */
export function useReuniaoNoApp() {
  const ws = useEstado((e) => e.ws)
  const g = useGravacaoReuniao()
  const mic = useMicrofoneAberto()
  const [escrevendo, setEscrevendo] = useState<{ id: string; titulo: string; decorrido: number } | null>(null)
  const antes = useRef<GravacaoReuniao | null>(null)

  // a gravação acabou: as notas estão sendo escritas
  useEffect(() => {
    const a = antes.current
    if (a && !g) setEscrevendo({ id: a.reuniaoId, titulo: a.titulo, decorrido: a.decorrido })
    antes.current = g
  }, [g])

  // as notas ficaram prontas (ou falharam): o notch avisa e volta ao normal
  useEffect(() => {
    if (!escrevendo) return
    const para = ouveAvisos((a) => {
      if (a.tipo !== 'reuniao' || a.reuniao.id !== escrevendo.id) return
      if (a.reuniao.estado !== 'pronta' && a.reuniao.estado !== 'falhou') return
      ponte()?.estado({
        reuniao: null,
        microfone: microfoneAberto(),
        ...(a.reuniao.estado === 'pronta' ? { pronta: a.reuniao.titulo } : {}),
      })
      setEscrevendo(null)
    })
    const t = setTimeout(() => setEscrevendo(null), 3 * 60_000)
    return () => {
      para()
      clearTimeout(t)
    }
  }, [escrevendo])

  // o estado de agora, a cada mudança (as barrinhas mudam umas 8 vezes por segundo)
  useEffect(() => {
    const p = ponte()
    if (!p) return
    const reuniao = g
      ? {
          estado: g.terminando ? 'terminando' : 'gravando',
          titulo: g.titulo,
          decorrido: Math.min(86_400, Math.floor(g.decorrido / 1000)),
          nivel: Math.round(Math.max(g.niveis.eu, g.niveis.outros) * 10),
          chamada: g.fontes.outros === 'ouvindo',
          falas: g.falas,
        }
      : escrevendo
        ? {
            estado: 'escrevendo',
            titulo: escrevendo.titulo,
            decorrido: Math.min(86_400, Math.floor(escrevendo.decorrido / 1000)),
            nivel: 0,
            chamada: false,
            falas: [],
          }
        : null
    p.estado({ reuniao, microfone: mic })
  }, [g, escrevendo, mic])

  // o que o notch pede
  useEffect(() => {
    if (!ponte() || !ws) return
    window.__brotoReuniao = {
      gravar: async (o) => {
        try {
          const r = await comecaReuniao(ws, o?.titulo || tituloDeAgora(), o?.eventoId)
          vai(`/w/${ws}/reunioes/${r.id}`)
        } catch (e) {
          avisa((e as Error).message, { erro: true })
        }
      },
      terminar: () => terminaReuniao(),
      abrir: () => {
        const id = antes.current?.reuniaoId ?? escrevendo?.id
        vai(id ? `/w/${ws}/reunioes/${id}` : `/w/${ws}/reunioes`)
      },
    }
    return () => {
      delete window.__brotoReuniao
    }
  }, [ws, escrevendo])
}
