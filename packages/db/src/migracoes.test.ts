import { Database } from 'bun:sqlite'
import { expect, test } from 'bun:test'
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Banco } from './index'
import { MIGRACOES } from './migracoes'

// Dados de exemplo inventados (nunca dados reais). Entram no banco na versão 1 do esquema e
// precisam sobreviver a todas as migrações seguintes.
const TABELAS = ['pessoas', 'workspaces', 'membros', 'agentes', 'conversas', 'mensagens']

const semeia = (sql: Database) => {
  sql.exec(`
    INSERT INTO pessoas (id, email, nome, senha_hash, criado_em) VALUES
      ('p1', 'ana@exemplo.com', 'Ana', 'h1', 1000), ('p2', 'beto@exemplo.com', 'Beto', 'h2', 1001);
    INSERT INTO workspaces (id, nome, criado_em) VALUES ('w1', 'Estúdio', 1000), ('w2', 'Oficina', 1002);
    INSERT INTO membros (workspace_id, pessoa_id, cargo, criado_em) VALUES
      ('w1', 'p1', 'dono', 1000), ('w1', 'p2', 'membro', 1001), ('w2', 'p2', 'dono', 1002);
    INSERT INTO agentes (id, workspace_id, nome, funcao, provedor, modelo, estado_desde, criado_em) VALUES
      ('a1', 'w1', 'Lia', 'escrita', 'demo', 'demo', 1000, 1000), ('a2', 'w2', 'Tutu', 'dados', 'demo', 'demo', 1002, 1002);
    INSERT INTO conversas (id, workspace_id, tipo, nome, agente_id, criado_em) VALUES
      ('c1', 'w1', 'dm', 'Lia', 'a1', 1000), ('c2', 'w2', 'canal', 'geral', NULL, 1002);
    INSERT INTO mensagens (id, conversa_id, autor_tipo, autor_id, texto, criado_em) VALUES
      ('m1', 'c1', 'pessoa', 'p1', 'oi', 1003), ('m2', 'c1', 'agente', 'a1', 'olá, Ana', 1004),
      ('m3', 'c2', 'pessoa', 'p2', 'bom dia', 1005);
  `)
}

const retrato = (sql: Database) =>
  Object.fromEntries(TABELAS.map((t) => [t, sql.query(`SELECT * FROM ${t} ORDER BY 1, 2`).all()])) as Record<
    string,
    Record<string, unknown>[]
  >

// Cada coluna que existia na versão 1 mantém o valor depois de subir.
const confere = (antes: ReturnType<typeof retrato>, depois: ReturnType<typeof retrato>) => {
  for (const t of TABELAS) {
    expect(depois[t]?.length).toBe(antes[t]?.length)
    antes[t]?.forEach((linha, i) => {
      for (const [col, valor] of Object.entries(linha)) {
        // A migração de renome muda só o nome da agente principal; fora isso, nada muda.
        if (t === 'agentes' && col === 'nome') continue
        if (t === 'conversas' && col === 'nome' && linha.tipo === 'dm') continue
        expect(depois[t]?.[i]?.[col]).toBe(valor)
      }
    })
  }
}

const novoBancoNaVersao1 = (caminho: string) => {
  const sql = new Database(caminho, { create: true, strict: true })
  sql.exec('PRAGMA foreign_keys = ON')
  sql.exec(MIGRACOES[0] as string)
  sql.exec('PRAGMA user_version = 1')
  semeia(sql)
  return sql
}

