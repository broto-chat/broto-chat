import { describe, expect, test } from 'bun:test'
import { acessosDoPapel, programaOuTesta } from './papeis'

describe('acessos pelo papel', () => {
  test('dev e QA programam ou testam; PM e braço direito não', () => {
    expect(programaOuTesta('Dev full stack: implementa as tarefas numa branch própria')).toBe(true)
    expect(programaOuTesta('QA: testa, aprova ou reprova')).toBe(true)
    expect(programaOuTesta('Desenvolvedora back-end')).toBe(true)
    expect(programaOuTesta('Engenheiro de testes')).toBe(true)
    expect(programaOuTesta('PM: refina as tarefas, distribui entre os devs e acompanha')).toBe(false)
    expect(programaOuTesta('Braço direito')).toBe(false)
    expect(programaOuTesta('Gerente de produto')).toBe(false)
    expect(programaOuTesta('')).toBe(false)
  })

  test('quem programa ganha comandos e arquivos, e o que veio escrito vence', () => {
    expect(acessosDoPapel('Dev')).toEqual({ comandos: 'escrever', arquivos: 'escrever' })
    expect(acessosDoPapel('QA', { comandos: 'ler' })).toEqual({ comandos: 'ler', arquivos: 'escrever' })
    expect(acessosDoPapel('Atendimento', { web: 'ler' })).toEqual({ web: 'ler' })
  })
})
