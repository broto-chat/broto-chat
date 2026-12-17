import { describe, expect, test } from 'bun:test'
import type { ItemCaixa } from '@broto/tipos'
import { agrupaFalhas, ehSemConta } from './caixaAgrupa'

const falha = (chave: string, texto: string, em: number, titulo = 'Falhou'): ItemCaixa => ({
  chave,
  tipo: 'falha',
  titulo,
  texto,
  em,
  agenteId: null,
  autor: 'Ana',
  alvo: { tela: 'conversa', conversaId: chave },
  pendente: false,
})

const deConta = (
  chave: string,
  autor: string,
  em: number,
  codigo: NonNullable<ItemCaixa['erroConta']>['codigo'],
  conta = 'Claude Code',
  voltaEm?: number,
): ItemCaixa => ({
  ...falha(chave, 'Tarefa: o login venceu', em, `${autor} não conseguiu terminar`),
  autor,
  erroConta: { codigo, conta, ...(voltaEm ? { voltaEm } : {}) },
})

describe('caixa: falhas repetidas', () => {
  test('duas "Falta a chave da Anthropic" viram uma, ×2, com o texto novo', () => {
    const r = agrupaFalhas([
      falha('a', 'Falta a chave da Anthropic. Cadastre em Configurações › Provedores.', 1),
      falha('b', 'Falta a chave da OpenAI. Cadastre em Configurações › Provedores.', 5),
    ])
    expect(r).toHaveLength(1)
    expect(r[0]?.vezes).toBe(2)
    expect(r[0]?.chaves).toEqual(['a', 'b'])
    expect(r[0]?.em).toBe(5)
    expect(r[0]?.titulo).toBe('Nenhuma conta de IA conectada.')
    expect(r[0]?.conta?.acao).toBe('conectar')
    expect(r[0]?.conta?.rotulo).toBe('Conectar conta')
  })
  test('outras falhas só agrupam se forem idênticas', () => {
    const r = agrupaFalhas([falha('a', 'x', 1), falha('b', 'x', 2), falha('c', 'y', 3)])
    expect(r.map((i) => i.vezes)).toEqual([2, 1])
    expect(r[0]?.conta).toBeNull()
  })
  test('itens que não são falha passam como vieram', () => {
    const m = { ...falha('m', 'Falta a chave da Anthropic', 1), tipo: 'mencao' as const }
    expect(ehSemConta(m)).toBe(false)
    expect(agrupaFalhas([m, m])).toHaveLength(2)
  })
})

describe('caixa: erro de conta de IA, um item por código e conta', () => {
  test('login vencido de três agentes vira uma linha com os nomes e o botão certo', () => {
    const r = agrupaFalhas([
      deConta('a', 'Lia', 1, 'login_expirado'),
      deConta('b', 'Davi', 2, 'login_expirado'),
      deConta('c', 'Caio', 3, 'login_expirado'),
      deConta('d', 'Lia', 4, 'login_expirado'),
    ])
    expect(r).toHaveLength(1)
    expect(r[0]?.vezes).toBe(4)
    expect(r[0]?.titulo).toBe('O login da conta Claude Code venceu.')
    expect(r[0]?.texto).toBe('Lia, Davi e Caio pararam de responder.')
    expect(r[0]?.conta?.rotulo).toBe('Reconectar conta')
  })
  test('um agente só: "parou"', () => {
    const r = agrupaFalhas([deConta('a', 'Lia', 1, 'credito_esgotado', 'OpenAI')])
    expect(r[0]?.titulo).toBe('O crédito da conta OpenAI acabou.')
    expect(r[0]?.texto).toBe('Lia parou de responder.')
    expect(r[0]?.conta?.rotulo).toBe('Ver contas de IA')
  })
  test('códigos ou contas diferentes não se misturam', () => {
    const r = agrupaFalhas([
      deConta('a', 'Lia', 1, 'login_expirado'),
      deConta('b', 'Davi', 2, 'login_expirado', 'OpenAI'),
      deConta('c', 'Caio', 3, 'credito_esgotado'),
    ])
    expect(r).toHaveLength(3)
  })
  test('limite diz quando volta, no fuso', () => {
    const agora = Date.UTC(2026, 11, 17, 12, 0)
    const r = agrupaFalhas(
      [deConta('a', 'Lia', 1, 'limite_esgotado', 'Claude Code', Date.UTC(2026, 11, 17, 17, 30))],
      {
        agora,
        fuso: 'America/Sao_Paulo',
      },
    )
    expect(r[0]?.texto).toBe('Lia parou de responder. Volta por volta das 14:30.')
  })
  test('quem não cuida das contas: sem botão e sabe a quem pedir', () => {
    const r = agrupaFalhas([deConta('a', 'Lia', 1, 'login_expirado')], { podeContas: false })
    expect(r[0]?.conta?.acao).toBeNull()
    expect(r[0]?.texto).toBe('Lia parou de responder. Peça a quem cuida das contas de IA do time.')
  })
  test('falha do provedor não leva a Contas de IA', () => {
    const r = agrupaFalhas([deConta('a', 'Lia', 1, 'falha_do_provedor', 'Anthropic')])
    expect(r[0]?.titulo).toBe('A Anthropic não respondeu.')
    expect(r[0]?.conta?.acao).toBe('tentar_de_novo')
  })
})
