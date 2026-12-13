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
      'vivo.js',
      'tokens.css',
      'broto-pet.js',
      'chapeu3d.js',
      'reacoes.js',
      'chapeus',
    ])
      expect(f).toContain(nome)
    expect(existsSync(join(pasta, 'notch-web', 'notch.html'))).toBe(true)
  } finally {
    rmSync(pasta, { recursive: true, force: true })
  }
})

test('a página do notch não abre rede nem guarda nada, e não põe texto de fora como HTML', () => {
  const web = join(raiz, 'apps', 'desktop', 'notch', 'web')
  const html = readFileSync(join(web, 'notch.html'), 'utf8')
  const js = readFileSync(join(web, 'notch.js'), 'utf8') + readFileSync(join(web, 'vivo.js'), 'utf8')
  const css = readFileSync(join(web, 'notch.css'), 'utf8')
  // a CSP começa fechada: nada de rede (só arquivo local)
  expect(html).toContain("default-src 'none'")
  expect(html).toContain("base-uri 'none'")
  expect(html).toContain("form-action 'none'")
  // o aberto mostra até 2 pedidos e 1 execução; o resto vira "+N no app" em linha própria
  expect(js).toContain('MAX_PEDIDOS = 2')
  expect(js).toContain('no app`')
  expect(js).toContain('Tudo em dia')
  expect(js).toContain('Ninguém espera você')
  // pílulas dos agentes no cartão da direita; o × e o ↗ do cabeçalho voltam ao ajudante
  expect(js).toContain('MAX_PILULAS = 6')
  expect(js).toContain("tipo: 'fechar'")
  expect(html).not.toMatch(/connect-src[^"]*https?:/)
  // o único endereço permitido é o nome do espaço SVG (um identificador, não uma conexão)
  for (const t of [html, js, css])
    expect(t.replaceAll('http://www.w3.org/2000/svg', '')).not.toMatch(/https?:\/\//)
  expect(js).not.toMatch(
    /fetch\(|XMLHttpRequest|WebSocket|localStorage|sessionStorage|innerHTML|insertAdjacentHTML|eval\(/,
  )
})
