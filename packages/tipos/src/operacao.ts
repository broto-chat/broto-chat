/**
 * O painel de operação: o time inteiro de uma vez, para acompanhar dezenas de agentes trabalhando
 * juntos. Quanto da capacidade está em uso, quem faz o quê, o que espera na fila e em que ordem, o
 * que terminou no dia e como os contratos dos projetos andam.
 */

import type { Agente, EstadoAgente } from './agente'
import type { Execucao } from './execucao'
import type { Id } from './id'

export type PrioridadeFila = 'conversa' | 'tarefa' | 'outro'

/** A mesma ordem da fila do banco: pedido numa conversa, tarefa do quadro, o resto. */
export function prioridadeDe(
  e: Pick<Execucao, 'conversaId' | 'tarefaId' | 'rotinaId' | 'segundoPlano'>,
): PrioridadeFila {
  if (e.conversaId && !e.tarefaId && !e.rotinaId && !e.segundoPlano) return 'conversa'
  if (e.tarefaId) return 'tarefa'
  return 'outro'
}

const PESO: Record<PrioridadeFila, number> = { conversa: 0, tarefa: 1, outro: 2 }

export interface AgenteNaOperacao {
  id: Id
  nome: string
  cor: string
  estado: EstadoAgente
  atividade: string
  trabalho: { id: Id; titulo: string; desde: number; estado: Execucao['estado'] } | null
  naFila: number
}

export interface ProjetoNaOperacao {
  repositorio: string
  verificacoes: number
  passaram: number
  ultimaEm: number
  portoesQueFalham: { nome: string; vezes: number }[]
}

export interface PainelOperacao {
  capacidade: number
  rodando: number
  naFila: number
  esperando: number
  agentes: AgenteNaOperacao[]
  fila: { id: Id; agenteId: Id; titulo: string; criadoEm: number; prioridade: PrioridadeFila }[]
  dia: { prontas: number; falhas: number; paradas: number; minutosMedio: number | null }
  projetos: ProjetoNaOperacao[]
}

export interface DadosOperacao {
  capacidade: number
  agentes: Agente[]
  /** na fila, rodando e esperando */
  ativas: Execucao[]
  /** terminadas nas últimas 24 horas */
  terminadas: Execucao[]
  /** eventos contrato.verificado dos últimos 30 dias */
  verificacoes: { criadoEm: number; dados: Record<string, unknown> }[]
}

const ESTADO_ATIVO: Record<string, number> = { rodando: 0, esperando: 1, na_fila: 2 }

export function montaOperacao(d: DadosOperacao): PainelOperacao {
  const fila = d.ativas
    .filter((e) => e.estado === 'na_fila')
    .map((e) => ({
      id: e.id,
      agenteId: e.agenteId,
      titulo: e.titulo,
      criadoEm: e.criadoEm,
      prioridade: prioridadeDe(e),
    }))
    .sort((a, b) => PESO[a.prioridade] - PESO[b.prioridade] || a.criadoEm - b.criadoEm)

  const agentes = d.agentes
    .filter((a) => !a.arquivado)
    .map((a): AgenteNaOperacao => {
      const minhas = d.ativas
        .filter((e) => e.agenteId === a.id)
        .sort(
          (x, y) => (ESTADO_ATIVO[x.estado] ?? 9) - (ESTADO_ATIVO[y.estado] ?? 9) || x.criadoEm - y.criadoEm,
        )
      const atual = minhas.find((e) => e.estado !== 'na_fila')
      return {
        id: a.id,
        nome: a.nome,
        cor: a.cor,
        estado: a.estado,
        atividade: a.atividade,
        trabalho: atual
          ? { id: atual.id, titulo: atual.titulo, desde: atual.atualizadoEm, estado: atual.estado }
          : null,
        naFila: minhas.filter((e) => e.estado === 'na_fila').length,
      }
    })
    // quem trabalha em cima, depois quem espera, depois quem está livre
    .sort(
      (x, y) =>
        (x.trabalho ? (ESTADO_ATIVO[x.trabalho.estado] ?? 3) : 3) -
          (y.trabalho ? (ESTADO_ATIVO[y.trabalho.estado] ?? 3) : 3) ||
        y.naFila - x.naFila ||
        x.nome.localeCompare(y.nome),
    )

  const prontas = d.terminadas.filter((e) => e.estado === 'pronta')
  const duracoes = prontas.map((e) => e.atualizadoEm - e.criadoEm).filter((ms) => ms > 0)
  const minutosMedio = duracoes.length
    ? Math.round(duracoes.reduce((s, x) => s + x, 0) / duracoes.length / 60_000)
    : null

  const porRepo = new Map<string, ProjetoNaOperacao & { falhas: Map<string, number> }>()
  for (const v of d.verificacoes) {
    const repositorio = String(v.dados.repositorio ?? '')
    if (!repositorio) continue
    const p = porRepo.get(repositorio) ?? {
      repositorio,
      verificacoes: 0,
      passaram: 0,
      ultimaEm: 0,
      portoesQueFalham: [],
      falhas: new Map<string, number>(),
    }
    p.verificacoes++
    if (v.dados.ok === true) p.passaram++
    p.ultimaEm = Math.max(p.ultimaEm, v.criadoEm)
    for (const nome of Array.isArray(v.dados.portoesFalhos) ? v.dados.portoesFalhos.map(String) : [])
      p.falhas.set(nome, (p.falhas.get(nome) ?? 0) + 1)
    if (typeof v.dados.regras === 'number' && v.dados.regras > 0)
      p.falhas.set('regras', (p.falhas.get('regras') ?? 0) + 1)
    porRepo.set(repositorio, p)
  }
  const projetos = [...porRepo.values()]
    .map(({ falhas, ...p }) => ({
      ...p,
      portoesQueFalham: [...falhas.entries()]
        .map(([nome, vezes]) => ({ nome, vezes }))
        .sort((a, b) => b.vezes - a.vezes)
        .slice(0, 3),
    }))
    .sort((a, b) => b.ultimaEm - a.ultimaEm)

  return {
    capacidade: d.capacidade,
    rodando: d.ativas.filter((e) => e.estado === 'rodando').length,
    naFila: fila.length,
    esperando: d.ativas.filter((e) => e.estado === 'esperando').length,
    agentes,
    fila: fila.slice(0, 50),
    dia: {
      prontas: prontas.length,
      falhas: d.terminadas.filter((e) => e.estado === 'falhou').length,
      paradas: d.terminadas.filter((e) => e.estado === 'parada').length,
      minutosMedio,
    },
    projetos,
  }
}
