import { useEffect, useMemo, useState } from 'react'
import { api } from '../api'
import { Botao } from '../ui/base'
import { contagem } from './parear'
import { matrizQr } from './qr'

/** O QR em SVG: módulos escuros sobre fundo claro com margem de 4, como os leitores esperam. */
export function QrSvg({ texto, rotulo }: { texto: string; rotulo: string }) {
  const caminho = useMemo(() => {
    const m = matrizQr(texto)
    let d = ''
    for (let y = 0; y < m.length; y++)
      for (let x = 0; x < m.length; x++) if (m[y]?.[x]) d += `M${x + 4} ${y + 4}h1v1h-1z`
    return { d, lado: m.length + 8 }
  }, [texto])
  return (
    <svg
      className="qr-celular"
      viewBox={`0 0 ${caminho.lado} ${caminho.lado}`}
      role="img"
      aria-label={rotulo}
      shapeRendering="crispEdges"
    >
      <rect width={caminho.lado} height={caminho.lado} fill="#fff" />
      <path d={caminho.d} fill="#000" />
    </svg>
  )
}

/** Ajustes › Conta: "Parear celular". O QR vale 2 minutos, uma vez, e some sozinho. */
export function ParearCelularSecao() {
  const [qr, setQr] = useState<{ url: string; ate: number } | null>(null)
  const [restante, setRestante] = useState(0)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!qr) return
    const t = setInterval(() => {
      const s = Math.round((qr.ate - Date.now()) / 1000)
      setRestante(s)
      if (s <= 0) setQr(null)
    }, 1000)
    return () => clearInterval(t)
  }, [qr])

  const pede = async () => {
    setErro('')
    setOcupado(true)
    try {
      const r = await api.emiteParearCelular()
      setQr({ url: r.url, ate: Date.now() + r.validadeS * 1000 })
      setRestante(r.validadeS)
    } catch (x) {
      setErro((x as Error).message || 'Não consegui gerar o QR agora.')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <section className="grupo-ajustes">
      <h3>Parear celular</h3>
      <p className="discreto pequeno">
        Aponte a câmera do celular para o QR. Ele vale 2 minutos e só uma vez. O celular entra na sua conta
        por 30 dias e você o vê (e pode tirar) em Sessões abertas.
      </p>
      {qr ? (
        <div className="parear-qr">
          <QrSvg texto={qr.url} rotulo="QR para parear o celular" />
          <p className="discreto pequeno" role="status">
            Vale por mais {contagem(restante)}.
          </p>
          <Botao pequeno tipo="fantasma" onClick={() => setQr(null)}>
            Esconder
          </Botao>
        </div>
      ) : (
        <Botao pequeno tipo="secundario" onClick={pede} disabled={ocupado}>
          {ocupado ? 'Gerando…' : 'Mostrar QR'}
        </Botao>
      )}
      {erro && (
        <p className="erro-texto" role="alert">
          {erro}
        </p>
      )}
    </section>
  )
}
