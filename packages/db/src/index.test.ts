import { describe, expect, test } from 'bun:test'
import { Banco, hashDoGatilho, novoId } from './index'
import { MIGRACOES } from './migracoes'

const prepara = () => {
  const b = new Banco()
  const p = b.criaPessoa('Ana@Ex.com', 'Ana', 'hash')
  const w = b.criaWorkspace('Estúdio', p.id)
  return { b, p, w }
}

test('ids ordenam pelo tempo', async () => {
  const a = novoId()
  await Bun.sleep(2)
  expect(novoId() > a).toBe(true)
})

test('pessoa, workspace e cargo', () => {
  const { b, p, w } = prepara()
  expect(b.pessoaPorEmail('ana@ex.com')?.id).toBe(p.id)
  expect(b.cargo(w.id, p.id)).toBe('dono')
  expect(b.workspacesDe(p.id)).toHaveLength(1)
  expect(b.workspace(w.id)?.ajustes.autonomia.modo).toBe('arriscado')
})

test('sessão expira', () => {
  const { b, p } = prepara()
  b.criaSessao('t1', p.id, 1000)
  b.criaSessao('t2', p.id, -1)
  expect(b.pessoaDaSessao('t1')?.id).toBe(p.id)
  expect(b.pessoaDaSessao('t2')).toBeNull()
})

describe('conversas', () => {
  test('não lidas contam só mensagens dos outros', () => {
    const { b, p, w } = prepara()
    const a = b.criaAgente(w.id, {
      nome: 'Seiva',
      funcao: 'Atendimento',
      cor: 'ouro',
      instrucoes: '',
      provedor: 'demo',
      modelo: 'demo',
    })
    const c = b.criaConversa(
      w.id,
      'direta',
      'Seiva',
      [
        { tipo: 'pessoa', id: p.id },
        { tipo: 'agente', id: a.id },
      ],
      { agenteId: a.id },
    )
    b.criaMensagem({ conversaId: c.id, autorTipo: 'pessoa', autorId: p.id, texto: 'oi' })
    b.criaMensagem({ conversaId: c.id, autorTipo: 'agente', autorId: a.id, texto: 'olá' })
    expect(b.conversasDe(w.id, p.id)[0]?.naoLidas).toBe(1)
    b.marcaLida(c.id, p.id)
    expect(b.conversasDe(w.id, p.id)[0]?.naoLidas).toBe(0)
    expect(b.diretaComAgente(w.id, p.id, a.id)?.id).toBe(c.id)
  })

  test('threads ficam fora do topo', () => {
    const { b, p, w } = prepara()
    const c = b.criaConversa(w.id, 'canal', 'geral', [{ tipo: 'pessoa', id: p.id }])
    const m = b.criaMensagem({ conversaId: c.id, autorTipo: 'pessoa', autorId: p.id, texto: 'pergunta' })
    b.criaMensagem({
      conversaId: c.id,
      threadId: m.id,
      autorTipo: 'pessoa',
      autorId: p.id,
      texto: 'resposta',
    })
    const topo = b.mensagens(c.id)
    expect(topo).toHaveLength(1)
    expect(topo[0]?.respostas).toBe(1)
    expect(b.mensagens(c.id, { threadId: m.id })).toHaveLength(2)
  })
})

test('fila: um agente roda uma execução por vez', () => {
  const { b, w } = prepara()
  const a = b.criaAgente(w.id, {
    nome: 'Teo',
    funcao: 'Dev',
    cor: 'turquoise',
    instrucoes: '',
    provedor: 'demo',
    modelo: 'demo',
  })
  const e1 = b.criaExecucao({ workspaceId: w.id, agenteId: a.id, pedido: 'um' })
  b.criaExecucao({ workspaceId: w.id, agenteId: a.id, pedido: 'dois' })
  expect(b.proximaNaFila()?.id).toBe(e1.id)
  b.atualizaExecucao(e1.id, { estado: 'rodando' })
  expect(b.proximaNaFila()).toBeNull()
  b.recuperaExecucoes()
  expect(b.execucao(e1.id)?.estado).toBe('na_fila')
})

