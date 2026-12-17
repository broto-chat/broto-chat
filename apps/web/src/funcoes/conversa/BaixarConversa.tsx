import { useState } from 'react'
import { api } from '../../cliente/api'
import { Icone } from '../../primitivas/Icone'

export function BaixarConversa({
  ws,
  conversaId,
  threadId,
  vazia,
  className,
  rotulo,
  tamanho,
}: {
  ws: string
  conversaId: string
  threadId: string | null
  vazia: boolean
  className: string
  rotulo: string
  tamanho: number
}) {
  const [falhou, setFalhou] = useState(false)
  const [baixando, setBaixando] = useState(false)
  const dica = vazia ? 'Nada para baixar ainda' : rotulo
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={dica}
        title={dica}
        disabled={vazia || baixando}
        onClick={() => {
          setFalhou(false)
          setBaixando(true)
          api
            .baixaConversa(ws, conversaId, threadId ?? undefined)
            .catch(() => setFalhou(true))
            .finally(() => setBaixando(false))
        }}
      >
        <Icone nome="download" tamanho={tamanho} />
      </button>
      {falhou && (
        <span className="exporta-erro" role="alert">
          Não deu para baixar. Tente de novo.
        </span>
      )}
    </>
  )
}
