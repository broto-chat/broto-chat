import type { Banco } from '@broto/db'
import { TabelaZeladoria } from '@broto/db/zeladoria'
import {
  type AchadoZeladoria,
  type Agente,
  type DecisaoZeladoria,
  GRUPO_ZELADORIA,
  type Id,
  OPCOES_ZELADORIA,
  sugereNomes,
  type Tarefa,
  type Workspace,
  ZELADORIA_PADRAO,
} from '@broto/tipos'
import {
  ADIAMENTO_MS,
  type CopiaNaPasta,
  comandoGuardarERemover,
  comandoRemover,
  destinoDaCopia,
  FOLGA_CONTINUAR_MS,
  leCopias,
  PRAZO_DO_AGENTE_MS,
  pedidoAoZelador,
  prefixoDaCopia,
  problemaDaTarefa,
  ROTEIRO_COPIAS,
  recadoCopia,
  recadoTarefa,
  ZELAR_A_CADA_MS,
} from './zeladoria'

type NovoEvento = Parameters<Banco['criaEvento']>[0]

export interface DepsZeladoria {
  db: Banco
  recebe: (d: NovoEvento) => unknown
  direta: (workspaceId: Id, pessoaId: Id, agente: Agente) => { id: Id }
  roda: (agente: Agente, comando: string) => Promise<{ codigo: number; saida: string } | null>
  agora?: () => number
}

export interface ResumoZeladoria {
  removidas: string[]
  guardadas: string[]
  cutucados: number
  perguntados: number
  resolvidos: number
}

const NOME_DO_ZELADOR = 'Zeca'

const INSTRUCOES_ZELADOR =
  'Você cuida da organização do time. A zeladoria do broto limpa sozinha o que não perde nada e te chama quando uma pessoa precisa decidir se um trabalho parado continua, para ou fica para depois. ' +
  'Pergunte exatamente como o pedido manda, com perguntar, e aplique a resposta com decidir_zeladoria. Não decida no lugar da pessoa e não faça outro trabalho.'

export class Zeladoria {
  private ultima = new Map<Id, number>()
  private rodando = false
  private readonly achados: TabelaZeladoria

  constructor(private d: DepsZeladoria) {
    this.achados = new TabelaZeladoria(d.db)
  }

  private get agora() {
    return (this.d.agora ?? Date.now)()
  }

  async volta() {
    if (this.rodando) return
    this.rodando = true
    try {
      for (const ws of this.d.db.todosWorkspaces()) {
        const t = this.agora
        if (t - (this.ultima.get(ws.id) ?? 0) < ZELAR_A_CADA_MS) continue
        this.ultima.set(ws.id, t)
        await this.zela(ws.id)
      }
    } finally {
      this.rodando = false
    }
  }

  async zela(workspaceId: Id): Promise<ResumoZeladoria | null> {
    const ws = this.d.db.workspace(workspaceId)
    if (!ws) return null
    const ajustes = ws.ajustes.zeladoria ?? ZELADORIA_PADRAO
    if (!ajustes.ligada) return null
    const zelador = this.garanteZelador(ws)
    if (zelador === 'desligada') return null
    const r: ResumoZeladoria = { removidas: [], guardadas: [], cutucados: 0, perguntados: 0, resolvidos: 0 }
    this.zelaTarefas(ws, zelador, r)
    for (const agente of this.d.db.agentes(ws.id)) {
      if ((agente.acessos.comandos ?? 'nenhum') === 'nenhum') continue
      await this.zelaCopias(ws, agente, zelador, r)
    }
    if (r.removidas.length || r.guardadas.length)
      this.d.db.registra({
        workspaceId: ws.id,
        tipo: 'zeladoria.limpeza',
        atorTipo: 'sistema',
        atorId: null,
        resumo: `A zeladoria limpou ${r.removidas.length + r.guardadas.length} cópia(s) de trabalho`,
        dados: { removidas: r.removidas, guardadas: r.guardadas },
      })
    return r
  }

