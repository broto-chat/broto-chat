/**
 * O Broto fora do navegador: o motor do mascote (copiado sem mudança de enrick-dev/broto-chat-mascot
 * por `scripts/traz-mascote.ts`) e o controle do Broto vivo.
 */

export { TETO_CHAPEU } from './motor/acessorios'
export { STATE_BY_ID, type StateId } from './motor/acoes'
export { R, VB } from './motor/base'
export { CAIXA_CHAPEU, MEDIDAS_CHAPEU } from './motor/chapeus3d'
export { ALERTA, AVISO, COLOR_BY_ID, DEFAULT_COLOR, LILAS, type Tons, tons } from './motor/cores'
export { EXPRESSION_BY_ID } from './motor/expressoes'
export type { Cor, Marca } from './motor/marcas'
export { Motor, type Olhar, type Quadro } from './motor/motor'
export { REACAO_BY_ID, REACOES } from './motor/reacoes'
export { alvoDoPonteiro, olharParado } from './olhar'
export { Pet, reacaoDoToque, sementeDe } from './pet'
