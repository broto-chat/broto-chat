import type { ReactNode } from 'react'

export function TopoAjustes({
  titulo,
  texto,
  children,
}: {
  titulo: string
  texto?: string
  children?: ReactNode
}) {
  return (
    <header className="ajustes-topo">
      <h2>{titulo}</h2>
      {texto && <p className="discreto">{texto}</p>}
      {children}
    </header>
  )
}
