/**
 * O que o comportamento pergunta ao ambiente quando quem o cria não diz: no navegador, a
 * preferência por menos movimento e se a aba está à vista; fora dele (celular), nada a limitar.
 */
interface Navegador {
  matchMedia?: (q: string) => { matches: boolean }
  document?: { hidden?: boolean }
}

const nav = globalThis as Navegador

export const movimentoReduzidoPadrao = () =>
  typeof nav.matchMedia === 'function' && nav.matchMedia('(prefers-reduced-motion: reduce)').matches

export const abaVisivelPadrao = () => !nav.document?.hidden
