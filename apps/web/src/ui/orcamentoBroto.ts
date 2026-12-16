/**
 * Quantos Brotos se mexem ao mesmo tempo na página. Cada Broto vivo custa pintura a cada quadro
 * (filtros do SVG e o chapéu 3D): com o time inteiro trabalhando, a tela inicial tinha 33 Brotos
 * vivos e caía para 10 quadros por segundo. Os que ficam de fora param numa pose e voltam a se
 * mexer quando ganham a vez: primeiro o que a pessoa toca, depois o que está reagindo, depois o
 * de quem está trabalhando, e entre iguais o maior.
 */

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

/** Quais Brotos ficam vivos: os visíveis de maior peso, até `max`; empate fica com quem já estava. */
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

/** O orçamento da página: cada Broto pede vida, e quem ganha ou perde a vez é avisado. */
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
  // vários Brotos mudam juntos (rolar a página, um aviso): uma conta só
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
    /** para testes: a conta agora, sem esperar */
    recalcula,
  }
}
