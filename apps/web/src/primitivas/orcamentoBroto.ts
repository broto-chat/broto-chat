export const MAX_VIVOS = 6

export interface PedidoDeVida {
  visivel: boolean
  interativo: boolean
  reagindo: boolean
  ocupado: boolean
  tamanho: number
}

export const pesoDoPedido = (p: PedidoDeVida) =>
  (p.interativo ? 1000 : 0) + (p.reagindo ? 500 : 0) + (p.ocupado ? 100 : 0) + p.tamanho

export function escolheVivos<K>(
  pedidos: Map<K, PedidoDeVida>,
  max = MAX_VIVOS,
  antes: Set<K> = new Set(),
): Set<K> {
  const lista = [...pedidos].filter(([, p]) => p.visivel)
  lista.sort(
    ([ka, a], [kb, b]) => pesoDoPedido(b) - pesoDoPedido(a) || Number(antes.has(kb)) - Number(antes.has(ka)),
  )
  return new Set(lista.slice(0, max).map(([k]) => k))
}

export function criarOrcamento(max = MAX_VIVOS) {
  const pedidos = new Map<symbol, PedidoDeVida>()
  const ouvintes = new Map<symbol, (vivo: boolean) => void>()
  let vivos = new Set<symbol>()
  let agendado = false
  const recalcula = () => {
    agendado = false
    const novos = escolheVivos(pedidos, max, vivos)
    for (const [k, f] of ouvintes) if (novos.has(k) !== vivos.has(k)) f(novos.has(k))
    vivos = novos
  }
  const agenda = () => {
    if (agendado) return
    agendado = true
    queueMicrotask(recalcula)
  }
  return {
    entra(pedido: PedidoDeVida, aoMudar: (vivo: boolean) => void) {
      const k = Symbol('broto')
      pedidos.set(k, pedido)
      ouvintes.set(k, aoMudar)
      agenda()
      return {
        muda(p: Partial<PedidoDeVida>) {
          const atual = pedidos.get(k)
          if (!atual) return
          const novo = { ...atual, ...p }
          if (Object.entries(novo).every(([c, v]) => atual[c as keyof PedidoDeVida] === v)) return
          pedidos.set(k, novo)
          agenda()
        },
        sai() {
          pedidos.delete(k)
          ouvintes.delete(k)
          vivos.delete(k)
          agenda()
        },
        vivo: () => vivos.has(k),
      }
    },
    recalcula,
  }
}
