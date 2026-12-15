import { describe, expect, setDefaultTimeout, test } from 'bun:test'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Banco } from '@broto/db'
import {
  abrePrPeloApp,
  abrePrPeloGh,
  pastaDoComando,
  RegistroVerificacoes,
  repositorioDoRemoto,
  textoDaVerificacao,
  verificacoes,
  verificaProjeto,
} from './contratoProjeto'
import { ferramenta, portaoAntesDoPr } from './ferramentas'

// git de verdade: sob carga da máquina cada teste passa de 5 s
setDefaultTimeout(30_000)

const pasta = realpathSync(mkdtempSync(join(tmpdir(), 'broto-contrato-')))
process.on('exit', () => rmSync(pasta, { recursive: true, force: true }))
const env = { PATH: process.env.PATH ?? '', HOME: pasta, GIT_CONFIG_NOSYSTEM: '1' }

const sh = (c: string, cwd = pasta) => {
  const p = Bun.spawnSync(['sh', '-c', c], { cwd, env, stdout: 'pipe', stderr: 'pipe' })
  return { codigo: p.exitCode ?? 1, saida: `${p.stdout}${p.stderr}`, estouro: null }
}
const rodar = async (c: string) => sh(c)

function repo(nome: string, contrato: object | null, arquivos: Record<string, string> = {}) {
  const dir = join(pasta, nome)
  mkdirSync(dir, { recursive: true })
  for (const [k, v] of Object.entries(arquivos)) {
    mkdirSync(join(dir, k, '..'), { recursive: true })
    writeFileSync(join(dir, k), v)
  }
  if (contrato) writeFileSync(join(dir, 'broto.json'), JSON.stringify(contrato))
  sh(
    'git init -q -b main && git config user.email a@b.c && git config user.name a && git remote add origin git@github.com:Time/App.git && git add -A && git commit -qm x',
    dir,
  )
  return dir
}

const contrato = (portao: string) => ({
  versao: 1,
  portoes: [{ nome: 'testes', comando: portao, segundos: 20 }],
  regras: [{ id: 'sem-cor', padrao: '#[0-9a-f]{6}', arquivos: ['src/*'], mensagem: 'Use token.' }],
})

describe('leitura do comando e do remoto', () => {
  test('acha a pasta do cd e o gh pr', () => {
    expect(pastaDoComando('cd app && gh pr create --fill')).toBe('app')
    expect(pastaDoComando("cd 'meu app'; gh pr create")).toBe('meu app')
    expect(pastaDoComando('gh pr create')).toBe('.')
    expect(abrePrPeloGh('cd x && gh pr create --draft')).toBe(true)
    expect(abrePrPeloGh('gh pr merge 3 --squash')).toBe(true)
    expect(abrePrPeloGh('gh pr view 3')).toBe(false)
    expect(abrePrPeloApp('github__create_pull_request')).toBe(true)
    expect(abrePrPeloApp('github__list_pull_requests')).toBe(false)
  })

  test('dono e repositório do remoto', () => {
    expect(repositorioDoRemoto('git@github.com:Time/App.git')).toBe('time/app')
    expect(repositorioDoRemoto('https://github.com/time/app')).toBe('time/app')
    expect(repositorioDoRemoto('https://gitlab.com/time/app')).toBeNull()
  })
})

