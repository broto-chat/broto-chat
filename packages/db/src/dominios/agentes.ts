import { ACESSOS_PADRAO, type Agente, type EstadoAgente, type Id } from '@broto/tipos'
import { BaseBanco } from '../base'
import { novoId, paraAgente } from '../linhas'

export class Agentes extends BaseBanco {
  criaAgente(
    workspaceId: Id,
    d: Pick<Agente, 'nome' | 'funcao' | 'cor' | 'instrucoes' | 'provedor' | 'modelo'> &
      Partial<
        Pick<
          Agente,
          | 'expressao'
          | 'esforco'
          | 'acessos'
          | 'responsavelId'
          | 'reserva'
          | 'setorId'
          | 'criadoPor'
          | 'chapeu'
        >
      >,
  ): Agente {
    const id = novoId()
    const agora = Date.now()
    this.roda(
      `INSERT INTO agentes (id, workspace_id, nome, funcao, cor, instrucoes, provedor, modelo, esforco, acessos,
        estado, estado_desde, responsavel_id, criado_em, reserva, expressao, setor_id, criado_por, chapeu)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'parado', ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      workspaceId,
      d.nome.trim(),
      d.funcao.trim(),
      d.cor,
      d.instrucoes,
      d.provedor,
      d.modelo,
      d.esforco ?? 'medio',
      JSON.stringify({ ...ACESSOS_PADRAO, ...d.acessos }),
      agora,
      d.responsavelId ?? null,
      agora,
      d.reserva ? JSON.stringify(d.reserva) : null,
      d.expressao ?? 'neutre',
      d.setorId ?? null,
      d.criadoPor ?? d.responsavelId ?? null,
      d.chapeu ?? 'nenhum',
    )
    return this.agente(id) as Agente
  }

  agente(id: Id): Agente | null {
    const l = this.um('SELECT * FROM agentes WHERE id = ?', id)
    return l ? paraAgente(l) : null
  }

  agentes(workspaceId: Id, incluiArquivados = false): Agente[] {
    return this.todos(
      `SELECT * FROM agentes WHERE workspace_id = ? ${incluiArquivados ? '' : 'AND arquivado = 0'} ORDER BY criado_em`,
      workspaceId,
    ).map(paraAgente)
  }

  agentePorNome(workspaceId: Id, nome: string): Agente | null {
    const l = this.um(
      'SELECT * FROM agentes WHERE workspace_id = ? AND lower(nome) = lower(?) AND arquivado = 0',
      workspaceId,
      nome,
    )
    return l ? paraAgente(l) : null
  }

  atualizaAgente(id: Id, d: Partial<Omit<Agente, 'id' | 'workspaceId' | 'criadoEm'>>): Agente | null {
    const colunas: Record<string, string> = {
      nome: 'nome',
      funcao: 'funcao',
      cor: 'cor',
      expressao: 'expressao',
      chapeu: 'chapeu',
      instrucoes: 'instrucoes',
      provedor: 'provedor',
      modelo: 'modelo',
      esforco: 'esforco',
      reserva: 'reserva',
      acessos: 'acessos',
      sempreAprovado: 'sempre_aprovado',
      autonomia: 'autonomia',
      estado: 'estado',
      estadoDesde: 'estado_desde',
      atividade: 'atividade',
      responsavelId: 'responsavel_id',
      setorId: 'setor_id',
      respondeA: 'responde_a',
      quemFala: 'quem_fala',
      maquinaId: 'maquina_id',
      pausado: 'pausado',
      somenteLocal: 'somente_local',
      modeloReserva: 'modelo_reserva',
      contaIaId: 'conta_ia_id',
      politicaTroca: 'politica_troca',
      limiteMensal: 'limite_mensal',
      limiteExecucoes: 'limite_execucoes',
      sitesLiberados: 'sites_liberados',
      arquivado: 'arquivado',
    }
    const sets: string[] = []
    const vals: unknown[] = []
    for (const [k, v] of Object.entries(d)) {
      const c = colunas[k]
      if (!c || v === undefined) continue
      sets.push(`${c} = ?`)
      vals.push(
        typeof v === 'object' && v !== null ? JSON.stringify(v) : typeof v === 'boolean' ? Number(v) : v,
      )
    }
    if (sets.length) this.roda(`UPDATE agentes SET ${sets.join(', ')} WHERE id = ?`, ...vals, id)
    return this.agente(id)
  }

  defineEstado(id: Id, estado: EstadoAgente, atividade = '') {
    this.roda(
      'UPDATE agentes SET estado = ?, estado_desde = ?, atividade = ? WHERE id = ?',
      estado,
      Date.now(),
      atividade,
      id,
    )
    return this.agente(id)
  }
}
