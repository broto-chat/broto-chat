import { useState } from 'react'
import { api, type PreviaLink } from '../cliente/api'
import { useEstado } from '../cliente/store'
import { useCarrega } from '../ganchos/carga'

// uma busca por endereço enquanto a página está aberta; o servidor também guarda
const vistas = new Map<string, Promise<PreviaLink | null>>()

/** Cartão com o que a página do link diz de si: site, título e descrição. Sem imagem (ADR 0063). */
export function PreviaDeLink({ url }: { url: string }) {
  const ws = useEstado((e) => e.ws) as string
  const [previa, setPrevia] = useState<PreviaLink | null>(null)
  useCarrega(
    (vivo) => {
      const chave = `${ws} ${url}`
      let p = vistas.get(chave)
      if (!p) {
        p = api
          .previa(ws, url)
          .then((r) => r.previa)
          .catch(() => null)
        vistas.set(chave, p)
      }
      p.then((x) => vivo() && setPrevia(x))
    },
    [ws, url],
  )
  if (!previa) return null
  return (
    <a className="previa-link" href={url} target="_blank" rel="noreferrer noopener">
      <span className="previa-site">{previa.site}</span>
      <span className="previa-titulo">{previa.titulo}</span>
      {previa.descricao && <span className="previa-descricao">{previa.descricao}</span>}
    </a>
  )
}
