import type { ItemCaixa } from '@broto/tipos'

/** Um item da Caixa; quando vários iguais viram um só, `chaves` guarda todos e `vezes` quantos eram. */
export type ItemAgrupado = ItemCaixa & { chaves: string[]; vezes: number; semConta: boolean }

/** "Falta a chave da Anthropic/OpenAI": a conta de IA nunca foi conectada (enquanto o motor não manda o código `sem_conta`). */
export const ehSemConta = (i: Pick<ItemCaixa, 'tipo' | 'texto' | 'titulo'>) =>
  i.tipo === 'falha' && /falta a chave d[ao]\s+(anthropic|openai)/i.test(`${i.titulo} ${i.texto}`)

/**
 * Falhas repetidas viram uma linha só (×N). "Sem conta" agrupa por si, qualquer que seja o agente ou
 * a conversa; as outras só agrupam quando o título e o texto são idênticos. O item mais recente manda.
 */
export function agrupaFalhas(itens: ItemCaixa[]): ItemAgrupado[] {
  const fora: ItemAgrupado[] = []
  const porGrupo = new Map<string, ItemAgrupado>()
  for (const i of itens) {
    const semConta = ehSemConta(i)
    const base: ItemAgrupado = { ...i, chaves: [i.chave], vezes: 1, semConta }
    if (i.tipo !== 'falha') {
      fora.push(base)
      continue
    }
    const k = semConta ? 'sem-conta' : `${i.titulo}\u0000${i.texto}`
    const g = porGrupo.get(k)
    if (!g) {
      porGrupo.set(k, base)
      fora.push(base)
    } else {
      g.chaves.push(i.chave)
      g.vezes += 1
      if (i.em > g.em) Object.assign(g, { em: i.em, alvo: i.alvo, agenteId: i.agenteId, autor: i.autor })
    }
  }
  return fora.map((g) =>
    g.semConta
      ? { ...g, titulo: 'Nenhuma conta de IA conectada.', texto: 'Conecte uma para os agentes responderem.' }
      : g,
  )
}
