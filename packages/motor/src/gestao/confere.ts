import type { Banco } from '@broto/db'
import {
  type Conexao,
  type Conversa,
  type Convite,
  type Id,
  type ItemGestao,
  type Maquina,
  type MembroEquipe,
  type Participante,
  type Permissao,
  permissoesDe,
  permissoesDoItem,
  podeNoCanal,
  type Workspace,
} from '@broto/tipos'
import { valida } from '@broto/tipos/cron'

export interface GanchosGestao {
  convidou?: (convite: Convite, ws: Workspace, quem: Id | null) => void
  conexaoMudou?: (conexao: Conexao, ligar: boolean | undefined) => void
  conexaoApagada?: (conexao: Conexao) => void
  maquinaApagada?: (maquina: Maquina) => void
}

export interface Autor {
  tipo: 'pessoa' | 'agente'
  id: Id | null
  emNomeDe: Id | null
  execucaoId?: Id | null
  propostaId?: Id | null
  motivo?: string
}

export function permissoesDaPessoa(db: Banco, ws: Workspace, pessoaId: Id | null): Set<Permissao> {
  if (!pessoaId) return new Set()
  const m = db.membro(ws.id, pessoaId)
  if (!m) return new Set()
  return permissoesDe({
    cargo: m.cargo,
    cargos: m.cargos,
    todos: ws.ajustes.permissoesTodos,
    cargosTime: db.cargosTime(ws.id),
  })
}

export function canalDoWs(db: Banco, ws: Workspace, id: Id): Conversa {
  const c = doWs(db.conversa(id), ws, 'canal')
  if (c.tipo !== 'canal') throw new Error('canal não encontrado')
  return c
}

export function quemEntra(db: Banco, p: Participante): string {
  return p.tipo === 'agente' ? `@${db.agente(p.id)?.nome ?? '?'}` : (db.pessoa(p.id)?.nome ?? '?')
}

export const nomeDe = (db: Banco) => (id: Id) => db.agente(id)?.nome ?? 'agente desconhecido'

const doWs = <T extends { workspaceId: Id }>(x: T | null, ws: Workspace, o: string): T => {
  if (!x || x.workspaceId !== ws.id) throw new Error(`${o} não encontrado`)
  return x
}

export function confereItem(db: Banco, ws: Workspace, item: ItemGestao, pessoaId: Id | null) {
  if (!pessoaId) throw new Error('não há uma pessoa por quem fazer esta mudança; proponha em vez de aplicar')
  const perms = permissoesDaPessoa(db, ws, pessoaId)
  const exige = [...permissoesDoItem(item)]
  if ((item.tipo === 'criar_agente' || item.tipo === 'alterar_agente') && item.dados.acessos?.gestao)
    exige.push('workspace.ajustes')
  const falta = exige.filter((p) => !perms.has(p))
  if (item.tipo === 'alterar_agente' && falta.length === 1 && falta[0] === 'agentes.editar') {
    if (db.agente(item.agenteId)?.responsavelId === pessoaId) falta.length = 0
  }
  if (item.tipo === 'alterar_setor' && falta.length === 1 && falta[0] === 'equipe.organizar') {
    const st = db.setor(item.setorId)
    if (st && (st.responsavelId === pessoaId || st.substitutoId === pessoaId)) falta.length = 0
  }
  if ((item.tipo === 'alterar_canal' || item.tipo === 'apagar_canal') && falta.length) {
    const conv = db.conversa(item.conversaId)
    const m = db.membro(ws.id, pessoaId)
    if (conv && m) {
      const ctxPerm = {
        cargo: m.cargo,
        cargos: m.cargos,
        todos: ws.ajustes.permissoesTodos,
        cargosTime: db.cargosTime(ws.id),
      }
      if (podeNoCanal('gerenciar', pessoaId, ctxPerm, conv.permissoes ?? []).pode) falta.length = 0
    }
  }
  if (falta.length) throw new Error(`quem pediu não tem permissão para isto (${falta.join(', ')})`)
  confereDados(db, ws, item)
  confereQuemPode(db, ws, item, pessoaId, perms)
}

function confereQuemPode(db: Banco, ws: Workspace, item: ItemGestao, pessoaId: Id, perms: Set<Permissao>) {
  const darSo = (novas: Permissao[], antes: Permissao[] = []) => {
    const falta = novas.filter((p) => !antes.includes(p) && !perms.has(p))
    if (falta.length) throw new Error(`quem pediu não pode dar o que não tem (${falta.join(', ')})`)
  }
  if (item.tipo === 'criar_cargo') darSo(item.dados.permissoes ?? [])
  if (item.tipo === 'alterar_cargo' && item.dados.permissoes)
    darSo(item.dados.permissoes, db.cargoTime(item.cargoId)?.permissoes)
  if (item.tipo === 'alterar_pessoa') {
    const alvo = db.membro(ws.id, item.pessoaId) as MembroEquipe
    if (item.dados.cargo !== undefined && item.dados.cargo !== alvo.cargo) {
      if (db.cargo(ws.id, pessoaId) !== 'dono') throw new Error('só quem é dono muda o papel das pessoas')
      if (alvo.cargo === 'dono') throw new Error('o papel de um dono só muda pela tela')
    }
    const novos = (item.dados.cargos ?? []).filter((id) => !alvo.cargos.includes(id))
    for (const id of novos) darSo(db.cargoTime(id)?.permissoes ?? [])
  }
  if (item.tipo === 'remover_pessoa') {
    if (item.pessoaId === pessoaId) throw new Error('para sair do time, use a tela')
    if (db.cargo(ws.id, item.pessoaId) === 'dono') throw new Error('um dono só sai do time pela tela')
  }
}

