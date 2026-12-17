import type { Funcao, Parametros, RotaDaFuncao } from '../funcoes/funcao'

export type Casa = (padrao: string, caminho: string) => Record<string, string> | null

const parametros = (padrao: string) => padrao.split('/').filter((s) => s.startsWith(':')).length

export function rotasEmOrdem(funcoes: Funcao[]): RotaDaFuncao[] {
  return funcoes
    .flatMap((f) => f.rotas)
    .map((r, i) => ({ r, i }))
    .sort((a, b) => parametros(a.r.padrao) - parametros(b.r.padrao) || a.i - b.i)
    .map(({ r }) => r)
}

export function achaRota(
  rotas: RotaDaFuncao[],
  rota: string,
  casa: Casa,
): { rota: RotaDaFuncao; p: Parametros } | undefined {
  for (const r of rotas) {
    const p = casa(r.padrao, rota)
    if (p) return { rota: r, p }
  }
  const inicio = rotas.find((r) => r.padrao === '/')
  return inicio ? { rota: inicio, p: {} } : undefined
}

export function paginaDe(funcoes: Funcao[], rota: string): string {
  const paginas = funcoes.flatMap((f) => f.paginas)
  const exata = paginas.find((p) => p.exatas?.includes(rota))
  if (exata) return exata.nome
  let melhor: { nome: string; tamanho: number } | undefined
  for (const p of paginas)
    for (const prefixo of p.prefixos ?? [])
      if (rota.startsWith(prefixo) && prefixo.length > (melhor?.tamanho ?? -1))
        melhor = { nome: p.nome, tamanho: prefixo.length }
  return melhor?.nome ?? 'inicio'
}
