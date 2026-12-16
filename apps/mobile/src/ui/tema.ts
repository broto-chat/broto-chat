import { claro, escuro, raios } from '@broto/tokens'
import { useColorScheme } from 'react-native'

export type Cores = { [K in keyof typeof escuro]: string }

export function useCores(): Cores {
  return useColorScheme() === 'light' ? claro : escuro
}

const px = (v: string) => Number.parseInt(v, 10)
export const raio = {
  chip: px(raios.chip),
  controle: px(raios.controle),
  cartao: px(raios.cartao),
  painel: px(raios.painel),
  pilula: 999,
}

/**
 * Lista agrupada como a do sistema: a página um tom fora (cinza no claro, quase preto no escuro)
 * e os cartões por cima (brancos no claro).
 */
export function useAgrupado() {
  const claroAgora = useColorScheme() === 'light'
  const c = claroAgora ? claro : escuro
  return { pagina: c.moldura, cartao: claroAgora ? c.fundo : c.superficie }
}
