import { Platform } from 'react-native'

/**
 * O ritmo da tela no celular: conteúdo a 16 das bordas, os espaços da escala do broto, o alvo de um
 * dedo do sistema (44 no iPhone, 48 no Android) e as medidas das linhas de lista, como as listas do
 * próprio sistema.
 */
export const LADO = 16
export const ESPACO = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const
const android = Platform.OS === 'android'
export const TOQUE = android ? 48 : 44
/** linha de lista agrupada (Ajustes, perfil): 52 no iPhone, 56 no Android */
export const LINHA_AGRUPADA = android ? 56 : 52
/** linha de conversa: rosto de 40 numa linha de 72, texto e divisória a partir de 68 */
export const AVATAR_LISTA = 40
export const LINHA_LISTA = 72
export const INICIO_DIVISORIA = LADO + AVATAR_LISTA + ESPACO.m
/** canto das listas agrupadas e dos cartões */
export const CANTO = 16
