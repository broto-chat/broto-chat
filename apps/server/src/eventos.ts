import type { Aviso, Id } from '@broto/tipos'

type Ouvinte = (a: Aviso, id: string) => void

/** Quantos avisos e por quanto tempo a central guarda por workspace (#694, ADR 0051). */
export const MAX_AVISOS = 500
export const MAX_IDADE_MS = 5 * 60_000

type Guardado = { n: number; a: Aviso; em: number }
type Buraco = { motivo: 'desconhecido' | 'fora-da-janela' | 'outro-servidor' }
type Historico = { epoca: string; proximo: number; itens: Guardado[] }

/** Quem está olhando cada workspace, para o SSE, e os últimos avisos para quem volta de uma queda. */
export class Central {
  private readonly ouvintes = new Map<Id, Set<Ouvinte>>()
  private readonly historicos = new Map<Id, Historico>()

  constructor(private readonly agora: () => number = Date.now) {}

  private historico(workspaceId: Id): Historico {
    let h = this.historicos.get(workspaceId)
    if (!h) {
      // a época muda a cada servidor e a cada workspace: id velho ou de outro lugar nunca casa
      h = { epoca: crypto.randomUUID().replaceAll('-', '').slice(0, 8), proximo: 1, itens: [] }
      this.historicos.set(workspaceId, h)
    }
    return h
  }

  private poda(h: Historico) {
    const corte = this.agora() - MAX_IDADE_MS
    let i = 0
    while (i < h.itens.length - MAX_AVISOS || (i < h.itens.length && (h.itens[i] as Guardado).em < corte)) i++
    if (i) h.itens.splice(0, i)
  }

  ouve(workspaceId: Id, f: Ouvinte) {
    let s = this.ouvintes.get(workspaceId)
    if (!s) {
      s = new Set()
      this.ouvintes.set(workspaceId, s)
    }
    s.add(f)
    return () => {
      s?.delete(f)
      if (s?.size === 0) this.ouvintes.delete(workspaceId)
    }
  }

  avisa(workspaceId: Id, a: Aviso) {
    const h = this.historico(workspaceId)
    const n = h.proximo++
    h.itens.push({ n, a, em: this.agora() })
    this.poda(h)
    const id = `${h.epoca}.${n}`
    for (const f of this.ouvintes.get(workspaceId) ?? []) {
      try {
        f(a, id)
      } catch {
        // um ouvinte quebrado não derruba os outros
      }
    }
  }

  /**
   * O que faltou depois de `ultimo` (o Last-Event-ID), em ordem. Sem id, não há o que reenviar.
   * Id malformado, de outro servidor ou workspace, ou fora da janela guardada: `recarregue`.
   */
  desde(workspaceId: Id, ultimo: string | null | undefined): { avisos: { id: string; a: Aviso }[] } | Buraco {
    if (!ultimo) return { avisos: [] }
    const m = /^([0-9a-f]{8})\.([1-9][0-9]{0,15})$/.exec(ultimo)
    const h = this.historicos.get(workspaceId)
    if (!m || !h || m[1] !== h.epoca) return { motivo: m ? 'outro-servidor' : 'desconhecido' }
    const n = Number(m[2])
    this.poda(h)
    if (n >= h.proximo) return { motivo: 'desconhecido' }
    const primeiro = h.itens[0]?.n ?? h.proximo
    if (n + 1 < primeiro) return { motivo: 'fora-da-janela' }
    return {
      avisos: h.itens.filter((x) => x.n > n).map((x) => ({ id: `${h.epoca}.${x.n}`, a: x.a })),
    }
  }
}
