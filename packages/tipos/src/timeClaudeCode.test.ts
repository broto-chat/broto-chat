import { describe, expect, test } from 'bun:test'
import { lePacote } from './time'
import { caminhoDoClaudeCode, frontmatter, nomeDoAgente, pacoteDoClaudeCode } from './timeClaudeCode'

const revisor = `---
name: code-reviewer
description: Revisa o diff antes do PR
tools: Read, Grep, Bash
model: opus
---

Você revisa o diff com olhar adversarial.`

describe('time do Claude Code', () => {
  test('lê só o que é do Claude Code', () => {
    expect(caminhoDoClaudeCode('.claude/agents/revisor.md')).toBe(true)
    expect(caminhoDoClaudeCode('app/.claude/skills/deploy/SKILL.md')).toBe(true)
    expect(caminhoDoClaudeCode('.claude/commands/git/commit.md')).toBe(true)
    expect(caminhoDoClaudeCode('CLAUDE.md')).toBe(true)
    expect(caminhoDoClaudeCode('docs/CLAUDE.md')).toBe(false)
    expect(caminhoDoClaudeCode('src/index.ts')).toBe(false)
    expect(caminhoDoClaudeCode('.env')).toBe(false)
  })

  test('subagente vira agente, skill e comando viram habilidade, CLAUDE.md vira cérebro', () => {
    const p = pacoteDoClaudeCode(
      [
        { caminho: '.claude/agents/code-reviewer.md', conteudo: revisor },
        { caminho: '.claude/agents/vazio.md', conteudo: '---\nname: x\n---\n' },
        {
          caminho: '.claude/skills/deploy/SKILL.md',
          conteudo: '---\nname: deploy\ndescription: Publica\n---\n\n1. Rode os testes.',
        },
        {
          caminho: '.claude/commands/git/commit.md',
          conteudo: '---\ndescription: Faz o commit\n---\nEscreva a mensagem para $ARGUMENTS.',
        },
        { caminho: 'CLAUDE.md', conteudo: '# Regras\nUse bun.' },
        { caminho: '.mcp.json', conteudo: '{"mcpServers":{"linear":{},"sentry":{}}}' },
        { caminho: 'src/segredo.ts', conteudo: 'nunca lido' },
      ],
      { ref: 'github.com/time/app', nome: 'time/app' },
    )
    expect(p.agentes).toEqual([
      {
        chave: '.claude/agents/code-reviewer.md',
        nome: 'Code reviewer',
        funcao: 'Revisa o diff antes do PR',
        instrucoes: 'Você revisa o diff com olhar adversarial.',
        habilidades: [],
      },
    ])
    expect(p.habilidades.map((h) => h.chave)).toEqual([
      '.claude/commands/git/commit.md',
      '.claude/skills/deploy/SKILL.md',
    ])
    expect(p.habilidades[0]?.markdown).toContain('name: git-commit')
    expect(p.habilidades[0]?.markdown).toContain('(o que a pessoa pediu)')
    expect(p.memorias[0]?.texto).toContain('Use bun.')
    expect(p.deFora.map((d) => d.tipo).sort()).toEqual(['app', 'ferramentas', 'modelo'])
    // o pacote passa pela leitura de qualquer time
    const lido = lePacote(JSON.parse(JSON.stringify(p)))
    expect(lido.ok && lido.pacote.agentes.length).toBe(1)
  })

  test('frontmatter e nomes', () => {
    expect(frontmatter('sem cabeçalho').corpo).toBe('sem cabeçalho')
    expect(frontmatter('---\nname: "a b"\n---\ncorpo').campos.name).toBe('a b')
    expect(nomeDoAgente('qa_tester')).toBe('Qa tester')
  })
})
