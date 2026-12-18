import { useState } from 'react'
import { type Agendada, api } from '../../cliente/api'
import { useCarrega } from '../../ganchos/carga'
import { Icone } from '../../primitivas/Icone'

const quandoSai = (t: number) => {
  const dia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date(t))
  const dias = Math.round((dia(new Date(t)) - dia(new Date())) / 86_400_000)
  if (dias === 0) return `hoje, ${hora}`
  if (dias === 1) return `amanhã, ${hora}`
  return quandoSaiLongo(t)
}

const quandoSaiLongo = (t: number) =>
  new Intl.DateTimeFormat('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(t))

export function AgendadasDaConversa({
  ws,
  conversaId,
  threadId,
}: {
  ws: string
  conversaId: string
  threadId: string | null
}) {
  const [lista, setLista] = useState<Agendada[]>([])
  useCarrega(
    (vivo) =>
      api
        .agendadas(ws)
        .then((l) => {
          if (vivo()) setLista(l)
        })
        .catch(() => {}),
    [ws],
    { aviso: (a) => a.tipo === 'agendada' },
  )
  const daqui = lista.filter(
    (a) =>
      a.conversaId === conversaId &&
      a.threadId === threadId &&
      (a.estado === 'agendada' || (a.estado === 'falhou' && Date.now() - a.quando < 86_400_000)),
  )
  if (!daqui.length) return null
  return (
    <ul className="agendadas" aria-label="Mensagens agendadas">
      {daqui.map((a) => (
        <li key={a.id} className={`agendada ${a.estado}`}>
          <Icone nome={a.estado === 'falhou' ? 'aviso' : 'relogio'} tamanho={13} />
          <span className="agendada-quando">
            {a.estado === 'falhou' ? `Não saiu (${a.motivo ?? 'erro'})` : `Sai ${quandoSai(a.quando)}`}
          </span>
          <span className="agendada-texto" title={a.texto}>
            {a.texto}
          </span>
          {a.estado === 'falhou' && (
            <button
              type="button"
              className="botao botao-fantasma botao-p agendada-acao"
              onClick={() => {
                api.tentaAgendadaDeNovo(ws, a.id).catch(() => {})
              }}
            >
              Tentar de novo
            </button>
          )}
          <button
            type="button"
            className="botao botao-fantasma botao-p agendada-acao"
            onClick={() => {
              api.cancelaAgendada(ws, a.id).catch(() => {})
            }}
          >
            Cancelar
          </button>
        </li>
      ))}
    </ul>
  )
}
