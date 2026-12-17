import { useEffect, useState } from 'react'
import { type EstadoDisco, EVENTO_DISCO_CHEIO } from '../api'
import { ouveAvisos } from '../store'

/**
 * A tela de disco cheio, como um app de celular sem espaço: com o servidor travado, nada que grava
 * passa, então o app avisa por inteiro em vez de deixar a pessoa escrever e ver falhar. Some
 * sozinha quando o servidor destrava (aviso ao vivo, ou a conferência a cada 20 s).
 */

const emGb = (b: number) => `${(b / 1024 ** 3).toFixed(1).replace('.', ',')} GB`

async function confere(): Promise<boolean | null> {
  try {
    const r = await fetch('/api/health', { cache: 'no-store' })
    const d = (await r.json()) as { disco?: { travado?: boolean } }
    return Boolean(d.disco?.travado)
  } catch {
    return null
  }
}

export function DiscoCheio() {
  const [disco, setDisco] = useState<EstadoDisco | null>(null)

  useEffect(() => {
    confere().then((t) => {
      if (t) setDisco((d) => d ?? { travado: true, livre: null })
    })
    const doServidor = (ev: Event) => setDisco((ev as CustomEvent<EstadoDisco>).detail)
    window.addEventListener(EVENTO_DISCO_CHEIO, doServidor)
    const sai = ouveAvisos((a) => {
      if (a.tipo === 'disco') setDisco(a.travado ? a : null)
    })
    return () => {
      window.removeEventListener(EVENTO_DISCO_CHEIO, doServidor)
      sai()
    }
  }, [])

  // travado: confere de novo a cada 20 s, para sair mesmo se o aviso ao vivo se perder
  useEffect(() => {
    if (!disco?.travado) return
    const t = setInterval(() => {
      confere().then((x) => {
        if (x === false) setDisco(null)
      })
    }, 20_000)
    return () => clearInterval(t)
  }, [disco?.travado])

  if (!disco?.travado) return null
  return (
    <CartaoDiscoCheio
      disco={disco}
      conferir={() =>
        confere().then((x) => {
          if (x === false) setDisco(null)
        })
      }
    />
  )
}

/** O aviso em si, sem efeitos (os testes desenham só ele). */
export function CartaoDiscoCheio({ disco, conferir }: { disco: EstadoDisco; conferir: () => void }) {
  return (
    <div className="disco-cheio" role="alertdialog" aria-modal="true" aria-labelledby="disco-cheio-titulo">
      <div className="disco-cheio-cartao">
        <h2 id="disco-cheio-titulo">O disco do servidor está cheio</h2>
        <p>
          {disco.livre !== null ? `Restam ${emGb(disco.livre)} livres. ` : ''}
          Os agentes pararam para nada ser gravado pela metade, e o broto não aceita mudanças até liberar
          espaço. Nada se perdeu: o trabalho espera na fila.
        </p>
        <p>
          Libere espaço no computador que roda o broto.chat. Com {emGb(disco.destravaCom ?? 3 * 1024 ** 3)}{' '}
          livres, os agentes voltam sozinhos de onde pararam.
        </p>
        <button type="button" className="botao botao-secundario" onClick={conferir}>
          Conferir de novo
        </button>
      </div>
    </div>
  )
}
