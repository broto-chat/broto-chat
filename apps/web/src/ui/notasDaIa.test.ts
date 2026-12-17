import { expect, test } from 'bun:test'
import type { TrechoReuniao } from '@broto/tipos'
import { blocosDasNotas, falaDoMomento } from './notasDaIa'

const fala = (id: string, texto: string): TrechoReuniao => ({
  id,
  reuniaoId: 'r',
  quem: 'outros',
  inicioMs: 0,
  fimMs: 1000,
  texto,
})

test('o resumo vira blocos: títulos, tópicos com recuo e próximos passos', () => {
  const b = blocosDasNotas(
    'Alinhamento do lançamento.\n\n### Data\n- Quinta, 10h\n  - se atrasar, segunda\n\n### Próximos passos\n- [ ] Beto: revisão\n- [x] Ana: anúncio',
    '',
    [],
  )
  expect(
    b.map((x) => (x.tipo === 'titulo' ? `# ${x.texto}` : `${x.tipo}:${x.nivel}:${x.tarefa}:${x.texto}`)),
  ).toEqual([
    'paragrafo:0:null:Alinhamento do lançamento.',
    '# Data',
    'item:0:null:Quinta, 10h',
    'item:1:null:se atrasar, segunda',
    '# Próximos passos',
    'item:0:false:Beto: revisão',
    'item:0:true:Ana: anúncio',
  ])
})

test('o que a pessoa anotou fica como dela; o que a IA completou, como da IA', () => {
  const notas = '- data do lançamento\n- quem escreve o anúncio'
  const b = blocosDasNotas(
    '- Data do lançamento: quinta às 10h\n- A Seiva escreve o anúncio\n- O app de celular fica para depois',
    notas,
    [],
  )
  expect(b.map((x) => x.tipo !== 'titulo' && x.origem)).toEqual(['pessoa', 'pessoa', 'ia'])
  // a nota curta da pessoa, completada pela IA com o detalhe, continua sendo dela
  const curta = blocosDasNotas(
    '- Data do lançamento: quinta-feira, 10h, depois da revisão de quarta',
    notas,
    [],
  )
  expect(curta[0]?.tipo !== 'titulo' && curta[0]?.origem).toBe('pessoa')
})

test('cada linha aponta a fala que a sustenta, quando existe', () => {
  const t1 = fala('t1', 'Pela revisão, quinta-feira às dez funciona, se a gente revisar na quarta.')
  const t2 = fala('t2', 'O app de celular não entra agora, vem depois.')
  const b = blocosDasNotas(
    '- Lançamento na quinta, revisão na quarta\n- Celular depois\n- Bom trabalho a todos',
    '',
    [t1, t2],
  )
  expect(b.map((x) => (x.tipo !== 'titulo' ? x.fonte?.id : null))).toEqual(['t1', 't2', undefined])
})

test('o momento citado pela IA vira o link para a fala, e sai do texto', () => {
  const trechos = [
    {
      id: 't1',
      reuniaoId: 'r',
      quem: 'outros' as const,
      inicioMs: 60_000,
      fimMs: 70_000,
      texto: 'Fechamos em março.',
    },
    {
      id: 't2',
      reuniaoId: 'r',
      quem: 'eu' as const,
      inicioMs: 750_000,
      fimMs: 760_000,
      texto: 'Eu mando a proposta.',
    },
  ]
  const [b] = blocosDasNotas('- Ana manda a proposta na sexta [12:31]', '', trechos)
  expect(b?.tipo !== 'titulo' && [b?.texto, b?.fonte?.id, b?.citada]).toEqual([
    'Ana manda a proposta na sexta',
    't2',
    true,
  ])
  expect(falaDoMomento(trechos, 65_000)?.id).toBe('t1')
  expect(falaDoMomento(trechos, 400_000)).toBeNull()
})