describe('verificaProjeto', () => {
  test('sem broto.json: passa, sem contrato', async () => {
    const dir = repo('sem', null, { 'a.txt': 'x' })
    const v = await verificaProjeto(rodar, dir, true)
    expect(v.contrato).toBeNull()
    expect(v.ok).toBe(true)
    expect(textoDaVerificacao(v, 1)).toContain('não tem broto.json')
  })

  test('regra quebrada e portão que falha voltam com o que corrigir', async () => {
    const dir = repo('quebra', contrato('echo falhou && exit 1'), { 'src/a.ts': "const c = '#abcdef'\n" })
    const v = await verificaProjeto(rodar, dir, true)
    expect(v.ok).toBe(false)
    expect(v.repositorio).toBe('time/app')
    expect(v.piorou).toEqual([{ regra: 'sem-cor', arquivo: 'src/a.ts', antes: 0, agora: 1 }])
    const t = textoDaVerificacao(v, 1)
    expect(t).toContain('Regra sem-cor: Use token.')
    expect(t).toContain('Portão testes falhou')
    expect(t).toContain('falhou')
    expect(textoDaVerificacao(v, 3)).toContain('Pare aqui')
  })

  test('caso antigo na catraca passa; arquivo novo fora da catraca não', async () => {
    const dir = repo('catraca', contrato('true'), {
      'src/a.ts': "'#abcdef'\n",
      'broto.catraca.json': JSON.stringify({ 'sem-cor': { 'src/a.ts': 1 } }),
    })
    expect((await verificaProjeto(rodar, dir, true)).ok).toBe(true)
    writeFileSync(join(dir, 'src/b.ts'), "'#123456'\n")
    const v = await verificaProjeto(rodar, dir, false)
    expect(v.ok).toBe(false)
    expect(v.portoes).toEqual([])
  })

  test('contrato inválido não passa', async () => {
    const dir = repo('invalido', { versao: 2 })
    const v = await verificaProjeto(rodar, dir, true)
    expect(v.ok).toBe(false)
    expect(textoDaVerificacao(v, 1)).toContain('broto.json')
  })
})

describe('registro das verificações', () => {
  test('conta as tentativas que falharam e zera quando passa', () => {
    let t = 0
    const r = new RegistroVerificacoes(() => t)
    const v = {
      raiz: '/r',
      sha: 'a',
      ramo: 'feat/x',
      repositorio: 'time/app',
      contrato: { versao: 1 as const, portoes: [], regras: [] },
      errosDoContrato: [],
      piorou: [],
      melhorou: [],
      relatorioRegras: '',
      portoes: [],
      ok: false,
    }
    expect(r.anota('ag', 'e1', v)).toBe(1)
    expect(r.anota('ag', 'e1', v)).toBe(2)
    expect(r.passouNoCommit('ag', '/r', 'a')).toBe(false)
    expect(r.anota('ag', 'e1', { ...v, ok: true })).toBe(0)
    expect(r.passouNoCommit('ag', '/r', 'a')).toBe(true)
    expect(r.passouNoRamo('ag', 'Time/App', 'feat/x')).toBe(true)
    expect(r.temContrato('time/app')).toBe(true)
    t = 7 * 3_600_000
    expect(r.passouNoCommit('ag', '/r', 'a')).toBe(false)
  })
})

describe('o PR só sai com o contrato passando', () => {
  const db = new Banco()
  const p = db.criaPessoa('a@b.c', 'Ana', 'x')
  const w = db.criaWorkspace('Time', p.id)
  const agente = db.criaAgente(w.id, {
    nome: 'Teo',
    funcao: 'Dev',
    cor: 'turquoise',
    instrucoes: '',
    provedor: 'demo',
    modelo: 'demo',
    responsavelId: p.id,
  })
  const ctx = {
    db,
    agente,
    execucao: { id: 'x-pr' } as never,
    pasta,
    avisa: () => {},
    partes: [],
    enfileira: () => {},
    comandos: { segundos: 30, maxSaidaKb: 64 },
  }

  test('gh pr create num repositório com regra quebrada não roda o gh', async () => {
    repo('pr', contrato('true'), { 'src/a.ts': "'#abcdef'\n" })
    const r = String(
      await (ferramenta('rodar_comando') as NonNullable<ReturnType<typeof ferramenta>>).executa(ctx, {
        comando: 'cd pr && gh pr create --fill',
      }),
    )
    expect(r).toContain('O PR não foi aberto')
    expect(r).toContain('Regra sem-cor')
  })

  test('com o contrato passando no commit, o portão libera', async () => {
    const dir = repo('pr-ok', contrato('true'), { 'src/a.ts': 'ok\n' })
    expect(
      await portaoAntesDoPr(ctx, 'rodar_comando', { comando: 'cd pr-ok && gh pr create --fill' }),
    ).toBeNull()
    const sha = sh('git rev-parse HEAD', dir).saida.trim()
    expect(verificacoes.passouNoCommit(agente.id, dir, sha)).toBe(true)
  })

  test('pelo app: repositório com contrato e ramo sem verificação fica barrado', async () => {
    const b = await portaoAntesDoPr(ctx, 'github__create_pull_request', {
      owner: 'time',
      repo: 'app',
      head: 'outro',
    })
    expect(b).toContain('ainda não passou')
    expect(
      await portaoAntesDoPr(ctx, 'github__create_pull_request', { owner: 'x', repo: 'y', head: 'z' }),
    ).toBeNull()
  })

  test('verificar_projeto devolve o relatório', async () => {
    const r = String(
      await (ferramenta('verificar_projeto') as NonNullable<ReturnType<typeof ferramenta>>).executa(ctx, {
        pasta: 'pr-ok',
      }),
    )
    expect(r).toContain('Contrato em dia')
  })
})

