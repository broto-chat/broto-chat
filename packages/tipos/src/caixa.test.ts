/** ADR 0086: a caixa traz o que espera a pessoa (perguntas, enquetes) e as conversas que importam. */
import { describe, expect, test } from 'bun:test'
import type { Agente } from './agente'
import { type DadosCaixa, montaCaixa } from './caixa'
import type { Conversa, Mensagem } from './conversa'

const agora = Date.now()
const sol = { id: 'a1', nome: 'Sol' } as Agente
const canal = { id: 'c1', tipo: 'canal', nome: 'tarefas', agenteId: null } as unknown as Conversa
const direta = {
  id: 'c2',
  tipo: 'direta',
  nome: '',
  agenteId: 'a1',
  naoLidas: 2,
  ultimaEm: agora - 1000,
  previa: { texto: 'Status das tarefas', autorTipo: 'agente', autorId: 'a1' },
} as unknown as Conversa

const msg = (m: Partial<Mensagem>): Mensagem =>
  ({
    id: 'm',
    conversaId: 'c1',
    threadId: null,
    autorTipo: 'agente',
    autorId: 'a1',
    texto: '',
    partes: [],
    criadoEm: agora - 5000,
    ...m,
  }) as Mensagem

const base = (extra: Partial<DadosCaixa>): DadosCaixa => ({
  pessoa: { id: 'p1', nome: 'Enrick Santos' },
  agentes: [sol],
  conversas: [canal, direta],
  pessoas: [{ id: 'p1', nome: 'Enrick Santos' }],
  aprovacoes: [],
  mensagens: [],
  execucoes: [],
  entregas: [],
  tarefas: [],
  paginas: [],
  desde: agora - 14 * 86_400_000,
  ...extra,
})

describe('montaCaixa: o que espera você', () => {
  test('pergunta com opções sem resposta espera, com a ação e o lugar', () => {
    const itens = montaCaixa(
      base({
        perguntas: [
          msg({
            id: 'q1',
            texto: 'Posso seguir?',
            partes: [{ tipo: 'escolhas', pergunta: 'Qual caminho?', opcoes: ['A', 'B'] }],
          }),
          msg({
            id: 'q2',
            partes: [
              {
                tipo: 'escolhas',
                pergunta: 'Já respondida',
                opcoes: ['A'],
                resposta: { pessoaId: 'p1', opcao: 0, em: agora },
              },
            ],
          }),
        ],
      }),
    )
    const q = itens.find((i) => i.tipo === 'pergunta')
    expect(itens.filter((i) => i.tipo === 'pergunta')).toHaveLength(1)
    expect(q?.pendente).toBe(true)
    expect(q?.titulo).toBe('Qual caminho?')
    expect(q?.onde).toBe('#tarefas')
    expect(q?.acao).toEqual({ tipo: 'escolhas', mensagemId: 'q1', opcoes: ['A', 'B'] })
  })

  test('o agente perguntou de novo na mesma conversa: só a pergunta mais nova espera', () => {
    const pergunta = (id: string, em: number, conversaId = 'c1') =>
      msg({ id, conversaId, criadoEm: em, partes: [{ tipo: 'escolhas', pergunta: id, opcoes: ['A'] }] })
    const itens = montaCaixa(
      base({
        perguntas: [
          pergunta('velha', agora - 9000),
          pergunta('nova', agora - 1000),
          pergunta('outra', agora - 9000, 'c2'),
        ],
      }),
    )
    expect(
      itens
        .filter((i) => i.tipo === 'pergunta')
        .map((i) => i.titulo)
        .sort(),
    ).toEqual(['nova', 'outra'])
  })

  test('enquete aberta espera só quem não votou', () => {
    const enquete = (votos: Record<string, number[]>) =>
      msg({
        id: 'e1',
        partes: [
          {
            tipo: 'enquete',
            pergunta: 'Qual nome?',
            opcoes: ['X', 'Y'],
            multipla: false,
            votos,
            fechaEm: agora + 1e6,
            fechada: false,
          },
        ],
      })
    expect(montaCaixa(base({ enquetes: [enquete({})] })).find((i) => i.tipo === 'enquete')?.pendente).toBe(
      true,
    )
    expect(montaCaixa(base({ enquetes: [enquete({ p1: [0] })] })).some((i) => i.tipo === 'enquete')).toBe(
      false,
    )
  })

  test('o que espera vem antes do resto', () => {
    const itens = montaCaixa(
      base({
        perguntas: [
          msg({
            id: 'q1',
            criadoEm: agora - 9e6,
            partes: [{ tipo: 'escolhas', pergunta: 'P?', opcoes: ['A'] }],
          }),
        ],
      }),
    )
    expect(itens[0]?.tipo).toBe('pergunta')
  })
})

describe('montaCaixa: conversas', () => {
  test('mensagem direta não lida vira uma linha por conversa', () => {
    const d = montaCaixa(base({})).find((i) => i.tipo === 'direta')
    expect(d?.titulo).toBe('Sol mandou 2 mensagens')
    expect(d?.texto).toBe('Status das tarefas')
    expect(d?.pendente).toBe(false)
  })

  test('respostas numa thread viram uma linha; quem marcou a pessoa fica só como menção', () => {
    const itens = montaCaixa(
      base({
        threads: [
          msg({ id: 'r1', threadId: 't1', texto: 'feito', criadoEm: agora - 3000 }),
          msg({ id: 'r2', threadId: 't1', texto: 'subiu o PR', criadoEm: agora - 2000 }),
          msg({ id: 'r3', threadId: 't2', texto: '@enrick olha isso', criadoEm: agora - 1000 }),
          msg({ id: 'r4', threadId: 't1', autorTipo: 'pessoa', autorId: 'p1', texto: 'valeu' }),
        ],
      }),
    )
    const th = itens.filter((i) => i.tipo === 'thread')
    expect(th).toHaveLength(1)
    expect(th[0]?.texto).toBe('subiu o PR')
    expect(th[0]?.titulo).toContain('2 respostas')
    expect(th[0]?.alvo).toEqual({ tela: 'conversa', conversaId: 'c1', threadId: 't1' })
  })
})
