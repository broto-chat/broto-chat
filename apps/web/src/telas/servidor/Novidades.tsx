import { useState } from 'react'
import { api } from '../../cliente/api'
import { useCarrega } from '../../ganchos/carga'
import { Botao } from '../../primitivas/base'
import { Modal } from '../../primitivas/Modal'

/** "O que há de novo" (#483, #480): uma vez por pessoa depois de atualizar; "Entendi" marca como visto. */
export function Novidades() {
  const [n, setN] = useState<{ versao: string; notas: string[] } | null>(null)
  useCarrega(
    (vivo) =>
      api
        .notasVersao()
        .then((r) => vivo() && !r.visto && r.notas.length > 0 && setN({ versao: r.versao, notas: r.notas }))
        .catch(() => {}),
    [],
  )
  if (!n) return null
  const entendi = () => {
    setN(null)
    api.vistoNotasVersao().catch(() => {})
  }
  return (
    <Modal
      titulo={`Novidades da ${n.versao}`}
      fecha={entendi}
      rodape={
        <Botao tipo="principal" onClick={entendi}>
          Entendi
        </Botao>
      }
    >
      <ul className="notas-versao-lista">
        {n.notas.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </Modal>
  )
}
