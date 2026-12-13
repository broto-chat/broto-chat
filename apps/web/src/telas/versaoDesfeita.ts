/** A volta automática de uma versão que não abriu (#692): o que contar ao servidor e quando. */

export interface Desfeita {
  de: string
  para: string
  em: number
  avisada: boolean
}

/** Só avisa o servidor uma vez: enquanto `avisada` for falso. */
export const deveAvisar = (d?: Desfeita | null): d is Desfeita => !!d && !d.avisada

/** Texto do relatório de erros: só versões e plataforma, nada de pessoa, pasta ou endereço. */
export function relatoDaVolta(d: Desfeita, plataforma: string) {
  return {
    tipo: 'atualizacao-desfeita',
    mensagem: `versão ${d.de} desfeita, voltou para ${d.para}`,
    onde: plataforma,
  }
}
