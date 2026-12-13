import type { BrotoPrefs } from '@broto/tipos'
import { corBroto } from '@broto/tokens'
import { useCallback, useRef, useState } from 'react'
import { CHAPEUS, CORES, chapeuDaEstacao, ROSTOS } from '../../public/reacoes.js'
import type { BrotoPetElement } from '../broto.d'
import { Broto } from '../ui/Broto'
import { Botao, Interruptor, Segmentado } from '../ui/base'
import { salvaPrefsBroto, usePrefsBroto } from '../ui/prefsBroto'
import { Linha } from './Conta'

const POSES_DE_TESTE = [
  { pose: 'feliz', texto: 'Ver feliz' },
  { pose: 'tonto', texto: 'Ver tonto' },
  { pose: 'acena', texto: 'Acenar' },
] as const

/**
 * Configurações > Broto (#789): prévia ao vivo, chapéu (com modo Automático por estação), rosto, cor e
 * preferências. Tudo vai para o servidor (ADR 0048) e o notch muda junto. Chapéu e rosto são escolhas
 * separadas; a cor só vem da paleta dos agentes (packages/tokens).
 */
export function BrotoSecao() {
  const prefs = usePrefsBroto()
  const el = useRef<BrotoPetElement | null>(null)
  const aoMontar = useCallback((e: BrotoPetElement | null) => {
    el.current = e
  }, [])
  const [erro, setErro] = useState('')
  const muda = async (p: Partial<BrotoPrefs>) => {
    setErro('')
    try {
      await salvaPrefsBroto(p)
    } catch {
      setErro('Não deu para salvar. Veja a conexão e tente de novo.')
    }
  }
  const hoje = CHAPEUS.find((c) => c.id === chapeuDaEstacao(new Date()))
  return (
    <>
      <header className="ajustes-topo">
        <h2>Broto</h2>
      </header>
      {erro && (
        <p className="erro-texto" role="alert">
          {erro}
        </p>
      )}
      <section className="grupo-ajustes">
        <h3>Prévia</h3>
        <div className="previa-broto">
          <div className="previa-broto-palco">
            <Broto
              meu
              agenteId="previa-broto"
              cor="ouro"
              tamanho={96}
              seguir
              interativo
              aoMontar={aoMontar}
            />
          </div>
          <div className="previa-broto-acoes">
            {POSES_DE_TESTE.map((p) => (
              <Botao key={p.pose} pequeno type="button" onClick={() => el.current?.reage?.(p.pose)}>
                {p.texto}
              </Botao>
            ))}
          </div>
        </div>
      </section>
      <section className="grupo-ajustes">
        <h3>Roupa</h3>
        <div className="lista-ajustes">
          <Linha
            titulo="Chapéu"
            texto={
              prefs.chapeu === 'automatico'
                ? `Automático: hoje ${hoje && hoje.id !== 'nenhum' ? `usa ${hoje.nome.toLowerCase()}` : 'sem chapéu'}.`
                : 'Aparece no Broto do app e no do notch.'
            }
          >
            <fieldset className="escolha-broto" aria-label="Chapéu">
              {CHAPEUS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={prefs.chapeu === c.id}
                  className={`escolha-broto-item ${prefs.chapeu === c.id ? 'sel' : ''}`}
                  onClick={() => muda({ chapeu: c.id })}
                >
                  <span>{c.nome}</span>
                </button>
              ))}
            </fieldset>
          </Linha>
          <Linha titulo="Rosto" texto="A expressão do seu Broto. Do agente deixa a que o agente já tem.">
            <fieldset className="escolha-broto" aria-label="Rosto">
              {ROSTOS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={prefs.rosto === r.id}
                  className={`escolha-broto-item ${prefs.rosto === r.id ? 'sel' : ''}`}
                  onClick={() => muda({ rosto: r.id })}
                >
                  <span>{r.nome}</span>
                </button>
              ))}
            </fieldset>
          </Linha>
          <Linha titulo="Cor" texto="Só as cores dos agentes.">
            <fieldset className="escolha-broto" aria-label="Cor">
              {CORES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={prefs.cor === c.id}
                  className={`escolha-broto-item ${prefs.cor === c.id ? 'sel' : ''}`}
                  onClick={() => muda({ cor: c.id })}
                >
                  {c.cor && (
                    <span
                      className="escolha-broto-cor"
                      style={{ background: corBroto[c.cor as keyof typeof corBroto] }}
                      aria-hidden="true"
                    />
                  )}
                  <span>{c.nome}</span>
                </button>
              ))}
            </fieldset>
          </Linha>
        </div>
      </section>
      <section className="grupo-ajustes">
        <h3>Jeito de ser</h3>
        <div className="lista-ajustes">
          <Linha titulo="Tamanho na ilha" texto="O Broto no notch do Mac.">
            <Segmentado<BrotoPrefs['tamanho']>
              rotulo="Tamanho na ilha"
              valor={prefs.tamanho}
              opcoes={[
                { valor: 'pequeno', texto: 'Pequeno' },
                { valor: 'medio', texto: 'Médio' },
                { valor: 'grande', texto: 'Grande' },
              ]}
              muda={(v) => muda({ tamanho: v })}
            />
          </Linha>
          <Linha titulo="Olhos seguem o mouse" texto="Desligado, ele olha sempre para a frente.">
            <Interruptor
              rotulo="Olhos seguem o mouse"
              ligado={prefs.olhosSeguem}
              muda={(v) => muda({ olhosSeguem: v })}
            />
          </Linha>
          <Linha
            titulo="Reações"
            texto="Importantes: só pedido e erro. Com movimento reduzido ele só troca de pose."
          >
            <Segmentado<BrotoPrefs['reacoes']>
              rotulo="Reações"
              valor={prefs.reacoes}
              opcoes={[
                { valor: 'todas', texto: 'Todas' },
                { valor: 'poucas', texto: 'Importantes' },
                { valor: 'nenhuma', texto: 'Nenhuma' },
              ]}
              muda={(v) => muda({ reacoes: v })}
            />
          </Linha>
        </div>
      </section>
    </>
  )
}
