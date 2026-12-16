import { Easing } from 'react-native-reanimated'

/**
 * O movimento do app: o que entra, sai ou responde a um toque começa rápido e assenta (saída
 * forte); o que muda de forma no lugar vai e volta suave. Tempos curtos, nada que faça esperar.
 */
export const SAIDA = Easing.bezier(0.23, 1, 0.32, 1)
export const VAI_E_VOLTA = Easing.bezier(0.77, 0, 0.175, 1)
export const TEMPO = { toque: 120, rapido: 160, entrada: 220, folha: 280 } as const
/** a mola de um toque: afunda um pouco e volta sem quicar */
export const MOLA_TOQUE = { damping: 20, stiffness: 400, mass: 0.6 } as const
