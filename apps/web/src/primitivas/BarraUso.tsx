import { Esqueleto } from './Estados'

export type NivelUso = 'livre' | 'ok' | 'perto' | 'no-teto'

export function nivelDoUso(usado: number, teto: number | null, avisarEm = 0.8): NivelUso {
  if (teto === null) return 'livre'
  if (teto <= 0 || usado >= teto) return 'no-teto'
  return usado / teto >= avisarEm ? 'perto' : 'ok'
}

const AVISO: Record<NivelUso, string> = {
  livre: 'Sem teto',
  ok: '',
  perto: 'Perto do teto',
  'no-teto': 'Parado no teto',
}

export function BarraUso({
  rotulo,
  usado,
  teto,
  formata = (v) => v.toLocaleString('pt-BR'),
  avisarEm = 0.8,
  carregando = false,
  erro = false,
  aoTentar,
}: {
  rotulo: string
  usado?: number
  teto?: number | null
  formata?: (v: number) => string
  avisarEm?: number
  carregando?: boolean
  erro?: boolean
  aoTentar?: () => void
}) {
  if (carregando) return <Esqueleto rotulo={`Carregando ${rotulo.toLowerCase()}`} linhas={2} />
  if (erro)
    return (
      <div className="barra-uso-caixa nivel-erro" role="alert">
        <span className="barra-uso-rotulo">{rotulo}</span>
        <span className="barra-uso-texto">
          Não deu para ler.{' '}
          {aoTentar && (
            <button type="button" className="barra-uso-tentar" onClick={aoTentar}>
              Tentar de novo
            </button>
          )}
        </span>
      </div>
    )
  if (usado === undefined) {
    return (
      <div className="barra-uso-caixa nivel-vazio">
        <span className="barra-uso-rotulo">{rotulo}</span>
        <span className="barra-uso-texto discreto">Nada usado ainda</span>
      </div>
    )
  }
  const limite = teto ?? null
  const nivel = nivelDoUso(usado, limite, avisarEm)
  const fracao = limite === null ? 0 : limite <= 0 ? 1 : Math.min(1, usado / limite)
  const pct = Math.round(fracao * 100)
  const valores = limite === null ? formata(usado) : `${formata(usado)} de ${formata(limite)}`
  const aviso = AVISO[nivel]
  return (
    <div className={`barra-uso-caixa nivel-${nivel}`}>
      <span className="barra-uso-rotulo">{rotulo}</span>
      <span className="barra-uso-texto">
        <strong>{valores}</strong>
        {aviso && <span className="barra-uso-aviso"> · {aviso}</span>}
      </span>
      {limite !== null && (
        <span
          className="barra-uso-trilho"
          role="progressbar"
          aria-label={rotulo}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          aria-valuetext={`${valores}, ${pct}%${aviso ? `. ${aviso}` : ''}`}
        >
          <span className="barra-uso-preenche" style={{ width: `${Math.max(2, fracao * 100)}%` }} />
        </span>
      )}
    </div>
  )
}
