import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// O som do sistema das reuniões vem pelo getDisplayMedia, que o Chromium pede como
// "display-capture". Negado aqui, a reunião só ouve o microfone e o macOS nem chega a perguntar.
test('a página do broto pode pedir o som do sistema (display-capture)', () => {
  const main = readFileSync(join(import.meta.dir, 'main.ts'), 'utf8')
  const lista = main.match(/const PERMISSOES_DA_PAGINA: string\[\] = \[([^\]]*)\]/)?.[1] ?? ''
  expect(lista).toContain("'display-capture'")
  expect(lista).toContain("'media'")
  expect(main).toContain('PERMISSOES_DA_PAGINA.includes(permissao)')
})