  private garanteZelador(ws: Workspace): Agente | null | 'desligada' {
    const ajustes = ws.ajustes.zeladoria ?? ZELADORIA_PADRAO
    if (ajustes.agenteId) {
      const a = this.d.db.agente(ajustes.agenteId)
      if (a && !a.arquivado) return a
      if (a?.arquivado) {
        this.d.db.atualizaWorkspace(ws.id, { ajustes: { zeladoria: { ligada: false, agenteId: null } } })
        return 'desligada'
      }
    }
    const principal = ws.ajustes.principalId ? this.d.db.agente(ws.ajustes.principalId) : null
    const responsavel =
      principal?.responsavelId ?? this.d.db.membros(ws.id).find((m) => m.cargo === 'dono')?.id
    if (!principal || !responsavel) return null
    const usados = this.d.db.agentes(ws.id, true).map((a) => a.nome)
    const nome = usados.some((u) => u.toLowerCase() === NOME_DO_ZELADOR.toLowerCase())
      ? (sugereNomes(usados, 1)[0] ?? null)
      : NOME_DO_ZELADOR
    if (!nome) return null
    const zelador = this.d.db.criaAgente(ws.id, {
      nome,
      funcao: 'Zeladoria',
      cor: 'turquoise',
      instrucoes: INSTRUCOES_ZELADOR,
      provedor: principal.provedor,
      modelo: principal.modelo,
      esforco: 'baixo',
      responsavelId: responsavel,
      acessos: {
        conversas: 'escrever',
        tarefas: 'escrever',
        arquivos: 'nenhum',
        web: 'nenhum',
        computador: 'nenhum',
        memoria: 'nenhum',
        cofre: 'nenhum',
        wiki: 'nenhum',
        [GRUPO_ZELADORIA]: 'escrever',
      },
    })
    this.d.db.atualizaWorkspace(ws.id, { ajustes: { zeladoria: { ligada: true, agenteId: zelador.id } } })
    this.d.db.registra({
      workspaceId: ws.id,
      tipo: 'zeladoria.zelador',
      atorTipo: 'sistema',
      atorId: null,
      resumo: `${nome} entrou no time para cuidar da organização`,
      dados: { agenteId: zelador.id },
    })
    return zelador
  }

  private zelaTarefas(ws: Workspace, zelador: Agente | null, r: ResumoZeladoria) {
    const t0 = this.agora
    for (const t of this.d.db.tarefas(ws.id)) {
      const chave = `tarefa:${t.id}`
      const problema = problemaDaTarefa(t, this.achados.execucoesDaTarefa(t.id), t0)
      const antes = this.achados.porChave(ws.id, chave)
      if (!problema) {
        if (antes && antes.estado !== 'resolvido') {
          this.achados.muda(antes.id, { estado: 'resolvido' })
          r.resolvidos++
        }
        continue
      }
      const achado =
        antes && antes.estado !== 'resolvido'
          ? antes
          : this.achados.abre({
              workspaceId: ws.id,
              tipo: problema.tipo,
              chave,
              tarefaId: t.id,
              agenteId: t.agenteId,
              pasta: null,
              motivo: problema.motivo,
            })
      const agente = t.agenteId ? this.d.db.agente(t.agenteId) : null
      this.avanca(achado, problema.motivo, zelador, r, {
        cutuca:
          problema.tipo === 'tarefa_parada' && agente && !agente.pausado && !agente.arquivado
            ? () =>
                this.d.recebe({
                  workspaceId: ws.id,
                  agenteId: agente.id,
                  tipo: 'tarefa',
                  chave: `zeladoria:${achado.id}:${t0}`,
                  tarefaId: t.id,
                  conversaId: t.conversaId,
                  pessoaId: t.criadaPor,
                  texto: recadoTarefa(t, problema.motivo),
                  titulo: t.titulo.slice(0, 80),
                })
            : null,
        pessoa: () => t.criadaPor ?? agente?.responsavelId ?? zelador?.responsavelId ?? null,
        pergunta: `A tarefa #${t.numero} (${t.titulo.slice(0, 80)}) ${problema.motivo}. O que faço com ela?`,
      })
    }
  }