test('aprovação só se decide uma vez', () => {
  const { b, p, w } = prepara()
  const a = b.criaAgente(w.id, {
    nome: 'Rui',
    funcao: '',
    cor: 'violet',
    instrucoes: '',
    provedor: 'demo',
    modelo: 'demo',
  })
  const e = b.criaExecucao({ workspaceId: w.id, agenteId: a.id, pedido: 'x' })
  const ap = b.criaAprovacao({
    workspaceId: w.id,
    execucaoId: e.id,
    agenteId: a.id,
    conversaId: null,
    ferramenta: 'rodar_comando',
    argumentos: { comando: 'ls' },
    chamadaId: 'c1',
    titulo: 'Rodar ls',
    resumo: '',
    risco: 'medio',
    motivo: 'Modo equilibrado do workspace (risco medio)',
    liberavel: true,
  })
  expect(b.decide(ap.id, 'aprovada', p.id)?.estado).toBe('aprovada')
  expect(b.decide(ap.id, 'recusada', p.id)).toBeNull()
})

test('tarefas numeram por workspace', () => {
  const { b, w } = prepara()
  expect(b.criaTarefa({ workspaceId: w.id, titulo: 'a' }).numero).toBe(1)
  expect(b.criaTarefa({ workspaceId: w.id, titulo: 'b' }).numero).toBe(2)
})

test('agente guarda a expressão do Broto', () => {
  const db = new Banco()
  const p = db.criaPessoa('e@x.y', 'Eva', 'x')
  const w = db.criaWorkspace('Time', p.id)
  const base = { funcao: '', cor: 'ouro', instrucoes: '', provedor: 'demo', modelo: 'demo' } as const
  expect(db.criaAgente(w.id, { nome: 'Teo', ...base }).expressao).toBe('neutre')
  const lu = db.criaAgente(w.id, { nome: 'Lu', ...base, expressao: 'fier' })
  expect(lu.expressao).toBe('fier')
  expect(db.atualizaAgente(lu.id, { expressao: 'timide' })?.expressao).toBe('timide')
})

test('wiki: cria, busca, atualiza e ordena fixadas primeiro', () => {
  const db = new Banco()
  const p = db.criaPessoa('w@x.y', 'Wil', 'x')
  const w = db.criaWorkspace('Time', p.id)
  const a = db.criaPagina({
    workspaceId: w.id,
    slug: 'clientes',
    titulo: 'Clientes',
    corpo: 'Quem atende o Caio é a Seiva.',
    autorTipo: 'pessoa',
    autorId: p.id,
  })
  const b = db.criaPagina({
    workspaceId: w.id,
    slug: 'estilo',
    titulo: 'Guia de estilo',
    corpo: 'Frases curtas.',
    autorTipo: 'pessoa',
    autorId: p.id,
  })
  expect(db.buscaPaginas(w.id, 'caio').map((x) => x.id)).toEqual([a.id])
  expect(db.paginaPorSlug(w.id, 'estilo')?.id).toBe(b.id)
  db.atualizaPagina(a.id, { fixada: true, editorTipo: 'agente', editorId: null })
  const lista = db.paginas(w.id)
  expect(lista[0]?.id).toBe(a.id)
  expect(lista[0]?.editorTipo).toBe('agente')
})

test('migração 25 renomeia a principal Lia para Seiva e deixa as outras', () => {
  const { b, w } = prepara()
  const mk = (nome: string) =>
    b.criaAgente(w.id, { nome, funcao: '', cor: 'ouro', instrucoes: '', provedor: 'demo', modelo: 'demo' })
  const principal = mk('Lia')
  const outra = mk('Lia 2')
  b.atualizaWorkspace(w.id, { ajustes: { principalId: principal.id } })
  const sql = MIGRACOES.find((m) => m.includes("'Seiva'")) as string
  b.sql.exec(sql)
  expect(b.agente(principal.id)?.nome).toBe('Seiva')
  expect(b.agente(outra.id)?.nome).toBe('Lia 2')
})

