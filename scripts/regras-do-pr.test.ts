import { describe, expect, test } from 'bun:test'
import { type CommitDoPr, coautores, confere, confereCommit, noFormato } from './regras-do-pr'

const CLAUDE = 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
const commit = (mensagem: string, extra: Partial<CommitDoPr> = {}): CommitDoPr => ({
  sha: 'abcdef1234',
  autor: 'enrick-dev',
  pais: 1,
  mensagem,
  ...extra,
})
const pr = (o: { titulo?: string; corpo?: string; autor?: string; commits?: CommitDoPr[] } = {}) =>
  confere({
    titulo: o.titulo ?? 'fix(motor): time sem atrito',
    corpo: o.corpo ?? 'Fecha #12',
    autor: o.autor ?? 'enrick-dev',
    commits: o.commits ?? [commit(`fix(motor): time sem atrito\n\n${CLAUDE}`)],
  })

describe('regras do PR', () => {
  test('formato tipo(escopo): o que mudou', () => {
    for (const t of ['fix(motor): algo', 'feat: algo', 'chore(deps)!: algo', 'ci(seguranca): x'])
      expect(noFormato(t)).toBe(true)
    for (const t of [
      'Tarefa espera o próprio trabalho (#655)',
      'fix:algo',
      'feature(x): y',
      'fix(): y',
      'fix(a b): y',
    ])
      expect(noFormato(t)).toBe(false)
  })

  test('PR em dia passa sem erro nem aviso', () => {
    expect(pr()).toEqual({ erros: [], avisos: [] })
  })

  test('commit sem o Claude de coautor, ou com um agente de coautor, quebra', () => {
    expect(confereCommit(commit('fix(x): y'))[0]).toContain('falta Co-Authored-By: Claude')
    const comAgente = confereCommit(commit(`fix(x): y\n\n${CLAUDE}\nCo-Authored-By: Lodi <lodi@broto.chat>`))
    expect(comAgente).toHaveLength(1)
    expect(comAgente[0]).toContain('coautor "Lodi" não vale')
    expect(coautores(`a\n\nco-authored-by: Claude <x>\nCo-Authored-By: Dani <d>`)).toEqual([
      'Claude <x>',
      'Dani <d>',
    ])
  })

  test('título fora do formato, no PR ou no commit, quebra; travessão no título também', () => {
    expect(pr({ titulo: 'Ícone dos apps com o Broto espiando' }).erros[0]).toContain('título do PR')
    expect(pr({ titulo: 'feat(apps): conectores robustos — outra conta' }).erros[0]).toContain('travessão')
    const r = pr({ commits: [commit(`arruma umas coisas\n\n${CLAUDE}`)] })
    expect(r.erros).toHaveLength(1)
    expect(r.erros[0]).toContain('abcdef1 "arruma umas coisas"')
  })

  test('merge e robô ficam de fora', () => {
    expect(confereCommit(commit("Merge branch 'main' into x", { pais: 2 }))).toEqual([])
    expect(confereCommit(commit('chore(deps): Bump zod', { autor: 'dependabot[bot]' }))).toEqual([])
    expect(pr({ autor: 'app/dependabot', titulo: 'Bump zod', corpo: '', commits: [] })).toEqual({
      erros: [],
      avisos: [],
    })
  })

  test('PR sem issue citada só avisa', () => {
    const r = pr({ corpo: 'Sem issue.' })
    expect(r.erros).toEqual([])
    expect(r.avisos[0]).toContain('não cita nenhuma issue')
  })
})