describe('correção vira regra', () => {
  const db = new Banco()
  const p = db.criaPessoa('r@b.c', 'Ana', 'x')
  const w = db.criaWorkspace('Time', p.id)
  const agente = db.criaAgente(w.id, {
    nome: 'Lia',
    funcao: 'Dev',
    cor: 'turquoise',
    instrucoes: '',
    provedor: 'demo',
    modelo: 'demo',
    responsavelId: p.id,
  })
  const ctx = {
    db,
    agente,
    execucao: { id: 'x-regra' } as never,
    pasta,
    avisa: () => {},
    partes: [],
    enfileira: () => {},
    comandos: { segundos: 30, maxSaidaKb: 64 },
  }
  const adiciona = (a: Record<string, unknown>) =>
    (ferramenta('adicionar_regra') as NonNullable<ReturnType<typeof ferramenta>>).executa(ctx, a)

  test('sem contrato, o projeto ganha um; os casos de hoje entram na catraca e o novo barra', async () => {
    const dir = repo('regra', null, {
      'src/a.ts': 'antigo(f)\nantigo(g)\n',
      'src/b.ts': 'ok\n',
    })
    const r = String(
      await adiciona({
        pasta: 'regra',
        id: 'sem-antigo',
        padrao: 'antigo\\(',
        arquivos: ['src/*.ts'],
        mensagem: 'Use o novo.',
      }),
    )
    expect(r).toContain('o projeto ganhou um broto.json')
    expect(r).toContain('2 caso(s) em 1 arquivo(s)')
    expect((await verificaProjeto(rodar, dir, false)).ok).toBe(true)
    writeFileSync(join(dir, 'src/b.ts'), 'antigo(h)\n')
    const v = await verificaProjeto(rodar, dir, false)
    expect(v.ok).toBe(false)
    expect(v.relatorioRegras).toContain('Use o novo.')
  })

  test('regra inválida não grava nada', async () => {
    repo('regra-ruim', contrato('true'), { 'src/a.ts': 'x\n' })
    await expect(
      adiciona({ pasta: 'regra-ruim', id: 'Sem Hifen', padrao: 'x', arquivos: ['src/*'], mensagem: 'm' }),
    ).rejects.toThrow('id')
    expect(sh('git status --porcelain', join(pasta, 'regra-ruim')).saida.trim()).toBe('')
  })
})

