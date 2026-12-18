import type { Aprovacao, Conversa, Mensagem, Participante } from '@broto/tipos'
import { api } from '../../cliente/api'
import { ouveRecarga } from '../../cliente/store'
import { chegadasNaRecarga } from './lugar'

export interface ConversaRelida {
  conversa: Conversa
  participantes: Participante[]
  mensagens: Mensagem[]
  aprovacoes: Aprovacao[]
}

export function ouveReleituraDaConversa(
  ws: string,
  id: string,
  eu: string,
  tela: {
    vivo: () => boolean
    naTela: () => Mensagem[] | null
    mostra: (r: ConversaRelida) => void
    semNada: (mensagens: Mensagem[]) => void
    chegou: (m: Mensagem) => void
  },
) {
  return ouveRecarga(() => {
    Promise.all([api.conversa(ws, id), api.mensagens(ws, id), api.aprovacoes(ws)])
      .then(([c, mensagens, aprovacoes]) => {
        if (!tela.vivo()) return
        const antes = tela.naTela()
        tela.mostra({ conversa: c.conversa, participantes: c.participantes, mensagens, aprovacoes })
        if (!antes) return tela.semNada(mensagens)
        const novas = chegadasNaRecarga(antes, mensagens, eu)
        for (const m of novas) tela.chegou(m)
        if (novas.length) api.lida(ws, id).catch(() => {})
      })
      .catch(() => {})
  })
}
