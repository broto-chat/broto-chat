/**
 * A pasta `notch-web` do ajudante do notch (ADR 0039, passo 3): a página do notch, os tokens e o
 * broto-pet.js (com o chapéu 3D) e o reacoes.js (catálogo único, o mesmo do app), tudo local, para o
 * WKWebView abrir sem rede. O empacotador a põe em Contents/Resources, ao lado do binário. Para testar à mão:
 * `bun apps/desktop/scripts/notchWeb.ts <pasta>` e `broto-notch --web <pasta>`.
 */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const PASTA_NOTCH_WEB = 'notch-web'

/**
 * O reacoes.js é ESM (o app o importa); o WKWebView abre a página por arquivo e não carrega módulo
 * por `file://`. Então o notch recebe o MESMO arquivo como script comum: sem `export`, e os nomes
 * ficam em `window.brotoReacoes`. Nada é copiado à mão.
 */
export function reacoesComoScript(fonte: string): string {
  const nomes = [...fonte.matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1])
  const corpo = fonte.replace(/^export (const|function) /gm, '$1 ')
  return `;((raiz) => {\n${corpo}\nraiz.brotoReacoes = { ${nomes.join(', ')} }\n})(window)\n`
}

export function montaNotchWeb(raiz: string, destino: string): string {
  rmSync(destino, { recursive: true, force: true })
  mkdirSync(destino, { recursive: true })
  const web = join(raiz, 'apps', 'desktop', 'notch', 'web')
  for (const f of ['notch.html', 'notch.css', 'vivo.js', 'notch.js']) cpSync(join(web, f), join(destino, f))
  // as cores vêm de packages/tokens, não de uma cópia nossa
  cpSync(join(raiz, 'packages', 'tokens', 'src', 'tokens.css'), join(destino, 'tokens.css'))
  const publico = join(raiz, 'apps', 'web', 'public')
  for (const f of ['broto-pet.js', 'chapeu3d.js', 'reacoes.js', 'chapeus'])
    cpSync(join(publico, f), join(destino, f), { recursive: true })
  writeFileSync(
    join(destino, 'reacoes.js'),
    reacoesComoScript(readFileSync(join(publico, 'reacoes.js'), 'utf8')),
  )
  return destino
}

if (import.meta.main) {
  const destino = process.argv[2]
  if (!destino) throw new Error('uso: bun apps/desktop/scripts/notchWeb.ts <pasta>')
  console.log(montaNotchWeb(join(import.meta.dir, '..', '..', '..'), destino))
}