test('sobe da versão 1 até a última sem perder dados, uma migração por vez', () => {
  const sql = new Database(':memory:', { strict: true })
  sql.exec('PRAGMA foreign_keys = ON')
  sql.exec(MIGRACOES[0] as string)
  semeia(sql)
  const antes = retrato(sql)
  for (let i = 1; i < MIGRACOES.length; i++) {
    sql.exec(MIGRACOES[i] as string)
    // as contagens batem a cada degrau, para achar qual migração quebrou
    for (const t of TABELAS) {
      const n = (sql.query(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n
      expect(n, `tabela ${t} depois da migração ${i + 1}`).toBe(antes[t]?.length as number)
    }
  }
  confere(antes, retrato(sql))
  expect(sql.query('PRAGMA foreign_key_check').all()).toEqual([])
  expect((sql.query('PRAGMA integrity_check').get() as { integrity_check: string }).integrity_check).toBe(
    'ok',
  )
})

test('Banco abre um arquivo antigo, migra até a última versão e os dados continuam lá', () => {
  const dir = mkdtempSync(join(tmpdir(), 'broto-mig-'))
  try {
    const caminho = join(dir, 'antigo.db')
    const velho = novoBancoNaVersao1(caminho)
    const antes = retrato(velho)
    velho.close()

    const b = new Banco(caminho)
    const versao = (b.sql.query('PRAGMA user_version').get() as { user_version: number }).user_version
    expect(versao).toBe(MIGRACOES.length)
    confere(antes, retrato(b.sql))
    expect(b.pessoaPorEmail('ANA@exemplo.com')?.nome).toBe('Ana')
    expect(b.workspacesDe('p2')).toHaveLength(2)
    b.fecha()

    // abrir de novo não reaplica nada
    const de_novo = new Banco(caminho)
    expect((de_novo.sql.query('PRAGMA user_version').get() as { user_version: number }).user_version).toBe(
      MIGRACOES.length,
    )
    confere(antes, retrato(de_novo.sql))
    de_novo.fecha()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('volta: a cópia feita antes de migrar restaura o banco como era, sem perda', () => {
  // As migrações só andam para frente. A volta é restaurar a cópia que o procedimento manda
  // fazer antes de subir (docs/migracoes.md).
  const dir = mkdtempSync(join(tmpdir(), 'broto-volta-'))
  try {
    const caminho = join(dir, 'broto.db')
    const copia = join(dir, 'broto.antes.db')
    const velho = novoBancoNaVersao1(caminho)
    const antes = retrato(velho)
    velho.exec(`VACUUM INTO '${copia}'`)
    velho.close()

    const b = new Banco(caminho)
    b.sql.exec("UPDATE mensagens SET texto = 'editada depois de subir' WHERE id = 'm1'")
    b.fecha()

    // restaura a cópia por cima do banco migrado
    copyFileSync(copia, caminho)
    const volta = new Database(caminho, { strict: true })
    expect((volta.query('PRAGMA user_version').get() as { user_version: number }).user_version).toBe(1)
    expect(retrato(volta)).toEqual(antes)
    volta.close()

    // e a cópia restaurada sobe de novo normalmente
    const outra = new Banco(caminho)
    confere(antes, retrato(outra.sql))
    outra.fecha()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// as migrações de aparência (#917), achadas pelo conteúdo: migração nova no fim não muda o índice delas
const APARENCIA = MIGRACOES.findIndex((m) => m.includes("json_extract(b.dados, '$.chapeu')"))
const CHAPEUS = MIGRACOES.findIndex((m) => m.includes("WHERE chapeu NOT IN ('nenhum', 'natal', 'bruxa')"))

test('aparência por pessoa passa para os agentes da dona e sai das prefs (#917)', () => {
  const sql = new Database(':memory:')
  sql.exec('PRAGMA foreign_keys = ON')
  semeia0(sql)
  sql.exec(`
    INSERT INTO broto_prefs (pessoa_id, dados, atualizado_em) VALUES
      ('p1', '{"tamanho":"grande","chapeu":"cartola","chapeuCor":"azul","rosto":"feliz","cor":"#aabbcc"}', 1),
      ('p2', '{"chapeu":"automatico","rosto":"padrao","cor":"padrao"}', 1);
  `)
  sql.exec(MIGRACOES[APARENCIA] as string)
  const a1 = sql.query('SELECT chapeu, chapeu_cor, expressao, cor_livre FROM agentes WHERE id = ?').get('a1')
  expect(a1).toEqual({ chapeu: 'cartola', chapeu_cor: 'azul', expressao: 'heureux', cor_livre: '#aabbcc' })
  // p2 não é dono de w1 e só tinha padrão em w2: a2 não muda
  const a2 = sql.query('SELECT chapeu, chapeu_cor, expressao, cor_livre FROM agentes WHERE id = ?').get('a2')
  expect(a2).toEqual({ chapeu: 'nenhum', chapeu_cor: 'natural', expressao: 'neutre', cor_livre: null })
  const dados = sql.query('SELECT dados FROM broto_prefs WHERE pessoa_id = ?').get('p1') as { dados: string }
  expect(JSON.parse(dados.dados)).toEqual({ tamanho: 'grande' })
})

test('rosto fora dos ids do mascote não migra e o agente fica no neutro (#917)', () => {
  const sql = new Database(':memory:')
  sql.exec('PRAGMA foreign_keys = ON')
  semeia0(sql)
  sql.exec(`INSERT INTO broto_prefs (pessoa_id, dados, atualizado_em) VALUES ('p1', '{"rosto":"xyz"}', 1);`)
  sql.exec(MIGRACOES[APARENCIA] as string)
  const a1 = sql.query('SELECT expressao FROM agentes WHERE id = ?').get('a1')
  expect(a1).toEqual({ expressao: 'neutre' })
})

test('chapéu que o app não oferece volta para nenhum e a cor do chapéu para natural (#917)', () => {
  const sql = new Database(':memory:')
  sql.exec('PRAGMA foreign_keys = ON')
  semeia0(sql)
  sql.exec(
    `INSERT INTO broto_prefs (pessoa_id, dados, atualizado_em) VALUES ('p1', '{"chapeu":"cartola","chapeuCor":"azul"}', 1);`,
  )
  sql.exec(MIGRACOES[APARENCIA] as string)
  sql.exec(`UPDATE agentes SET chapeu = 'festa', chapeu_cor = 'rosa' WHERE id = 'a2'`)
  const antes = sql.query('SELECT chapeu FROM agentes WHERE id = ?').get('a1')
  expect(antes).toEqual({ chapeu: 'cartola' })
  sql.exec(MIGRACOES[CHAPEUS] as string)
  for (const id of ['a1', 'a2']) {
    expect(sql.query('SELECT chapeu, chapeu_cor FROM agentes WHERE id = ?').get(id)).toEqual({
      chapeu: 'nenhum',
      chapeu_cor: 'natural',
    })
  }
  sql.exec(`UPDATE agentes SET chapeu = 'bruxa', chapeu_cor = 'verde' WHERE id = 'a1'`)
  sql.exec(MIGRACOES[CHAPEUS] as string)
  expect(sql.query('SELECT chapeu, chapeu_cor FROM agentes WHERE id = ?').get('a1')).toEqual({
    chapeu: 'bruxa',
    chapeu_cor: 'verde',
  })
})

test('o Broto segue o mascote: sai broto_prefs, cor livre e cor do chapéu, e os agentes ficam', () => {
  const sql = new Database(':memory:')
  sql.exec('PRAGMA foreign_keys = ON')
  semeia0(sql)
  for (let i = CHAPEUS; i < MIGRACOES.length; i++) sql.exec(MIGRACOES[i] as string)
  const tabela = sql
    .query("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'broto_prefs'")
    .get()
  expect(tabela).toBeNull()
  const colunas = (sql.query('PRAGMA table_info(agentes)').all() as { name: string }[]).map((c) => c.name)
  expect(colunas).not.toContain('cor_livre')
  expect(colunas).not.toContain('chapeu_cor')
  expect(colunas).toContain('chapeu')
  expect(sql.query('SELECT count(*) AS n FROM agentes').get()).toEqual({ n: 2 })
})

function semeia0(sql: Database) {
  // esquema até a migração anterior à de aparência (a quarta de trás para frente), com os mesmos dados de exemplo
  for (let i = 0; i < APARENCIA; i++) sql.exec(MIGRACOES[i] as string)
  semeia(sql)
}
