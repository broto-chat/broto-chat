/** O que o botão faz em cada erro de conta de IA que o motor tipou. Sem código ou desconhecido: sem botão. */
export function acaoDoErro(codigo?: string): { rotulo: string } | null {
  switch (codigo) {
    case 'conta_desconectada':
    case 'login_expirado':
      return { rotulo: 'Reconectar conta' }
    case 'sem_conta':
      return { rotulo: 'Conectar contas de IA' }
    case 'credito_esgotado':
    case 'limite_esgotado':
      return { rotulo: 'Ver contas de IA' }
    default:
      return null
  }
}

/** O texto que o motor mandou já é curto e em português e diz o que houve; não repetimos o prefixo. */
export function textoDoErro(texto: string, codigo?: string): string {
  return acaoDoErro(codigo) ? texto : `Não consegui terminar: ${texto}`
}
