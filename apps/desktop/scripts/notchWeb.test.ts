import { expect, test } from 'bun:test'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { montaNotchWeb } from './notchWeb'

const raiz = join(import.meta.dir, '..', '..', '..')

test('a pasta do notch leva a página, os tokens e o broto-pet.js, tudo local', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'notch-web-'))
  try {
    montaNotchWeb(raiz, join(pasta, 'notch-web'))
    const f = readdirSync(join(pasta, 'notch-web'))
    for (const nome of [
      'notch.html',
      'notch.css',
      'notch.js',
      'tokens.css',
      'broto-pet.js',
      'chapeu3d.js',
      'chapeus',
    ])
      expect(f).toContain(nome)
    expect(existsSync(join(pasta, 'notch-web', 'notch.html'))).toBe(true)
    // só o mascote desenha: nada de animação ou catálogo próprios
    expect(f).not.toContain('vivo.js')
    expect(f).not.toContain('reacoes.js')
  } finally {
    rmSync(pasta, { recursive: true, force: true })
  }
})

test('a página do notch não abre rede nem guarda nada, e não põe texto de fora como HTML', () => {
  const web = join(raiz, 'apps', 'desktop', 'notch', 'web')
  const html = readFileSync(join(web, 'notch.html'), 'utf8')
  const js = readFileSync(join(web, 'notch.js'), 'utf8')
  const css = readFileSync(join(web, 'notch.css'), 'utf8')
  // a CSP começa fechada: nada de rede (só arquivo local)
  expect(html).toContain("default-src 'none'")
  expect(html).toContain("base-uri 'none'")
  expect(html).toContain("form-action 'none'")
  // só o braço direito: o pedido da vez, a pergunta respondida aqui, a conversa e o fechar
  expect(js).toContain('Tudo em dia')
  expect(js).toContain("tipo: 'responder'")
  expect(js).toContain("tipo: 'falar'")
  expect(js).toContain("tipo: 'fechar'")
  // o aviso do cofre fica sempre embaixo do campo, e texto com cara de segredo não sai
  expect(js).toContain('Segredos ficam no cofre.')
  expect(js).toContain('pareceSegredo(t)')
  expect(html).not.toMatch(/connect-src[^"]*https?:/)
  // o único endereço permitido é o nome do espaço SVG (um identificador, não uma conexão)
  for (const t of [html, js, css])
    expect(t.replaceAll('http://www.w3.org/2000/svg', '')).not.toMatch(/https?:\/\//)
  expect(js).not.toMatch(
    /fetch\(|XMLHttpRequest|WebSocket|localStorage|sessionStorage|innerHTML|insertAdjacentHTML|eval\(/,
  )
})

test('o Broto do notch só escolhe olhar e gesto do catálogo do mascote', () => {
  const js = readFileSync(join(raiz, 'apps', 'desktop', 'notch', 'web', 'notch.js'), 'utf8')
  // sem animação própria: nada de animate(), transform no Broto ou piscada nossa
  expect(js).not.toMatch(/\.animate\(|scaleY|PISCA_/)
  for (const g of ['percebe-alerta', 'orgulhoso', 'murcha', 'varre-sala', 'espera-resposta', 'bravo'])
    expect(js).toContain(`'${g}'`)
})
