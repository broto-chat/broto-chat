import type { Mensagem } from '@broto/tipos'

export const minha = (m: Mensagem, eu: string) => m.autorTipo === 'pessoa' && m.autorId === eu

export function primeiraNova(mensagens: Mensagem[], naoLidas: number, eu: string): string | null {
  if (naoLidas <= 0) return null
  let falta = naoLidas
  for (let i = mensagens.length - 1; i >= 0; i--) {
    const m = mensagens[i] as Mensagem
    if (minha(m, eu)) continue
    falta--
    if (falta === 0) return i === 0 ? null : m.id
  }
  return null
}

/** Depois de reler a conversa inteira: o que não estava na tela e não é da pessoa conta como novo. */
export function chegadasNaRecarga(antes: Mensagem[], depois: Mensagem[], eu: string): Mensagem[] {
  const vistas = new Set(antes.map((m) => m.id))
  return depois.filter((m) => !vistas.has(m.id) && !minha(m, eu))
}

export function quemFalou(nomes: string[]): string {
  const unicos = [...new Set(nomes.filter(Boolean))]
  if (unicos.length <= 2) return unicos.join(' e ')
  return `${unicos[0]} e mais ${unicos.length - 1}`
}

export function marcou(m: Mensagem, nomePessoa: string): boolean {
  const nomes = [nomePessoa, nomePessoa.split(' ')[0] ?? '']
    .filter(Boolean)
    .map((n) => n.toLowerCase().replace(/\s+/g, ''))
  if (!nomes.length) return false
  return [...m.texto.matchAll(/@([\p{L}\d_-]+)/gu)].some((x) => nomes.includes((x[1] ?? '').toLowerCase()))
}

export interface Chegadas {
  n: number
  quem: string
  marcaram: boolean
}

export function resumoChegadas(
  novas: Mensagem[],
  nomeDe: (m: Mensagem) => string,
  nomePessoa: string,
): Chegadas {
  return {
    n: novas.length,
    quem: quemFalou(novas.map(nomeDe)),
    marcaram: novas.some((m) => marcou(m, nomePessoa)),
  }
}

export function rotuloBotao(c: Chegadas, fimDaResposta: boolean): { texto: string; aria: string } {
  if (fimDaResposta) return { texto: 'Fim da resposta', aria: 'Ir para o fim da resposta' }
  if (!c.n) return { texto: '', aria: 'Ir para as mensagens mais recentes' }
  const conta = `${c.n} ${c.n === 1 ? 'nova' : 'novas'}`
  const detalhe = c.marcaram ? 'marcaram você' : c.quem
  return {
    texto: conta,
    aria: `Ir para as mensagens mais recentes: ${conta}${detalhe ? `, ${detalhe}` : ''}`,
  }
}

export function anuncio(n: number, quemMarcou: string | null): string {
  if (quemMarcou) return `${quemMarcou} marcou você`
  if (!n) return ''
  return n === 1 ? '1 mensagem nova' : `${n} mensagens novas`
}

export function decideRolagem(p: {
  noFim: boolean
  lendoResposta: boolean
  minha: boolean
  deAgente: boolean
  alturaUltima: number
  visivel: number
  jaAbriu?: boolean
}): 'fim' | 'inicio' | 'fica' {
  if (p.minha) return 'fim'
  if (!p.noFim || p.lendoResposta) return 'fica'
  if (p.deAgente && !p.jaAbriu && p.alturaUltima > p.visivel - 24) return 'inicio'
  return 'fim'
}
