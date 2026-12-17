import { expect, test } from 'bun:test'
import { buscaAjustes, INDICE_DE_AJUSTES } from './indiceDeAjustes'

const tudo = () => true

test('acha pelo título ou por outras palavras, sem acento e em qualquer ordem', () => {
  expect(buscaAjustes('fuso', tudo).map((a) => a.caminho)).toEqual(['geral'])
  expect(buscaAjustes('2FA', tudo).map((a) => a.titulo)).toEqual(['Verificação em duas etapas'])
  expect(buscaAjustes('orcamento', tudo).map((a) => a.titulo)).toEqual(['Teto do mês'])
  expect(buscaAjustes('mes teto', tudo).map((a) => a.titulo)).toEqual(['Teto do mês'])
  expect(buscaAjustes('   ', tudo)).toEqual([])
})

test('o que bate no título vem antes do que bate só nas outras palavras', () => {
  const r = buscaAjustes('backup', tudo).map((a) => a.titulo)
  expect(r[0]).toBe('Baixar o backup')
  expect(r).toContain('Cópia do servidor')
})

test('só as seções que a pessoa pode abrir', () => {
  expect(buscaAjustes('auditoria', (s) => s !== 'auditoria')).toEqual([])
  expect(buscaAjustes('teto', (s) => s !== 'ia/uso')).toEqual([])
})

test('todo ajuste aponta para uma seção que existe', () => {
  const secoes = new Set([
    'conta',
    'notificacoes',
    'claude',
    'inicio',
    'geral',
    'agentes',
    'autonomia',
    'ia',
    'ia/voz',
    'ia/uso',
    'apps',
    'apps/loja',
    'apps/acesso',
    'apps/github',
    'maquinas',
    'cofre',
    'time',
    'pessoas',
    'cargos',
    'sso',
    'historico',
    'auditoria',
    'workspace',
    'servidor',
    'computador',
    'onde',
  ])
  for (const a of INDICE_DE_AJUSTES) expect(secoes.has(a.caminho)).toBe(true)
})
