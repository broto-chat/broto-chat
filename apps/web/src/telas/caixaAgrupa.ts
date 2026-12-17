import {
  type ErroContaIa,
  type ItemCaixa,
  listaDeNomes,
  type TextoErroConta,
  textoErroConta,
} from '@broto/tipos'

/**
 * Um item da Caixa; quando vários iguais viram um só, `chaves` guarda todos e `vezes` quantos eram.
 * `conta` traz a frase e o botão quando o item é um erro de conta de IA.
 */
export type ItemAgrupado = ItemCaixa & { chaves: string[]; vezes: number; conta: TextoErroConta | null }

/** "Falta a chave da Anthropic/OpenAI": item antigo, de antes do código `sem_conta`. */
export const ehSemConta = (i: Pick<ItemCaixa, 'tipo' | 'texto' | 'titulo'>) =>
  i.tipo === 'falha' && /falta a chave d[ao]\s+(anthropic|openai)/i.test(`${i.titulo} ${i.texto}`)

const erroDe = (i: ItemCaixa): ErroContaIa | null =>
  i.tipo !== 'falha' ? null : (i.erroConta ?? (ehSemConta(i) ? { codigo: 'sem_conta', conta: '' } : null))

export interface OpcoesAgrupa {
  /** quem não cuida das contas de IA do time não ganha botão que leva a elas */
  podeContas?: boolean
  fuso?: string
  agora?: number
}

/**
 * Falhas repetidas viram uma linha só (×N). Erro de conta de IA agrupa por código e conta, qualquer
 * que seja o agente ou a conversa, e lista quem parou; as outras só agrupam quando o título e o
 * texto são idênticos. O item mais recente manda.
 */
export function agrupaFalhas(itens: ItemCaixa[], o: OpcoesAgrupa = {}): ItemAgrupado[] {
  const fora: ItemAgrupado[] = []
  const porGrupo = new Map<string, { g: ItemAgrupado; erro: ErroContaIa | null; nomes: string[] }>()
  for (const i of itens) {
    const base: ItemAgrupado = { ...i, chaves: [i.chave], vezes: 1, conta: null }
    if (i.tipo !== 'falha') {
      fora.push(base)
      continue
    }
    const erro = erroDe(i)
    const k = erro ? `conta\u0000${erro.codigo}\u0000${erro.conta}` : `${i.titulo}\u0000${i.texto}`
    const x = porGrupo.get(k)
    if (!x) {
      porGrupo.set(k, { g: base, erro, nomes: [i.autor] })
      fora.push(base)
      continue
    }
    x.g.chaves.push(i.chave)
    x.g.vezes += 1
    x.nomes.push(i.autor)
    if (i.em > x.g.em) {
      Object.assign(x.g, { em: i.em, alvo: i.alvo, agenteId: i.agenteId, autor: i.autor, detalhe: i.detalhe })
      if (erro) x.erro = erro
    }
  }
  for (const { g, erro, nomes } of porGrupo.values()) {
    if (!erro) continue
    const t = textoErroConta(erro, o)
    const quem = [...new Set(nomes)]
    const pararam = `${listaDeNomes(quem)} ${quem.length > 1 ? 'pararam' : 'parou'} de responder.`
    const apoio = erro.codigo === 'limite_esgotado' || t.acao === null ? ` ${t.apoio}` : ''
    Object.assign(g, {
      titulo: t.titulo,
      texto: erro.codigo === 'sem_conta' ? t.apoio : `${pararam}${apoio}`,
      conta: t,
    })
  }
  return fora
}
