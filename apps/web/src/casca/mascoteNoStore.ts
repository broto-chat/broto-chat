import { criarEventos } from '@broto/mascote/comportamento'
import { ligaReacoes, pega } from '../cliente/store'
import { espiadinha, reage } from '../primitivas/Broto'

export function ligaMascoteAoStore() {
  const eventos = criarEventos({
    reage: (agenteId, reacao) => reage(agenteId, reacao),
    espia: espiadinha,
    aberta: () => pega().aberta,
    conversa: (id) => pega().painel?.conversas.find((c) => c.id === id),
  })
  ligaReacoes((a) => eventos.processa(a))
}
