import { useState } from 'react'
import { api } from '../../../cliente/api'
import { useCarrega } from '../../../ganchos/carga'
import { Botao } from '../../../primitivas/base'
import { Icone } from '../../../primitivas/Icone'
import { Modal } from '../../../primitivas/Modal'

type Notas = Awaited<ReturnType<typeof api.notasVersao>>

export function Novidades() {
  const [n, setN] = useState<Notas | null>(null)
  useCarrega(
    (vivo) =>
      api
        .notasVersao()
        .then((r) => vivo() && !r.visto && (r.versoes.length > 0 || r.passos.length > 0) && setN(r))
        .catch(() => {}),
    [],
  )
  if (!n) return null
  const entendi = () => {
    setN(null)
    api.vistoNotasVersao().catch(() => {})
  }
  const varias = n.versoes.length > 1
  return (
    <Modal
      titulo={varias ? 'O que há de novo' : `Novidades da ${n.versao}`}
      {...(n.desde ? { texto: `Da ${n.desde} para a ${n.versao}` } : {})}
      fecha={entendi}
      rodape={
        <>
          <span className="espaco" />
          <Botao tipo="principal" onClick={entendi}>
            Entendi
          </Botao>
        </>
      }
    >
      {n.passos.length > 0 && (
        <section className="novidades-passos" aria-label="Faça isto depois de atualizar">
          <h3>
            <Icone nome="aviso" tamanho={14} />
            Faça isto depois de atualizar
          </h3>
          <ul>
            {n.passos.map((p) => (
              <li key={p.tipo}>
                <span>{p.texto}</span>
                {p.ir && (
                  <Botao
                    tipo="fantasma"
                    pequeno
                    onClick={() => {
                      entendi()
                      window.dispatchEvent(new CustomEvent('broto:ir', { detail: p.ir }))
                    }}
                  >
                    Abrir
                  </Botao>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {n.versoes.map((v) => (
        <section key={v.versao} className="novidades-versao">
          {varias && <h3>{v.versao}</h3>}
          <ul className="notas-versao-lista">
            {v.notas.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
      ))}
    </Modal>
  )
}