export function confereDados(db: Banco, ws: Workspace, item: ItemGestao) {
  const membro = (id: Id | null | undefined, o: string) => {
    if (id && !db.membro(ws.id, id)) throw new Error(`${o} não está no time`)
  }
  switch (item.tipo) {
    case 'criar_agente':
    case 'alterar_agente': {
      const d = item.dados
      if (item.tipo === 'alterar_agente') {
        const a = db.agente(item.agenteId)
        if (!a || a.workspaceId !== ws.id || a.arquivado) throw new Error('agente não encontrado')
      }
      if (d.nome) {
        const outro = db.agentePorNome(ws.id, d.nome)
        if (outro && (item.tipo === 'criar_agente' || outro.id !== item.agenteId))
          throw new Error(`já existe um agente chamado ${d.nome}`)
      }
      if (d.setorId && !db.setores(ws.id).some((s) => s.id === d.setorId))
        throw new Error('setor não encontrado')
      membro(d.responsavelId, 'o responsável')
      if (d.maquinaId) doWs(db.maquina(d.maquinaId), ws, 'máquina')
      return
    }
    case 'criar_rotina': {
      const a = db.agente(item.agenteId)
      if (!a || a.workspaceId !== ws.id || a.arquivado) throw new Error('agente não encontrado')
      const erro = valida(item.dados.quando)
      if (erro) throw new Error(`quando: ${erro}`)
      return
    }
    case 'alterar_ajustes':
      return
    case 'convidar_pessoa': {
      if (!emailValido(item.dados.email)) throw new Error('e-mail inválido')
      const ja = db.pessoaPorEmail(item.dados.email)
      if (ja && db.cargo(ws.id, ja.id)) throw new Error(`${ja.nome} já está no time`)
      return
    }
    case 'alterar_pessoa': {
      if (!db.membro(ws.id, item.pessoaId)) throw new Error('essa pessoa não está no time')
      const cargos = new Set(db.cargosTime(ws.id).map((c) => c.id))
      if (item.dados.cargos?.some((id) => !cargos.has(id))) throw new Error('cargo não encontrado')
      const setores = new Set(db.setores(ws.id).map((s) => s.id))
      if (item.dados.setores?.some((id) => !setores.has(id))) throw new Error('setor não encontrado')
      return
    }
    case 'remover_pessoa':
      if (!db.membro(ws.id, item.pessoaId)) throw new Error('essa pessoa não está no time')
      return
    case 'criar_cargo':
    case 'alterar_cargo': {
      const atual = item.tipo === 'alterar_cargo' ? doWs(db.cargoTime(item.cargoId), ws, 'cargo') : null
      const nome = item.dados.nome?.toLowerCase()
      if (nome && db.cargosTime(ws.id).some((c) => c.nome.toLowerCase() === nome && c.id !== atual?.id))
        throw new Error(`já existe o cargo ${item.dados.nome}`)
      return
    }
    case 'apagar_cargo':
      doWs(db.cargoTime(item.cargoId), ws, 'cargo')
      return
    case 'criar_setor':
    case 'alterar_setor': {
      const atual = item.tipo === 'alterar_setor' ? doWs(db.setor(item.setorId), ws, 'setor') : null
      const nome = item.dados.nome?.toLowerCase()
      if (nome && db.setores(ws.id).some((s) => s.nome.toLowerCase() === nome && s.id !== atual?.id))
        throw new Error(`já existe o setor ${item.dados.nome}`)
      membro(item.dados.responsavelId, 'quem lidera')
      membro(item.dados.substitutoId, 'quem cobre')
      return
    }
    case 'apagar_setor':
      doWs(db.setor(item.setorId), ws, 'setor')
      return
    case 'criar_canal':
    case 'alterar_canal': {
      const atual = item.tipo === 'alterar_canal' ? canalDoWs(db, ws, item.conversaId) : null
      const nome = item.dados.nome?.toLowerCase()
      if (nome && db.canais(ws.id).some((c) => c.nome.toLowerCase() === nome && c.id !== atual?.id))
        throw new Error(`já existe o canal #${item.dados.nome}`)
      for (const p of [...(item.dados.entram ?? []), ...(item.dados.saem ?? [])]) {
        if (p.tipo === 'pessoa' ? !db.membro(ws.id, p.id) : db.agente(p.id)?.workspaceId !== ws.id)
          throw new Error('quem entra ou sai do canal não está no time')
      }
      return
    }
    case 'apagar_canal':
      canalDoWs(db, ws, item.conversaId)
      return
    case 'alterar_cofre':
    case 'apagar_cofre': {
      doWs(db.itemCofre(item.itemId), ws, 'item do cofre')
      if (item.tipo === 'alterar_cofre')
        for (const id of item.dados.agentes ?? []) {
          const a = db.agente(id)
          if (!a || a.workspaceId !== ws.id) throw new Error('agente não encontrado')
        }
      return
    }
    case 'alterar_conexao':
    case 'apagar_conexao':
      doWs(db.conexao(item.conexaoId), ws, 'app')
      return
    case 'alterar_maquina':
    case 'apagar_maquina': {
      const m = doWs(db.maquina(item.maquinaId), ws, 'máquina')
      if (item.tipo === 'apagar_maquina' && m.nuvem)
        throw new Error('esta máquina é uma VPS na nuvem; apague pela tela de máquinas')
      return
    }
  }
}

export const so = (o: object, chaves: string[]) =>
  Object.fromEntries(chaves.filter((k) => k in o).map((k) => [k, (o as Record<string, unknown>)[k]]))

export function emailValido(email: string) {
  if (/\s/.test(email)) return false
  const partes = email.split('@')
  if (partes.length !== 2) return false
  const local = partes[0] ?? ''
  const dominio = partes[1] ?? ''
  return local.length > 0 && dominio.slice(1, -1).includes('.')
}
