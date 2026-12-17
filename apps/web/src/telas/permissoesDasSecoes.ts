import type { Permissao } from '@broto/tipos'

/**
 * Seções que pedem uma permissão para abrir: o menu, o endereço e a busca leem daqui. As chaves
 * são o caminho depois de /ajustes (com a aba, quando é só ela que pede).
 */
export const PERMISSAO_DA_SECAO: Record<string, Permissao> = {
  uso: 'custos.ver',
  'ia/uso': 'custos.ver',
  auditoria: 'auditoria.ver',
  contas: 'chaves.ia',
  time: 'agentes.criar',
}
