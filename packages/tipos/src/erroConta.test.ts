import { describe, expect, test } from 'bun:test'
import { erroAntigoLegivel } from './caixa'
import { ehCodigoErroConta, listaDeNomes, textoErroConta } from './erroConta'

describe('textoErroConta: frase curta e o botão certo por código', () => {
  test('sem conta: conectar', () => {
    const t = textoErroConta({ codigo: 'sem_conta', conta: 'Anthropic' })
    expect(t.titulo).toBe('Nenhuma conta de IA conectada.')
    expect(t.apoio).toBe('Conecte uma para os agentes responderem.')
    expect(t.acao).toBe('conectar')
    expect(t.rotulo).toBe('Conectar conta')
  })
  test('conta desconectada: reconectar, com o nome do agente', () => {
    const t = textoErroConta({ codigo: 'conta_desconectada', conta: 'Claude Code' }, { agente: 'Lia' })
    expect(t.titulo).toBe('A conta Claude Code saiu.')
    expect(t.apoio).toBe('Reconecte para Lia voltar a responder.')
    expect(t.rotulo).toBe('Reconectar conta')
  })
  test('login vencido: reconectar; sem agente, fala dos agentes', () => {
    const t = textoErroConta({ codigo: 'login_expirado', conta: 'Claude Code' })
    expect(t.titulo).toBe('O login da conta Claude Code venceu.')
    expect(t.apoio).toBe('Entre de novo para os agentes voltarem a responder.')
    expect(t.acao).toBe('reconectar')
  })
  test('crédito: ver contas', () => {
    const t = textoErroConta({ codigo: 'credito_esgotado', conta: 'OpenAI' })
    expect(t.titulo).toBe('O crédito da conta OpenAI acabou.')
    expect(t.apoio).toBe('Ponha crédito no provedor ou troque de conta.')
    expect(t.rotulo).toBe('Ver contas de IA')
  })
  test('limite com hora de volta, no fuso', () => {
    const agora = Date.UTC(2026, 11, 17, 12, 0)
    const t = textoErroConta(
      { codigo: 'limite_esgotado', conta: 'Claude Code', voltaEm: Date.UTC(2026, 11, 17, 17, 30) },
      { fuso: 'America/Sao_Paulo', agora },
    )
    expect(t.titulo).toBe('A conta Claude Code chegou ao limite.')
    expect(t.apoio).toBe('Volta por volta das 14:30.')
    expect(t.rotulo).toBe('Ver contas de IA')
  })
  test('limite que volta amanhã diz o dia', () => {
    const agora = Date.UTC(2026, 11, 17, 12, 0)
    const t = textoErroConta(
      { codigo: 'limite_esgotado', conta: 'Claude Code', voltaEm: Date.UTC(2026, 11, 18, 12, 0) },
      { fuso: 'America/Sao_Paulo', agora },
    )
    expect(t.apoio).toBe('Volta amanhã por volta das 09:00.')
  })
  test('limite sem hora conhecida, ou já passada', () => {
    expect(textoErroConta({ codigo: 'limite_esgotado', conta: 'X' }).apoio).toBe('Volta sozinha mais tarde.')
    expect(textoErroConta({ codigo: 'limite_esgotado', conta: 'X', voltaEm: 1 }, { agora: 1000 }).apoio).toBe(
      'Volta sozinha mais tarde.',
    )
  })
  test('falha do provedor: tentar de novo', () => {
    const t = textoErroConta({ codigo: 'falha_do_provedor', conta: 'Anthropic' })
    expect(t.titulo).toBe('A Anthropic não respondeu.')
    expect(t.apoio).toBe('Costuma voltar em poucos minutos.')
    expect(t.acao).toBe('tentar_de_novo')
    expect(t.rotulo).toBe('Tentar de novo')
  })
  test('quem não cuida das contas não ganha botão de conta e sabe a quem pedir', () => {
    for (const codigo of ['sem_conta', 'login_expirado', 'credito_esgotado', 'limite_esgotado'] as const) {
      const t = textoErroConta({ codigo, conta: 'X' }, { podeContas: false })
      expect(t.acao).toBeNull()
      expect(t.rotulo).toBeNull()
      expect(t.apoio).toBe('Peça a quem cuida das contas de IA do time.')
    }
    expect(textoErroConta({ codigo: 'falha_do_provedor', conta: 'X' }, { podeContas: false }).acao).toBe(
      'tentar_de_novo',
    )
  })
  test('nenhum texto tem travessão', () => {
    for (const codigo of [
      'sem_conta',
      'conta_desconectada',
      'login_expirado',
      'credito_esgotado',
      'limite_esgotado',
      'falha_do_provedor',
    ] as const) {
      const t = textoErroConta({ codigo, conta: 'X' }, { agente: 'Lia' })
      expect(`${t.titulo}${t.apoio}`).not.toContain('—')
    }
  })
})

describe('ehCodigoErroConta', () => {
  test('só os códigos do motor', () => {
    expect(ehCodigoErroConta('login_expirado')).toBe(true)
    expect(ehCodigoErroConta('outro')).toBe(false)
    expect(ehCodigoErroConta(undefined)).toBe(false)
  })
})

describe('listaDeNomes', () => {
  test('até três nomes, depois "e mais N"', () => {
    expect(listaDeNomes(['Lia'])).toBe('Lia')
    expect(listaDeNomes(['Lia', 'Davi'])).toBe('Lia e Davi')
    expect(listaDeNomes(['Lia', 'Davi', 'Caio'])).toBe('Lia, Davi e Caio')
    expect(listaDeNomes(['Lia', 'Davi', 'Caio', 'Téo', 'Dani'])).toBe('Lia, Davi, Caio e mais 2')
  })
})

describe('erroAntigoLegivel: item antigo sem código', () => {
  test('tira o JSON e fica com a primeira linha legível', () => {
    expect(erroAntigoLegivel('Deu ruim no passo 3\n{"session_id":"abc"}')).toBe('Deu ruim no passo 3')
  })
  test('saída crua de CLI vira a frase curta', () => {
    const t = erroAntigoLegivel(
      'Claude Code saiu com 1: {"is_error":true,"result":"Credit balance is too low"}',
    )
    expect(t).toContain('crédito')
    expect(t).not.toMatch(/[{}]|is_error/)
  })
  test('corta em 120 caracteres', () => {
    const t = erroAntigoLegivel('a'.repeat(300))
    expect(t.length).toBeLessThanOrEqual(120)
    expect(t.endsWith('…')).toBe(true)
  })
  test('só JSON e linhas vazias: frase genérica', () => {
    expect(erroAntigoLegivel('\n  {"x":1}\n[1,2]')).toBe('O motivo ficou no relatório de erros.')
  })
})
