import type { Execucao } from '@broto/tipos'
import { useState } from 'react'
import { api } from '../../cliente/api'
import { useEstado } from '../../cliente/store'
import { emPausa, quandoVolta } from '../../comum/emPausa'
import { Broto } from '../../primitivas/Broto'
import { Icone } from '../../primitivas/Icone'

export function AguardandoRespostas({ ativas }: { ativas: Execucao[] }) {
  const ws = useEstado((e) => e.ws) as string
  const agentes = useEstado((e) => e.painel?.agentes) ?? []
  const fuso = useEstado((e) => e.painel?.workspace.ajustes.fuso) ?? 'America/Sao_Paulo'
  const [aberto, setAberto] = useState(true)
  if (!ativas.length) return null
  const agora = Date.now()
  const prontas = ativas.filter((e) => e.estado === 'esperando').length
  const pausadas = ativas.filter((e) => emPausa(e, agora)).length
  const tudoEmPausa = pausadas > 0 && pausadas + prontas === ativas.length
  return (
    <section className="pilha-cartao" aria-live="polite">
      <button
        type="button"
        className="pilha-topo"
        aria-expanded={aberto}
        onClick={() => setAberto((v) => !v)}
      >
        {tudoEmPausa ? <Icone nome="relogio" tamanho={15} /> : <span className="girando" />}
        <strong>{tudoEmPausa ? 'Em pausa' : 'Trabalhando'}</strong>
        <span className="espaco" />
        <span className="discreto">
          {prontas}/{ativas.length}
        </span>
        <Icone nome={aberto ? 'baixo' : 'cima'} tamanho={14} />
      </button>
      {aberto &&
        ativas.map((e) => {
          const a = agentes.find((x) => x.id === e.agenteId)
          const passo = e.passos.at(-1)?.texto.replace(/`/g, '')
          const pausa = emPausa(e, agora)
          return (
            <div key={e.id} className="pilha-linha">
              {a && (
                <Broto cor={a.cor} agenteId={a.id} estado={a.estado} expressao={a.expressao} tamanho={18} />
              )}
              <strong>{a?.nome}</strong>
              <span className="pilha-texto">
                {pausa
                  ? `${quandoVolta(e, fuso, agora)}, de onde parou`
                  : e.estado === 'na_fila'
                    ? 'vai começar'
                    : (passo ?? e.titulo)}
              </span>
              <span className="espaco" />
              <span className={e.estado === 'esperando' ? 'papel-texto-atencao' : 'discreto'}>
                {e.estado === 'esperando'
                  ? 'Esperando você'
                  : pausa
                    ? 'Em pausa'
                    : e.estado === 'na_fila'
                      ? 'Na fila'
                      : 'Trabalhando'}
              </span>
              {e.estado !== 'esperando' && (
                <button type="button" className="link-botao pequeno" onClick={() => api.para(ws, e.id)}>
                  Parar
                </button>
              )}
            </div>
          )
        })}
    </section>
  )
}
