import { useDicasDaPagina } from '../ganchos/dicas'

/**
 * Tira do navegador o que ele desenha sozinho e desenha do nosso jeito, para o app inteiro:
 * - dicas: todo elemento com title vira uma dica própria (o title sai para não aparecer a nativa);
 * - validação: o balão nativo de "preencha este campo" vira uma mensagem nossa, em português,
 *   embaixo do campo, que some quando a pessoa corrige.
 */
export function Dicas() {
  useDicasDaPagina()
  return null
}
