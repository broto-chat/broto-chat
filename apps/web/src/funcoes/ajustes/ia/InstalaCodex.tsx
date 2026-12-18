import { type ReactNode, useState } from 'react'
import { codex } from '../../../cliente/codex'
import { avisa } from '../../../primitivas/Avisos'
import { Botao } from '../../../primitivas/base'

export function InstalaCodex({
  ws,
  pode,
  logo,
  pronto,
}: {
  ws: string
  pode: boolean
  logo: ReactNode
  pronto: () => void
}) {
  const [instalando, setInstalando] = useState(false)
  const instala = async () => {
    setInstalando(true)
    try {
      const r = await codex.instala(ws)
      if (r.instalado) {
        avisa('Codex instalado neste servidor.')
        pronto()
      }
    } catch (e) {
      avisa((e as Error).message, { erro: true })
    } finally {
      setInstalando(false)
    }
  }
  return (
    <section className="grupo-apps">
      <h3>Codex neste servidor</h3>
      <ul className="lista-apps">
        <li className="linha-conta">
          {logo}
          <span className="item-textos">
            <span className="item-nome">Codex</span>
            <span className="item-sub">
              {instalando
                ? 'Instalando. Leva alguns minutos.'
                : 'Ainda não está instalado. Baixa cerca de 430 MB para a pasta de dados deste servidor.'}
            </span>
          </span>
          {pode && (
            <Botao pequeno disabled={instalando} onClick={instala}>
              {instalando ? (
                <>
                  <span className="girando pequeno" aria-hidden="true" /> Instalando…
                </>
              ) : (
                'Instalar'
              )}
            </Botao>
          )}
        </li>
      </ul>
    </section>
  )
}
