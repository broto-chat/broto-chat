import type { ReactNode } from 'react'

/**
 * O cabeçalho de toda seção de Configurações (#679): o nome do menu como título e, abaixo, uma descrição
 * curta. O que vier como filho (botão, filtro) fica à direita.
 */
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
