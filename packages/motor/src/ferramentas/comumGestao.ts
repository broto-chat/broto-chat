import {
  type Agente,
  type CargoBase,
  type DadosCanal,
  descreveItem,
  ITENS_SEM_VOLTA,
  type ItemGestao,
  limpaAjustes,
  limpaDadosAgente,
  limpaDadosCargo,
  limpaDadosCofre,
  limpaDadosPessoa,
  limpaDadosSetor,
  NOME_ALVO,
  NOME_CAMPO,
  type Parte,
  type Participante,
  valorLegivel,
  type Workspace,
} from '@broto/tipos'
import { aplicaItem } from '../gestao/aplica'
import { confereItem } from '../gestao/confere'
import type { Contexto, Ferramenta } from './comum'
export const obj = (props: Record<string, unknown>, obrigatorios: string[] = []) => ({
  type: 'object',
  properties: props,
  required: obrigatorios,
})
export const str = (description: string) => ({ type: 'string', description })
export const txt = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v))

export const wsDe = (ctx: Contexto) => ctx.db.workspace(ctx.agente.workspaceId) as Workspace
export const emNomeDe = (ctx: Contexto) => ctx.execucao.pessoaId ?? ctx.agente.responsavelId

export function achaAgente(ctx: Contexto, nome: string): Agente {
  const a = ctx.db.agentePorNome(ctx.agente.workspaceId, nome.replace(/^@/, '').trim())
  if (!a || a.arquivado) {
    const nomes = ctx.db
      .agentes(ctx.agente.workspaceId)
      .map((x) => x.nome)
      .join(', ')
    throw new Error(`não há agente "${nome}". Agentes: ${nomes}`)
  }
  return a
}

function resolveSetor(ctx: Contexto, d: Record<string, unknown>) {
  if (!('setor' in d)) return d
  const { setor, ...resto } = d
  if (setor === null || setor === '') return { ...resto, setorId: null }
  const s = ctx.db
    .setores(ctx.agente.workspaceId)
    .find((x) => x.nome.toLowerCase() === txt(setor).toLowerCase())
  if (!s) throw new Error(`não há setor "${txt(setor)}"`)
  return { ...resto, setorId: s.id }
}

export const igual = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

function achaPessoa(ctx: Contexto, ref: string) {
  const todas = ctx.db.membros(ctx.agente.workspaceId)
  const p = todas.find((x) => igual(x.email, ref) || igual(x.nome, ref.replace(/^@/, '')))
  if (!p) throw new Error(`não há "${ref}" no time. Pessoas: ${todas.map((x) => x.nome).join(', ')}`)
  return p
}

function acha<T extends { nome: string }>(lista: T[], ref: string, o: string): T {
  const x = lista.find((i) => igual(i.nome, ref))
  if (!x) throw new Error(`não há ${o} "${ref}". Existem: ${lista.map((i) => i.nome).join(', ') || 'nenhum'}`)
  return x
}

const achaCargo = (ctx: Contexto, ref: string) =>
  acha(ctx.db.cargosTime(ctx.agente.workspaceId), ref, 'cargo')
const achaSetorPorNome = (ctx: Contexto, ref: string) =>
  acha(ctx.db.setores(ctx.agente.workspaceId), ref, 'setor')
const achaCofre = (ctx: Contexto, ref: string) =>
  acha(ctx.db.cofre(ctx.agente.workspaceId), ref, 'item no cofre')
