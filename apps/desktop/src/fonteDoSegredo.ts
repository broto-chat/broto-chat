/**
 * De onde vem o segredo mestre do servidor local (#878). O Keychain prende o item ao
 * "requisito designado" do app. Em app ad-hoc (sem Team ID) esse requisito é o hash do binário,
 * que muda a cada rebuild: o Mac pede liberação do Chaveiro de novo e, enquanto o pedido está
 * aberto, `safeStorage` trava e o servidor não sobe. Em app ad-hoc, o segredo fica num arquivo
 * 0600 na pasta de dados (como no servidor avulso); o Keychain só é lido uma vez, para migrar.
 */
export type FonteDoSegredo =
  | 'arquivo' // já existe dados/segredo: o servidor o lê
  | 'migrar' // ad-hoc com segredo antigo no Keychain: lê uma vez e grava em arquivo
  | 'servidor' // ad-hoc sem nada antigo: o servidor cria o arquivo
  | 'keychain-ler'
  | 'keychain-novo'
  | 'indisponivel' // sem cofre do sistema: o servidor cria o arquivo

export interface EstadoDoSegredo {
  temArquivo: boolean
  temKeychain: boolean
  /** App de Mac sem Team ID. Fora do Mac, sempre falso. */
  adhoc: boolean
  cofreDisponivel: () => boolean
}

export function fonteDoSegredo(e: EstadoDoSegredo): FonteDoSegredo {
  if (e.temArquivo) return 'arquivo'
  if (e.adhoc) return e.temKeychain ? 'migrar' : 'servidor'
  if (!e.cofreDisponivel()) return 'indisponivel'
  return e.temKeychain ? 'keychain-ler' : 'keychain-novo'
}
