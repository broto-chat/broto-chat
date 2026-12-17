import type { ItemCaixa } from '@broto/tipos'

export const DA_CAIXA = (i: ItemCaixa) => i.tipo !== 'entrega' && i.tipo !== 'wiki'

export const pedeVoce = (c: { itens: ItemCaixa[] } | null, aprovacoes: number) =>
  c ? c.itens.filter((i) => i.pendente).length : aprovacoes

export const naoVistos = (c: { itens: ItemCaixa[]; vistaEm: number } | null) =>
  c ? c.itens.filter((i) => i.pendente || (i.em > c.vistaEm && DA_CAIXA(i))).length : 0

export const entregasNovas = (c: { itens: ItemCaixa[]; vistaEm: number } | null) =>
  c ? c.itens.some((i) => i.tipo === 'entrega' && i.em > c.vistaEm) : false