const achaApp = (ctx: Contexto, ref: string) => {
  const lista = ctx.db.conexoes(ctx.agente.workspaceId)
  return lista.find((c) => igual(c.slug, ref)) ?? acha(lista, ref, 'app')
}
export const nomeCanal = (v: unknown) =>
  txt(v).trim().replace(/^#/, '').toLowerCase().replace(/\s+/g, '-').slice(0, 60)

function achaCanal(ctx: Contexto, ref: string) {
  const nome = nomeCanal(ref)
  const todos = ctx.db.canais(ctx.agente.workspaceId)
  const c = todos.find((x) => x.nome.toLowerCase() === nome)
  if (!c)
    throw new Error(`não há canal "${ref}". Canais: ${todos.map((x) => `#${x.nome}`).join(', ') || 'nenhum'}`)
  return c
}

function achaMembro(ctx: Contexto, ref: string): Participante {
  const r = ref.trim()
  if (r.startsWith('@')) return { tipo: 'agente', id: achaAgente(ctx, r).id }
  const pessoa = ctx.db.membros(ctx.agente.workspaceId).find((x) => igual(x.email, r) || igual(x.nome, r))
  if (pessoa) return { tipo: 'pessoa', id: pessoa.id }
  return { tipo: 'agente', id: achaAgente(ctx, r).id }
}

const achaMaquina = (ctx: Contexto, ref: string) =>
  acha(ctx.db.maquinas(ctx.agente.workspaceId), ref, 'máquina')

const lista = (v: unknown): string[] =>
  (Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : [])
    .map(txt)
    .map((x) => x.trim())
    .filter(Boolean)

function resolvePessoas(ctx: Contexto, d: Record<string, unknown>, mapa: Record<string, string>) {
  const r = { ...d }
  for (const [de, para] of Object.entries(mapa)) {
    if (!(de in r)) continue
    const v = r[de]
    delete r[de]
    r[para] = v === null || v === '' ? null : achaPessoa(ctx, txt(v)).id
  }
  return r
}

function resolveModo(d: Record<string, unknown>) {
  if (!('modo_autonomia' in d)) return d
  const { modo_autonomia, ...resto } = d
  return { ...resto, autonomia: { ...((resto.autonomia as object) ?? {}), modo: modo_autonomia || null } }
}

function acessosValendo(ctx: Contexto, item: ItemGestao, alvoId: string | null) {
  if (item.tipo !== 'criar_agente' && item.tipo !== 'alterar_agente') return ''
  const a = alvoId ? ctx.db.agente(alvoId) : null
  if (!a) return ''
  const grupos =
    item.tipo === 'criar_agente' ? ['comandos', 'arquivos'] : Object.keys(item.dados.acessos ?? {})
  if (!grupos.length) return ''
  return ` Acessos de ${a.nome} agora: ${grupos.map((g) => `${g} ${a.acessos[g] ?? 'nenhum'}`).join(', ')}.`
}

export function aplica(ctx: Contexto, item: ItemGestao, motivo: string): string {
  if (ITENS_SEM_VOLTA.includes(item.tipo))
    throw new Error(
      'isto apaga algo sem volta; não faço direto. Use propor_mudancas para uma pessoa aplicar pelo botão',
    )
  const ws = wsDe(ctx)
  const pessoa = emNomeDe(ctx)
  confereItem(ctx.db, ws, item, pessoa)
  const m = aplicaItem(
    ctx.db,
    ws,
    item,
    { tipo: 'agente', id: ctx.agente.id, emNomeDe: pessoa, execucaoId: ctx.execucao.id, motivo },
    ctx.avisa,
    ctx.ganchos ?? {},
  )
  const chaves = Object.keys(m.depois)
  const linha = (o: Record<string, unknown> | null) =>
    !o
      ? '—'
      : chaves.length === 1
        ? valorLegivel(o[chaves[0] as string])
        : chaves.map((k) => `${NOME_CAMPO[k] ?? k}: ${valorLegivel(o[k])}`).join('\n')
  const alvo = `${NOME_ALVO[m.alvoTipo].replace(/^(o|a) /, '').replace(/ para$/, '')} ${m.alvoNome}`.trim()
  const parte: Parte = {
    tipo: 'mudanca',
    titulo:
      m.acao === 'criar'
        ? alvo
        : m.acao === 'apagar'
          ? alvo
          : `${chaves.map((k) => NOME_CAMPO[k] ?? k).join(', ')} ${m.alvoTipo === 'workspace' ? 'do workspace' : `de ${m.alvoNome}`}`,
    antes: m.acao === 'criar' ? '—' : m.acao === 'apagar' ? m.alvoNome : linha(m.antes),
    depois: m.acao === 'criar' ? alvo : m.acao === 'apagar' ? '—' : linha(m.depois),
    motivo,
    mudancaId: m.id,
    acao: m.acao === 'desfazer' ? 'alterar' : m.acao,
  }
  ctx.partes.push(parte)
  return `Mudança aplicada: ${descreveItem(item, (id) => ctx.db.agente(id)?.nome ?? '?')}.${acessosValendo(ctx, item, m.alvoId)} Fica no histórico de mudanças e dá para desfazer.`
}

export function itemDe(ctx: Contexto, bruto: Record<string, unknown>): ItemGestao {
  const tipo = txt(bruto.tipo)
  const cru = (bruto.dados ?? bruto.mudancas ?? {}) as Record<string, unknown>
  const outro = itemNovo(ctx, tipo, bruto, cru)
  if (outro) return outro
  const dados = resolveMaquina(ctx, resolveModo(resolveSetor(ctx, cru)))
  if (tipo === 'criar_agente') {
    const d = limpaDadosAgente(dados)
    if (!d.nome) throw new Error('criar_agente: diga o nome')
    return { tipo, dados: { ...d, nome: d.nome } }
  }
  if (tipo === 'alterar_agente') {
    const a = achaAgente(ctx, txt(bruto.agente))
    const d = limpaDadosAgente(dados)
    if (!Object.keys(d).length) throw new Error('alterar_agente: diga o que mudar')
    return { tipo, agenteId: a.id, dados: d }
  }
  if (tipo === 'alterar_ajustes') {
    const d = limpaAjustes(dados)
    if (!Object.keys(d).length) throw new Error('alterar_ajustes: diga o que mudar')
    return { tipo, dados: d }
  }
  if (tipo === 'criar_rotina') {
    const a = achaAgente(ctx, txt(bruto.agente))
    const nome = txt(dados.nome).trim()
    const quando = txt(dados.quando).trim()
    const instrucao = txt(dados.instrucao).trim()
    if (!nome || !quando || !instrucao) throw new Error('criar_rotina: nome, quando (cron) e instrucao')
    return { tipo, agenteId: a.id, dados: { nome, quando, instrucao } }
  }
  throw new Error(`tipo: um de ${TIPOS.join(', ')}`)
}

const TIPOS: ItemGestao['tipo'][] = [
  'criar_agente',
  'alterar_agente',
  'alterar_ajustes',
  'criar_rotina',
  'convidar_pessoa',
  'alterar_pessoa',
  'remover_pessoa',
  'criar_cargo',
  'alterar_cargo',
  'apagar_cargo',
  'criar_setor',
  'alterar_setor',
  'apagar_setor',
  'alterar_cofre',
  'apagar_cofre',
  'alterar_conexao',
  'apagar_conexao',
  'alterar_maquina',
  'apagar_maquina',
  'criar_canal',
  'alterar_canal',
  'apagar_canal',
]

function resolveMaquina(ctx: Contexto, d: Record<string, unknown>) {
  if (!('maquina' in d)) return d
  const { maquina, ...resto } = d
  return {
    ...resto,
    maquinaId: maquina === null || maquina === '' ? null : achaMaquina(ctx, txt(maquina)).id,
  }
}

function itemNovo(
  ctx: Contexto,
  tipo: string,
  bruto: Record<string, unknown>,
  d: Record<string, unknown>,
): ItemGestao | null {
  const ref = (campo: string) => {
    const v = txt(bruto[campo] ?? d[campo]).trim()
    if (!v) throw new Error(`${tipo}: diga ${campo}`)
    return v
  }
  const semVazio = <T extends object>(x: T, o: string): T => {
    if (!Object.keys(x).length) throw new Error(`${o}: diga o que mudar`)
    return x
  }
  const nomesCargos = (v: unknown) => lista(v).map((n) => achaCargo(ctx, n).id)
  const nomesSetores = (v: unknown) => lista(v).map((n) => achaSetorPorNome(ctx, n).id)
  switch (tipo) {
    case 'convidar_pessoa': {
      const email = ref('email').toLowerCase()
      const cargo = (txt(d.cargo ?? bruto.cargo) || 'membro') as CargoBase
      if (cargo !== 'admin' && cargo !== 'membro') throw new Error('papel do convite: admin ou membro')
      return { tipo, dados: { email, cargo } }
    }
    case 'alterar_pessoa': {
      const p = achaPessoa(ctx, ref('pessoa'))
      const { pessoa: _, papel, ...resto } = d
      const dados = limpaDadosPessoa({
        ...resto,
        ...(papel !== undefined ? { cargo: papel } : {}),
        ...('cargos' in resto ? { cargos: nomesCargos(resto.cargos) } : {}),
        ...('setores' in resto ? { setores: nomesSetores(resto.setores) } : {}),
      })
      return { tipo, pessoaId: p.id, alvo: p.nome, dados: semVazio(dados, tipo) }
    }
    case 'remover_pessoa': {
      const p = achaPessoa(ctx, ref('pessoa'))
      return { tipo, pessoaId: p.id, alvo: p.nome }
    }
    case 'criar_cargo': {
      const dados = limpaDadosCargo(d)
      if (!dados.nome) throw new Error('criar_cargo: diga o nome')
      return { tipo, dados: { ...dados, nome: dados.nome } }
    }
    case 'alterar_cargo':
    case 'apagar_cargo': {
      const c = achaCargo(ctx, ref('cargo'))
      if (tipo === 'apagar_cargo') return { tipo, cargoId: c.id, alvo: c.nome }
      const { cargo: _, ...resto } = d
      return { tipo, cargoId: c.id, alvo: c.nome, dados: semVazio(limpaDadosCargo(resto), tipo) }
    }
    case 'criar_setor':
    case 'alterar_setor':
    case 'apagar_setor': {
      const st = tipo === 'criar_setor' ? null : achaSetorPorNome(ctx, ref('setor'))
      if (tipo === 'apagar_setor' && st) return { tipo, setorId: st.id, alvo: st.nome }
      const { setor: _, ...resto } = d
      const dados = limpaDadosSetor(
        resolveModo(resolvePessoas(ctx, resto, { lider: 'responsavelId', substituto: 'substitutoId' })),
      )
      if (tipo === 'criar_setor') {
        if (!dados.nome) throw new Error('criar_setor: diga o nome')
        return { tipo, dados: { ...dados, nome: dados.nome } }
      }
      const s = st as NonNullable<typeof st>
      return { tipo: 'alterar_setor', setorId: s.id, alvo: s.nome, dados: semVazio(dados, tipo) }
    }
    case 'alterar_cofre':
    case 'apagar_cofre': {
      const it = achaCofre(ctx, ref('item'))
      if (tipo === 'apagar_cofre') return { tipo, itemId: it.id, alvo: it.nome }
      const { item: _, agentes, validade, ...resto } = d
      const dados = limpaDadosCofre({
        ...resto,
        ...(agentes !== undefined
          ? {
              agentes:
                agentes === null || txt(agentes) === 'todos'
                  ? null
                  : lista(agentes).map((n) => achaAgente(ctx, n).id),
            }
          : {}),
        ...(validade !== undefined
          ? { expiraEm: validade === null || validade === '' ? null : dataDe(txt(validade)) }
          : {}),
      })
      return { tipo, itemId: it.id, alvo: it.nome, dados: semVazio(dados, tipo) }
    }
    case 'alterar_conexao':
    case 'apagar_conexao': {
      const c = achaApp(ctx, ref('app'))
      if (tipo === 'apagar_conexao') return { tipo, conexaoId: c.id, alvo: c.nome }
      const dados: { nome?: string; ligada?: boolean } = {}
      if (d.nome !== undefined) {
        const n = txt(d.nome).trim().slice(0, 60)
        if (!n) throw new Error('nome vazio')
        dados.nome = n
      }
      if (d.ligada !== undefined) dados.ligada = Boolean(d.ligada)
      for (const k of Object.keys(d))
        if (!['app', 'nome', 'ligada'].includes(k))
          throw new Error('de um app só mudam o nome e ligar/desligar; endereço e token só pela tela')
      return { tipo, conexaoId: c.id, alvo: c.nome, dados: semVazio(dados, tipo) }
    }
    case 'criar_canal':
    case 'alterar_canal': {
      const dados: DadosCanal = {}
      const v = (k: string) => d[k] ?? bruto[k]
      if (v('nome') !== undefined && txt(v('nome')).trim()) dados.nome = nomeCanal(v('nome'))
      const tema = v('tema') ?? v('descricao')
      if (tema !== undefined) dados.descricao = txt(tema).trim().slice(0, 300)
      if (v('entram') !== undefined) dados.entram = lista(v('entram')).map((n) => achaMembro(ctx, n))
      if (v('saem') !== undefined) dados.saem = lista(v('saem')).map((n) => achaMembro(ctx, n))
      if (tipo === 'criar_canal') {
        if (!dados.nome) throw new Error('criar_canal: diga o nome')
        if (dados.saem) throw new Error('criar_canal: não há quem tirar num canal novo')
        return { tipo, dados: { ...dados, nome: dados.nome } }
      }
      const c = achaCanal(ctx, ref('canal'))
      semVazio(dados, 'alterar_canal')
      return { tipo, conversaId: c.id, alvo: c.nome, dados }
    }
    case 'apagar_canal': {
      const c = achaCanal(ctx, ref('canal'))
      return { tipo, conversaId: c.id, alvo: c.nome }
    }
    case 'alterar_maquina':
    case 'apagar_maquina': {
      const mq = achaMaquina(ctx, ref('maquina'))
      if (tipo === 'apagar_maquina') return { tipo, maquinaId: mq.id, alvo: mq.nome }
      const nome = txt(d.nome).trim().slice(0, 60)
      if (!nome) throw new Error('alterar_maquina: diga o nome novo')
      return { tipo, maquinaId: mq.id, alvo: mq.nome, dados: { nome } }
    }
  }
  return null
}

function dataDe(v: string): number {
  const t = Date.parse(v)
  if (Number.isNaN(t)) throw new Error('validade: uma data como 2027-03-31')
  return t
}

export const CAMPOS_TEXTO =
  'Campos: nome, funcao, instrucoes (o texto inteiro, não um trecho), cor, provedor (anthropic, openai, ollama, claude-code, codex, demo), modelo, esforco (baixo, medio, alto), setor (nome; null tira), maquina (nome; null tira), responsavelId, acessos ({grupo: nenhum|ler|escrever}; quem programa ou testa precisa de comandos: escrever para clonar, instalar e rodar testes, e o broto já liga isso pela função quando você não disser), modo_autonomia (tudo, escrita, arriscado, automatico, autonomo; null herda), pausado, limiteMensal (US$ ou null).'

export function gerir(
  nome: string,
  descricao: string,
  props: Record<string, unknown>,
  monta: (a: Record<string, unknown>) => Record<string, unknown>,
  titulo: (a: Record<string, unknown>) => string,
): Ferramenta {
  return {
    nome,
    grupo: 'gestao',
    nivel: 'escrever',
    categoria: 'gestao',
    descricao,
    parametros: obj({ ...props, motivo: str('por que (vai para o histórico)') }, ['acao', 'motivo']),
    risco: () => 'alto',
    titulo,
    async executa(ctx, a) {
      return aplica(ctx, itemDe(ctx, monta(a)), txt(a.motivo))
    },
  }
}

export const acaoEm = (a: Record<string, unknown>, mapa: Record<string, string>) => {
  const t = mapa[txt(a.acao)]
  if (!t) throw new Error(`acao: uma de ${Object.keys(mapa).join(', ')}`)
  return t
}

export const SEM_VOLTA =
  ' Apagar não tem volta: não faço direto; mande em propor_mudancas para uma pessoa aplicar pelo botão.'

export function propoe(ctx: Contexto, titulo: string, porque: string, itens: ItemGestao[]) {
  const p = ctx.db.criaProposta({
    workspaceId: ctx.agente.workspaceId,
    agenteId: ctx.agente.id,
    execucaoId: ctx.execucao.id,
    conversaId: ctx.execucao.conversaId,
    titulo: titulo.trim() || 'Proposta',
    porque,
    itens,
  })
  ctx.avisa({ tipo: 'proposta', proposta: p })
  ctx.partes.push({ tipo: 'proposta', propostaId: p.id })
  ctx.db.registra({
    workspaceId: p.workspaceId,
    tipo: 'gestao.proposta',
    atorTipo: 'agente',
    atorId: ctx.agente.id,
    resumo: `${ctx.agente.nome} propôs: ${p.titulo} (${itens.length} ${itens.length === 1 ? 'mudança' : 'mudanças'})`,
    dados: { propostaId: p.id },
  })
  return `Proposta criada com ${itens.length} ${itens.length === 1 ? 'mudança' : 'mudanças'}. Ela aparece na conversa para uma pessoa aplicar ou recusar.`
}
