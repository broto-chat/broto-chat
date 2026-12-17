import { acentoDoTema } from '@broto/tokens'
import { useSincroniza } from '../ganchos/sincroniza'

/**
 * A cor do workspace como CSS (ADR 0066): troca só o acento e o texto sobre ele, nos mesmos
 * seletores dos tokens (escuro, claro e "sistema"). Sem cor, nada.
 */
export function cssDoAcento(hex: string | null | undefined): string {
  if (!hex) return ''
  const e = acentoDoTema(hex, 'escuro')
  const c = acentoDoTema(hex, 'claro')
  const vars = (t: { acento: string; sobreAcento: string }) =>
    `--acento: ${t.acento}; --sobre-acento: ${t.sobreAcento};`
  return [
    `:root, [data-tema="escuro"] { ${vars(e)} }`,
    `[data-tema="claro"] { ${vars(c)} }`,
    `@media (prefers-color-scheme: light) { :root:not([data-tema]) { ${vars(c)} } }`,
  ].join('\n')
}

/** Enquanto o workspace está aberto, a interface usa a cor dele; ao sair, volta ao azul. */
export function useAcentoDoWorkspace(hex: string | null | undefined) {
  useSincroniza(() => {
    const css = cssDoAcento(hex)
    if (!css) return
    const el = document.createElement('style')
    el.id = 'acento-workspace'
    el.textContent = css
    document.head.appendChild(el)
    return () => el.remove()
  }, [hex])
}
