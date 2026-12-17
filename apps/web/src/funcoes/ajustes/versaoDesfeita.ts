export interface Desfeita {
  de: string
  para: string
  em: number
  avisada: boolean
}

export const deveAvisar = (d?: Desfeita | null): d is Desfeita => !!d && !d.avisada

export function relatoDaVolta(d: Desfeita, plataforma: string) {
  return {
    tipo: 'atualizacao-desfeita',
    mensagem: `versão ${d.de} desfeita, voltou para ${d.para}`,
    onde: plataforma,
  }
}
