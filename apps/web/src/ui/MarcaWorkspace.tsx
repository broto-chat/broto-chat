import { leIcone, simboloDoId } from '@broto/tipos'
import { IconePerfil } from './IconePerfil'

/**
 * O quadradinho do workspace: a logo do time, quando há; senão o símbolo liso dele (sorteado ao
 * criar, escolhido nos ajustes ou, num workspace antigo, tirado do id). Nunca o Broto.
 */
export function MarcaWorkspace({
  id,
  simbolo,
  logo,
  tamanho = 28,
}: {
  id: string
  simbolo?: string | null
  logo?: string | null
  tamanho?: number
}) {
  if (logo) return <img className="marca-workspace" src={logo} alt="" width={tamanho} height={tamanho} />
  const escolhido = leIcone(simbolo)
  const icone = escolhido && escolhido.forma !== 'mascote' ? escolhido : simboloDoId(id)
  return (
    <span className="marca-workspace" aria-hidden="true" style={{ width: tamanho, height: tamanho }}>
      <IconePerfil {...icone} tamanho={tamanho} />
    </span>
  )
}