describe('permissão do arquivo do banco (#137)', () => {
  test('banco em disco fica só do dono (0600)', async () => {
    const { mkdtempSync, statSync, rmSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const { join } = await import('node:path')
    const dir = mkdtempSync(join(tmpdir(), 'broto-perm-'))
    try {
      const b = new Banco(join(dir, 'broto.db'))
      expect(statSync(join(dir, 'broto.db')).mode & 0o777).toBe(0o600)
      b.sql.close()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('caixa de entrada (ADR 0086)', () => {
  test('pergunta com opções sai quando alguém escolhe ou uma pessoa responde depois', async () => {
    const { b, p, w } = prepara()
    const c = b.criaConversa(w.id, 'canal', 'tarefas', [{ tipo: 'pessoa', id: p.id }])
    const opcoes = { tipo: 'escolhas' as const, pergunta: 'Qual?', opcoes: ['A', 'B'] }
    const q1 = b.criaMensagem({
      conversaId: c.id,
      autorTipo: 'agente',
      autorId: 'a1',
      texto: 'q1',
      partes: [opcoes],
    })
    await Bun.sleep(2)
    const t = b.criaMensagem({ conversaId: c.id, autorTipo: 'pessoa', autorId: p.id, texto: 'raiz' })
    await Bun.sleep(2)
    const q2 = b.criaMensagem({
      conversaId: c.id,
      threadId: t.id,
      autorTipo: 'agente',
      autorId: 'a1',
      texto: 'q2',
      partes: [opcoes],
    })
    // a pessoa escreveu no topo depois da q1: ela sai; a q2 está numa thread sem resposta
    expect(b.mensagensComEscolhaAberta(w.id, 0).map((m) => m.id)).toEqual([q2.id])
    expect(q1.id).toBeTruthy()
  })

  test('respostas nas threads em que a pessoa escreveu, sem as dela', async () => {
    const { b, p, w } = prepara()
    const c = b.criaConversa(w.id, 'canal', 'geral', [{ tipo: 'pessoa', id: p.id }])
    const raiz = b.criaMensagem({ conversaId: c.id, autorTipo: 'agente', autorId: 'a1', texto: 'raiz' })
    const outra = b.criaMensagem({ conversaId: c.id, autorTipo: 'agente', autorId: 'a1', texto: 'outra' })
    b.criaMensagem({ conversaId: c.id, threadId: raiz.id, autorTipo: 'pessoa', autorId: p.id, texto: 'eu' })
    const r = b.criaMensagem({
      conversaId: c.id,
      threadId: raiz.id,
      autorTipo: 'agente',
      autorId: 'a1',
      texto: 'r',
    })
    b.criaMensagem({ conversaId: c.id, threadId: outra.id, autorTipo: 'agente', autorId: 'a1', texto: 'x' })
    expect(b.respostasNasThreadsDa(w.id, p.id, 0).map((m) => m.id)).toEqual([r.id])
  })
})

describe('fila com prioridade', () => {
  test('o que a pessoa pediu passa na frente da tarefa, que passa na frente da rotina', () => {
    const db = new Banco()
    const p = db.criaPessoa('fila@b.c', 'Ana', 'x')
    const w = db.criaWorkspace('Time', p.id)
    const ag = (nome: string) =>
      db.criaAgente(w.id, {
        nome,
        funcao: '',
        cor: 'ouro',
        instrucoes: '',
        provedor: 'demo',
        modelo: 'demo',
        responsavelId: p.id,
      })
    const t = db.criaTarefa({ workspaceId: w.id, titulo: 'x' })
    const r = db.criaRotina({
      workspaceId: w.id,
      agenteId: ag('R0').id,
      nome: 'r',
      quando: '0 9 * * *',
      instrucao: 'x',
    })
    const rotina = db.criaExecucao({ workspaceId: w.id, agenteId: ag('R').id, rotinaId: r.id, pedido: 'r' })
    const tarefa = db.criaExecucao({ workspaceId: w.id, agenteId: ag('T').id, tarefaId: t.id, pedido: 't' })
    const agP = ag('P')
    const c = db.criaConversa(w.id, 'direta', 'P', [
      { tipo: 'pessoa', id: p.id },
      { tipo: 'agente', id: agP.id },
    ])
    const pessoa = db.criaExecucao({ workspaceId: w.id, agenteId: agP.id, conversaId: c.id, pedido: 'p' })
    expect([1, 2, 3].map(() => db.pegaDaFila('w', 60_000)?.id)).toEqual([pessoa.id, tarefa.id, rotina.id])
  })
})

describe('segredo do endereço do webhook (#1089)', () => {
  const rotina = (db: Banco, token: string) => {
    const p = db.criaPessoa('hook@b.c', 'Ana', 'x')
    const w = db.criaWorkspace('Time', p.id)
    const a = db.criaAgente(w.id, {
      nome: 'Seiva',
      funcao: '',
      cor: 'ouro',
      instrucoes: '',
      provedor: 'demo',
      modelo: 'demo',
      responsavelId: p.id,
    })
    return db.criaRotina({
      workspaceId: w.id,
      agenteId: a.id,
      nome: 'Hook',
      quando: 'webhook',
      instrucao: 'x',
      gatilho: 'webhook',
      token,
    })
  }

  test('o banco guarda só o hash e o segredo volta uma vez', () => {
    const db = new Banco()
    const r = rotina(db, 'segredo-um')
    expect(r.token).toBe('segredo-um')
    expect(db.rotina(r.id)?.token).toBeNull()
    expect(db.rotinaPorToken('segredo-um')?.id).toBe(r.id)
    const linha = db.sql.query('SELECT token, token_hash FROM rotinas WHERE id = ?').get(r.id) as {
      token: string | null
      token_hash: string
    }
    expect(linha.token).toBeNull()
    expect(linha.token_hash).toBe(hashDoGatilho('segredo-um'))
  })

  test('token antigo em texto vira hash na abertura e a URL segue valendo', async () => {
    const { mkdtempSync, rmSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const { join } = await import('node:path')
    const dir = mkdtempSync(join(tmpdir(), 'broto-hook-'))
    try {
      const caminho = join(dir, 'broto.db')
      const a = new Banco(caminho)
      const r = rotina(a, 'temporario')
      a.sql.exec(`UPDATE rotinas SET token = 'url-antiga', token_hash = NULL WHERE id = '${r.id}'`)
      a.sql.close()
      const b = new Banco(caminho)
      const linha = b.sql.query('SELECT token FROM rotinas WHERE id = ?').get(r.id) as {
        token: string | null
      }
      expect(linha.token).toBeNull()
      expect(b.rotinaPorToken('url-antiga')?.id).toBe(r.id)
      expect(b.rotinaPorToken('temporario')).toBeNull()
      b.sql.close()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test('gerar nova URL invalida a antiga', () => {
    const db = new Banco()
    const r = rotina(db, 'velho')
    const nova = db.trocaTokenDaRotina(r.id, 'novo')
    expect(nova?.token).toBe('novo')
    expect(db.rotinaPorToken('velho')).toBeNull()
    expect(db.rotinaPorToken('novo')?.id).toBe(r.id)
  })
})

test('usos das conexões: registro, resumo da semana e 90 dias', () => {
  const { b, w } = prepara()
  const c = b.criaConexao({
    workspaceId: w.id,
    app: 'mcp',
    nome: 'Issues',
    slug: 'issues',
    transporte: 'http',
    url: 'http://localhost:1/mcp',
    args: [],
    autenticacao: 'nenhuma',
  })
  const base = {
    workspaceId: w.id,
    conexaoId: c.id,
    ferramenta: 'buscar',
    titulo: 'Issues: Buscar',
    agenteId: 'a1',
    execucaoId: 'e1',
    conversaId: null,
    nivel: 'ler' as const,
    duracaoMs: 120,
  }
  const agora = Date.now()
  b.anotaUsoDeConexao({ ...base, ok: true, erro: null, em: agora - 10 * 86_400_000 })
  b.anotaUsoDeConexao({ ...base, ok: true, erro: null, em: agora - 1000 })
  b.anotaUsoDeConexao({ ...base, ok: false, erro: 'caiu', em: agora })
  expect(b.usosDaConexao(c.id).map((u) => [u.ok, u.erro])).toEqual([
    [false, 'caiu'],
    [true, null],
    [true, null],
  ])
  expect(b.resumoDeUsos(w.id, agora - 7 * 86_400_000)[c.id]).toEqual({ ultimo: agora, usos: 2, falhas: 1 })
  // passou de 90 dias: sai na próxima anotação
  b.anotaUsoDeConexao({ ...base, ok: true, erro: null, em: agora + 91 * 86_400_000 })
  expect(b.usosDaConexao(c.id)).toHaveLength(1)
  // a conexão apagada leva o registro junto
  b.apagaConexao(c.id)
  expect(b.usosDaConexao(c.id)).toHaveLength(0)
})
