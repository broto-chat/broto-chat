import type { Execucao } from '@broto/tipos'

/** Quantos trabalhos o Início mostra antes do "mais": o que pede você tem que caber na tela. */
export const AGORA_A_VISTA = 3

/**
 * O que o Início mostra de "trabalhando agora": quem está rodando primeiro (o mais antigo antes),
 * a fila depois. Com o time inteiro trabalhando eram 20 linhas em cima do que espera a pessoa.
 */
export function agoraAVista(ativas: Execucao[], tudo: boolean, max = AGORA_A_VISTA) {
  const ordem = [...ativas].sort(
    (a, b) => Number(a.estado === 'na_fila') - Number(b.estado === 'na_fila') || a.criadoEm - b.criadoEm,
  )
  const lista = tudo ? ordem : ordem.slice(0, max)
  return {
    lista,
    escondidas: ordem.length - lista.length,
    naFila: ordem.filter((e) => e.estado === 'na_fila').length,
  }
}
