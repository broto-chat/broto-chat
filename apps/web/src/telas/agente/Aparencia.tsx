import { type Agente as Ag, CORES_BROTO } from '@broto/tipos'
import { corBroto } from '@broto/tokens'
import { useCallback, useRef, useState } from 'react'
import { CHAPEU_CORES, CHAPEUS } from '../../../public/reacoes.js'
import type { BrotoPetElement } from '../../broto.d'
import { Broto, EscolheExpressao } from '../../ui/Broto'
import { Botao } from '../../ui/base'
import { Linha } from '../Conta'
import { Salvar, useSalva } from './comum'

const POSES = [
  { pose: 'feliz', texto: 'Ver feliz' },
  { pose: 'tonto', texto: 'Ver tonto' },
  { pose: 'acena', texto: 'Acenar' },
] as const

export const HEX = /^#[0-9a-f]{6}$/i

/** Agentes › [nome] › Aparência (#907): chapéu, cor do chapéu, rosto, cor e cor livre, com a prévia do próprio agente. */
export function Aparencia({ agente }: { agente: Ag }) {
  const { salva, estado } = useSalva(agente)
  const el = useRef<BrotoPetElement | null>(null)
  const aoMontar = useCallback((e: BrotoPetElement | null) => {
    el.current = e
  }, [])
  const [hex, setHex] = useState(agente.corLivre ?? '')
  const hexInvalido = hex !== '' && !HEX.test(hex)
  const semChapeu = agente.chapeu === 'nenhum'
  return (
    <div className="perfil-grade">
      <section className="cartao coluna-larga">
        <h2>Aparência de {agente.nome}</h2>
        <p className="discreto pequeno">
          Vale em todo lugar: conversa, lista, equipe e o notch. A escolha automática já evita repetir a
          combinação de outro agente; aqui você troca.
        </p>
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
            {POSES.map((p) => (
              <Botao key={p.pose} pequeno type="button" onClick={() => el.current?.reage?.(p.pose)}>
                {p.texto}
              </Botao>
            ))}
          </div>
        </div>
        <div className="lista-ajustes">
          <Linha titulo="Chapéu" texto="Nenhum tira a peça.">
            <fieldset className="escolha-broto" aria-label="Chapéu">
              {CHAPEUS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={agente.chapeu === c.id}
                  className={`escolha-broto-item ${agente.chapeu === c.id ? 'sel' : ''}`}
                  onClick={() => salva({ chapeu: c.id })}
                >
                  <span>{c.nome}</span>
                </button>
              ))}
            </fieldset>
          </Linha>
          <Linha titulo="Cor do chapéu" texto={semChapeu ? 'Escolha um chapéu primeiro.' : undefined}>
            <fieldset className="escolha-broto" aria-label="Cor do chapéu" disabled={semChapeu}>
              {CHAPEU_CORES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={agente.chapeuCor === c.id}
                  className={`escolha-broto-item ${agente.chapeuCor === c.id ? 'sel' : ''}`}
                  onClick={() => salva({ chapeuCor: c.id })}
                >
                  <span>{c.nome}</span>
                </button>
              ))}
            </fieldset>
          </Linha>
          <Linha titulo="Cor do Broto">
            <fieldset className="escolha-broto" aria-label="Cor do Broto">
              {CORES_BROTO.map((c) => {
                const sel = !agente.corLivre && agente.cor === c
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={sel}
                    className={`escolha-broto-item ${sel ? 'sel' : ''}`}
                    onClick={() => {
                      setHex('')
                      salva({ cor: c, corLivre: null })
                    }}
                  >
                    <span
                      className="escolha-broto-cor"
                      style={{ background: corBroto[c as keyof typeof corBroto] }}
                      aria-hidden="true"
                    />
                    <span>{c}</span>
                  </button>
                )
              })}
            </fieldset>
          </Linha>
          <Linha titulo="Cor livre" texto="Em #rrggbb. Vazio volta para a cor da lista.">
            <div className="linha">
              <input
                className="campo-hex"
                aria-label="Cor livre em #rrggbb"
                aria-invalid={hexInvalido || undefined}
                placeholder="#f2c94c"
                maxLength={7}
                value={hex}
                onChange={(e) => {
                  const v = e.target.value.trim()
                  setHex(v)
                  if (HEX.test(v)) salva({ corLivre: v.toLowerCase() })
                  else if (v === '' && agente.corLivre) salva({ corLivre: null })
                }}
              />
              {hexInvalido && (
                <span className="erro-texto" role="alert">
                  Use o formato #rrggbb.
                </span>
              )}
            </div>
          </Linha>
        </div>
        <div className="linha">
          <Salvar {...estado} />
        </div>
      </section>
      <div className="coluna">
        <section className="cartao">
          <h2>Rosto</h2>
          <p className="discreto pequeno">A personalidade de repouso de {agente.nome}.</p>
          <EscolheExpressao
            cor={agente.corLivre ?? agente.cor}
            valor={agente.expressao}
            muda={(e) => salva({ expressao: e })}
          />
        </section>
      </div>
    </div>
  )
}
