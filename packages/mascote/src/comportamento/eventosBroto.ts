import { type Aviso, type Conversa, type Execucao, gestoDeEntrada, PASSOS_ENTREGA_GRANDE } from '@broto/tipos'

export interface DepsEventos {
  reage: (agenteId: string, reacao: string) => void
  espia: (agenteId: string) => void
  aberta: () => string | null
  conversa: (id: string) => Pick<Conversa, 'agenteId'> | undefined
}

const entrada = (estado: Parameters<typeof gestoDeEntrada>[0], op?: { pequena?: boolean }) =>
  gestoDeEntrada(estado, op) as string

export function criarEventos(deps: DepsEventos) {
  const exec = new Map<string, Execucao['estado']>()
  const visto = new Set<string>()

  const uma = (chave: string, valor: string, agenteId: string | null | undefined, reacao: string) => {
    if (!agenteId || visto.has(`${chave}|${valor}`)) return
    if (visto.size > 2000) visto.clear()
    visto.add(`${chave}|${valor}`)
    deps.reage(agenteId, reacao)
  }

  function execucao(e: Execucao) {
    const antes = exec.get(e.id)
    if (exec.size > 1000) exec.clear()
    exec.set(e.id, e.estado)
    if (antes === undefined && e.estado !== 'na_fila' && e.estado !== 'rodando') return
    if (antes === e.estado) return
    switch (e.estado) {
      case 'rodando':
        if (antes === undefined || antes === 'na_fila') deps.reage(e.agenteId, entrada('trabalhando'))
        break
      case 'esperando':
        deps.reage(e.agenteId, entrada('pedido'))
        break
      case 'pronta':
        deps.reage(e.agenteId, entrada('terminou', { pequena: e.passos.length < PASSOS_ENTREGA_GRANDE }))
        break
      case 'falhou':
        deps.reage(e.agenteId, entrada('erro'))
        break
      case 'parada':
        deps.reage(e.agenteId, 'suspira')
        break
    }
  }

  return {
    processa(a: Aviso) {
      switch (a.tipo) {
        case 'mensagem': {
          const m = a.mensagem
          if (m.autorTipo !== 'pessoa' || m.threadId || deps.aberta() === a.conversaId) break
          uma(`ms:${m.id}`, 'ok', deps.conversa(a.conversaId)?.agenteId, 'chegou-mensagem')
          break
        }
        case 'execucao':
          execucao(a.execucao)
          break
        case 'aprovacao': {
          const ap = a.aprovacao
          if (ap.estado === 'pendente') uma(`ap:${ap.id}`, 'pendente', ap.agenteId, entrada('pedido'))
          else if (ap.estado === 'aprovada') uma(`ap:${ap.id}`, 'ok', ap.agenteId, 'concorda')
          else if (ap.estado === 'recusada') uma(`ap:${ap.id}`, 'nao', ap.agenteId, 'encolhe')
          break
        }
        case 'memoria':
          if (!a.removida && a.memoria.estado === 'ativa')
            uma(`me:${a.memoria.id}`, 'ok', a.memoria.agenteId, 'olha-diagonal')
          break
        case 'tarefa':
          if (a.tarefa.estado === 'feita') {
            if (!visto.has(`ta:${a.tarefa.id}|feita`)) deps.espia(a.tarefa.agenteId ?? '')
            uma(`ta:${a.tarefa.id}`, 'feita', a.tarefa.agenteId, 'pulinho')
          } else visto.delete(`ta:${a.tarefa.id}|feita`) // reaberta: concluir de novo reage de novo
          break
        case 'entrega':
          if (!visto.has(`en:${a.entrega.id}|ok`)) deps.espia(a.entrega.agenteId)
          uma(`en:${a.entrega.id}`, 'ok', a.entrega.agenteId, entrada('terminou'))
          break
        case 'delegacao':
          uma(`de:${a.delegacao.id}`, 'ok', a.delegacao.paraAgenteId, 'inclina-curioso')
          break
      }
    },
  }
}