  private async zelaCopias(ws: Workspace, agente: Agente, zelador: Agente | null, r: ResumoZeladoria) {
    const lista = await this.d.roda(agente, ROTEIRO_COPIAS).catch(() => null)
    if (!lista || lista.codigo !== 0) return
    const copias = leCopias(lista.saida)
    const vistas = new Set(copias.map((c) => `copia:${agente.id}:${c.pasta}`))
    for (const a of this.achados.abertos(ws.id))
      if (a.tipo === 'copia_pendente' && a.agenteId === agente.id && !vistas.has(a.chave)) {
        this.achados.muda(a.id, { estado: 'resolvido' })
        r.resolvidos++
      }
    const t0 = this.agora
    for (const c of copias) {
      const chave = `copia:${agente.id}:${c.pasta}`
      const exec = this.achados.execucaoPorPrefixo(agente.id, prefixoDaCopia(c.pasta))
      const tarefa = exec?.tarefaId ? this.d.db.tarefa(exec.tarefaId) : null
      const antes = this.achados.porChave(ws.id, chave)
      const destino = destinoDaCopia(c, exec, tarefa, t0)
      const descontinuada =
        (antes?.decisao === 'descontinuar' && antes.estado !== 'resolvido') ||
        (tarefa ? this.achados.porChave(ws.id, `tarefa:${tarefa.id}`)?.decisao === 'descontinuar' : false)
      if (destino !== 'manter' && descontinuada && c.git) {
        if (await this.limpa(agente, c, true)) {
          r.guardadas.push(c.pasta)
          if (antes) this.achados.muda(antes.id, { estado: 'resolvido' })
        }
        continue
      }
      if (destino === 'remover') {
        if (await this.limpa(agente, c, false)) {
          r.removidas.push(c.pasta)
          if (antes && antes.estado !== 'resolvido') this.achados.muda(antes.id, { estado: 'resolvido' })
        }
        continue
      }
      if (destino === 'manter') {
        if (antes && antes.estado !== 'resolvido') {
          this.achados.muda(antes.id, { estado: 'resolvido' })
          r.resolvidos++
        }
        continue
      }
      const motivo = recadoCopia(c).split('\n')[0] as string
      const achado =
        antes && antes.estado !== 'resolvido'
          ? antes
          : this.achados.abre({
              workspaceId: ws.id,
              tipo: 'copia_pendente',
              chave,
              tarefaId: tarefa?.id ?? null,
              agenteId: agente.id,
              pasta: c.pasta,
              motivo,
            })
      this.avanca(achado, motivo, zelador, r, {
        cutuca:
          !agente.pausado && !agente.arquivado
            ? () =>
                this.d.recebe({
                  workspaceId: ws.id,
                  agenteId: agente.id,
                  tipo: 'rotina',
                  chave: `zeladoria:${achado.id}:${t0}`,
                  texto: recadoCopia(c),
                  titulo: `Zeladoria: ${c.pasta}`.slice(0, 80),
                })
            : null,
        pessoa: () => agente.responsavelId ?? zelador?.responsavelId ?? null,
        pergunta: `A cópia ${c.pasta} de ${agente.nome} tem trabalho não salvo de um trabalho que acabou${
          tarefa ? ` (tarefa #${tarefa.numero})` : ''
        }. Continuar pede para ${agente.nome} salvar; descontinuar guarda tudo num commit no ramo local e tira a pasta. O que faço?`,
      })
    }
  }

  private async limpa(agente: Agente, c: CopiaNaPasta, guardar: boolean) {
    const r = await this.d
      .roda(agente, guardar ? comandoGuardarERemover(c.pasta) : comandoRemover(c.pasta))
      .catch(() => null)
    return r?.codigo === 0
  }

  private avanca(
    a: AchadoZeladoria,
    motivo: string,
    zelador: Agente | null,
    r: ResumoZeladoria,
    como: { cutuca: (() => void) | null; pessoa: () => Id | null; pergunta: string },
  ) {
    const t0 = this.agora
    let estado = a.estado
    if (estado === 'adiado' || estado === 'cutucado') {
      if ((a.ate ?? 0) > t0) return
      estado = a.estado === 'adiado' ? 'aberto' : 'perguntado'
      if (estado === 'perguntado') return void this.pergunta(a, motivo, zelador, como, r)
    }
    if (estado !== 'aberto') return
    if (a.tipo !== 'tarefa_esquecida' && como.cutuca) {
      como.cutuca()
      this.achados.muda(a.id, { estado: 'cutucado', motivo, ate: t0 + PRAZO_DO_AGENTE_MS })
      r.cutucados++
      return
    }
    this.pergunta(a, motivo, zelador, como, r)
  }

  private pergunta(
    a: AchadoZeladoria,
    motivo: string,
    zelador: Agente | null,
    como: { pessoa: () => Id | null; pergunta: string },
    r: ResumoZeladoria,
  ) {
    if (!zelador || zelador.pausado) return
    const membros = new Set(this.d.db.membros(a.workspaceId).map((m) => m.id))
    const pessoa = [como.pessoa(), zelador.responsavelId].find((p): p is Id => Boolean(p && membros.has(p)))
    if (!pessoa) return
    const conversa = this.d.direta(a.workspaceId, pessoa, zelador)
    this.d.recebe({
      workspaceId: a.workspaceId,
      agenteId: zelador.id,
      tipo: 'rotina',
      chave: `zeladoria:${a.id}:pergunta:${this.agora}`,
      conversaId: conversa.id,
      pessoaId: pessoa,
      texto: pedidoAoZelador(a.id, como.pergunta, OPCOES_ZELADORIA),
      titulo: 'Zeladoria',
    })
    this.achados.muda(a.id, { estado: 'perguntado', motivo, pergunta: como.pergunta, ate: null })
    r.perguntados++
  }
}

export function aplicaDecisao(
  d: Pick<DepsZeladoria, 'db' | 'recebe'> & { agora?: number },
  a: AchadoZeladoria,
  decisao: DecisaoZeladoria,
  quem: { pessoaId: Id | null; agenteId: Id },
): string {
  const t0 = d.agora ?? Date.now()
  const achados = new TabelaZeladoria(d.db)
  const tarefa: Tarefa | null = a.tarefaId ? d.db.tarefa(a.tarefaId) : null
  const agente = a.agenteId ? d.db.agente(a.agenteId) : null
  const nomePessoa = quem.pessoaId ? (d.db.pessoa(quem.pessoaId)?.nome ?? 'uma pessoa') : 'uma pessoa'
  d.db.registra({
    workspaceId: a.workspaceId,
    tipo: 'zeladoria.decisao',
    atorTipo: 'agente',
    atorId: quem.agenteId,
    resumo: `${nomePessoa} decidiu ${decisao === 'depois' ? 'deixar para depois' : decisao}: ${a.motivo.slice(0, 120)}`,
    dados: { achadoId: a.id, decisao, pessoaId: quem.pessoaId },
  })
  if (decisao === 'depois') {
    achados.muda(a.id, { estado: 'adiado', decisao, ate: t0 + ADIAMENTO_MS })
    return 'Fica para depois: a zeladoria não volta a perguntar nas próximas 2 semanas.'
  }
  if (decisao === 'continuar') {
    achados.muda(a.id, { estado: 'cutucado', decisao, ate: t0 + FOLGA_CONTINUAR_MS })
    if (agente && !agente.arquivado)
      d.recebe({
        workspaceId: a.workspaceId,
        agenteId: agente.id,
        tipo: a.tipo === 'copia_pendente' ? 'rotina' : 'tarefa',
        chave: `zeladoria:${a.id}:continuar:${t0}`,
        tarefaId: a.tipo === 'copia_pendente' ? null : (tarefa?.id ?? null),
        conversaId: a.tipo === 'copia_pendente' ? null : (tarefa?.conversaId ?? null),
        pessoaId: quem.pessoaId,
        texto:
          a.tipo === 'copia_pendente'
            ? `${nomePessoa} quer que você salve o trabalho da cópia ${a.pasta}: faça commit e push (ou abra o PR) e depois remova a cópia com remover_copia.`
            : `${nomePessoa} quer que você continue a tarefa #${tarefa?.numero ?? '?'} (${tarefa?.titulo ?? ''}). Retome de onde parou e termine.`,
        titulo: (tarefa?.titulo ?? `Zeladoria: ${a.pasta ?? ''}`).slice(0, 80),
      })
    return agente ? `${agente.nome} recebeu o pedido para continuar.` : 'Marcado para continuar.'
  }
  if (tarefa) {
    d.db.atualizaTarefa(tarefa.id, { arquivada: true })
    d.db.comentaTarefa(tarefa.id, {
      autorTipo: 'agente',
      autorId: quem.agenteId,
      texto: `Descontinuada por decisão de ${nomePessoa}. As cópias de trabalho dela são guardadas num commit no ramo local e saem da pasta.`,
    })
  }
  if (a.tipo === 'copia_pendente') {
    achados.muda(a.id, { estado: 'perguntado', decisao })
    return `A cópia ${a.pasta} será guardada num commit no ramo local e removida na próxima passada da zeladoria.`
  }
  achados.muda(a.id, { estado: 'resolvido', decisao })
  return tarefa ? `Tarefa #${tarefa.numero} descontinuada e tirada do quadro.` : 'Descontinuado.'
}
