import { type Agente as Ag, CHAPEUS_BROTO, CORES_BROTO, NOME_CHAPEU } from '@broto/tipos'
import { corBroto } from '@broto/tokens'
import { useCallback, useRef } from 'react'
import type { BrotoPetElement } from '../../broto.d'
import { Broto } from '../../primitivas/Broto'
import { Botao } from '../../primitivas/base'
import { Linha } from '../Conta'
import { Salvar, useSalva } from './comum'

/** Gestos do catálogo do mascote para a prévia; "Outro gesto" sorteia qualquer um dos 59. */
const GESTOS = [
  { id: 'pulinho', texto: 'Pulinho' },
  { id: 'ri', texto: 'Rir' },
  { id: 'comemora', texto: 'Comemorar' },
] as const

function gestoAleatorio(): string | undefined {
  const lista = (customElements.get('broto-pet') as { reacoes?: { id: string }[] } | undefined)?.reacoes
  return lista?.length ? lista[Math.floor(Math.random() * lista.length)]?.id : undefined
}

/** Agentes › [nome] › Aparência: chapéu e cor do Broto deste agente, com a prévia viva. O rosto é automático. */
export function Aparencia({ agente }: { agente: Ag }) {
  const { salva, estado } = useSalva(agente)
  const el = useRef<BrotoPetElement | null>(null)
  const aoMontar = useCallback((e: BrotoPetElement | null) => {
    el.current = e
  }, [])
  return (
    <div>
      <section className="cartao">
        <h2>Aparência de {agente.nome}</h2>
        <p className="discreto pequeno">Vale em todo lugar: conversa, lista, equipe e o notch.</p>
        <div className="previa-broto">
          <div className="previa-broto-palco">
            <Broto
              cor={agente.cor}
              expressao={agente.expressao}
              agenteId={agente.id}
              tamanho={96}
              seguir
              interativo
              aoMontar={aoMontar}
            />
          </div>
          <div className="previa-broto-acoes">
            {GESTOS.map((g) => (
              <Botao key={g.id} pequeno type="button" onClick={() => el.current?.reage?.(g.id)}>
                {g.texto}
              </Botao>
            ))}
            <Botao
              pequeno
              type="button"
              onClick={() => {
                const g = gestoAleatorio()
                if (g) el.current?.reage?.(g)
              }}
            >
              Outro gesto
            </Botao>
          </div>
        </div>
        <div className="lista-ajustes">
          <Linha titulo="Chapéu" texto="Nenhum tira a peça.">
            <fieldset className="escolha-broto" aria-label="Chapéu">
              {CHAPEUS_BROTO.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={agente.chapeu === c}
                  className={`escolha-broto-item ${agente.chapeu === c ? 'sel' : ''}`}
                  onClick={() => salva({ chapeu: c })}
                >
                  <span>{NOME_CHAPEU[c]}</span>
                </button>
              ))}
            </fieldset>
          </Linha>
          <Linha titulo="Cor do Broto">
            <fieldset className="escolha-broto" aria-label="Cor do Broto">
              {CORES_BROTO.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={agente.cor === c}
                  className={`escolha-broto-item ${agente.cor === c ? 'sel' : ''}`}
                  onClick={() => salva({ cor: c })}
                >
                  <span
                    className="escolha-broto-cor"
                    style={{ background: corBroto[c as keyof typeof corBroto] }}
                    aria-hidden="true"
                  />
                  <span>{c}</span>
                </button>
              ))}
            </fieldset>
          </Linha>
        </div>
        <div className="linha">
          <Salvar {...estado} />
        </div>
      </section>
    </div>
  )
}