describe('juntar sozinho só com o nível e a saúde do ramo principal', () => {
  const db = new Banco()
  const p = db.criaPessoa('j@b.c', 'Ana', 'x')
  const w = db.criaWorkspace('Time', p.id)
  const agente = db.criaAgente(w.id, {
    nome: 'Caio',
    funcao: 'Dev',
    cor: 'turquoise',
    instrucoes: '',
    provedor: 'demo',
    modelo: 'demo',
    responsavelId: p.id,
  })
  const t = db.criaTarefa({ workspaceId: w.id, titulo: 'Juntar', agenteId: agente.id })
  const e = db.criaExecucao({ workspaceId: w.id, agenteId: agente.id, tarefaId: t.id, pedido: 'x' })
  const ctx = {
    db,
    agente,
    execucao: e,
    pasta,
    avisa: () => {},
    partes: [],
    enfileira: () => {},
    comandos: { segundos: 60, maxSaidaKb: 64 },
  }

  function projeto(nome: string, nivel: number, commits: number) {
    const remoto = join(pasta, `${nome}.git`)
    sh(`git init -q --bare -b main ${remoto}`)
    const dir = join(pasta, nome)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'broto.json'), JSON.stringify({ ...contrato('true'), confianca: { nivel } }))
    sh(
      `git init -q -b main && git config user.email a@b.c && git config user.name a && git remote add origin ${remoto} && git add -A && git commit -qm inicio`,
      dir,
    )
    sh(
      `i=0; while [ $i -lt ${commits} ]; do echo $i > f$i && git add -A && git commit -qm "feat: $i"; i=$((i+1)); done; git push -q origin main && git remote set-head origin main`,
      dir,
    )
    return dir
  }
  const junta = (pastaRel: string) =>
    portaoAntesDoPr(ctx, 'rodar_comando', { comando: `cd ${pastaRel} && gh pr merge 1 --squash` })

  test('nível 0 no ramo principal: o agente não junta', async () => {
    projeto('nivel0', 0, 12)
    expect(await junta('nivel0')).toContain('quem junta é a pessoa')
  })

  test('nível 3 com laço provado: junta; e o contrato que passou vira prova da tarefa', async () => {
    const dir = projeto('nivel3', 3, 12)
    for (let i = 0; i < 5; i++)
      await (ferramenta('verificar_projeto') as NonNullable<ReturnType<typeof ferramenta>>).executa(ctx, {
        pasta: 'nivel3',
      })
    expect(await junta('nivel3')).toBeNull()
    expect(db.tarefa(t.id)?.provas.some((x) => x.titulo === 'O contrato do projeto passou')).toBe(true)
    expect(db.eventos(w.id, 10, { tipo: 'contrato.verificado', dado: ['repositorio', dir] })).toHaveLength(5)
  })

  test('subir o nível só no ramo do agente não vale', async () => {
    const dir = projeto('sobe', 0, 12)
    writeFileSync(join(dir, 'broto.json'), JSON.stringify({ ...contrato('true'), confianca: { nivel: 3 } }))
    sh('git commit -qam "sobe o nível"', dir)
    for (let i = 0; i < 5; i++)
      await (ferramenta('verificar_projeto') as NonNullable<ReturnType<typeof ferramenta>>).executa(ctx, {
        pasta: 'sobe',
      })
    expect(await junta('sobe')).toContain('nível 0')
  })

  test('com muitas reversões no principal, não junta', async () => {
    const dir = projeto('reverte', 3, 10)
    for (let i = 0; i < 3; i++)
      sh(`echo r${i} > r${i} && git add -A && git commit -qm "Revert \\"feat: ${i}\\""`, dir)
    sh('git push -q origin main', dir)
    for (let i = 0; i < 5; i++)
      await (ferramenta('verificar_projeto') as NonNullable<ReturnType<typeof ferramenta>>).executa(ctx, {
        pasta: 'reverte',
      })
    expect(await junta('reverte')).toContain('revertidas')
  })

  const juntaPeloApp = (ramo: string) =>
    portaoAntesDoPr(ctx, 'github__merge_pull_request', { owner: 'o', repo: 'r', pullNumber: 1, head: ramo })
  const verifica = (pastaRel: string) =>
    (ferramenta('verificar_projeto') as NonNullable<ReturnType<typeof ferramenta>>).executa(ctx, {
      pasta: pastaRel,
    })

  test('o app não junta sem verificar_projeto do mesmo commit, em qualquer nível', async () => {
    const dir = projeto('app-sem', 3, 12)
    sh('git remote set-url origin https://github.com/o/r.git', dir)
    expect(await juntaPeloApp('main')).toContain('não viu o verificar_projeto')
    await verifica('app-sem')
    // outro commit depois da conferência: a conferência velha não vale
    sh('echo x > novo && git add -A && git commit -qm "feat: novo"', dir)
    expect(await juntaPeloApp('main')).toContain('não viu o verificar_projeto')
  })

  test('o app junta repositório sem broto.json só depois de conferir', async () => {
    const dir = join(pasta, 'app-sem-contrato')
    mkdirSync(dir, { recursive: true })
    sh(
      'git init -q -b main && git config user.email a@b.c && git config user.name a && git remote add origin https://github.com/o/r2.git && git commit -q --allow-empty -m inicio',
      dir,
    )
    const ramo = (r: string) =>
      portaoAntesDoPr(ctx, 'github__merge_pull_request', { owner: 'o', repo: r, head: 'main' })
    expect(await ramo('r2')).toContain('não viu o verificar_projeto')
    await verifica('app-sem-contrato')
    expect(await ramo('r2')).toBeNull()
  })
})
