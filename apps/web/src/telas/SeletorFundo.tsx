import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { Segmentado } from '../ui/base'
import { Icone } from '../ui/Icone'
import { FUNDOS, type Fundo, fundoDe, lePrefs, mudaFundo, type PrefsFundo, temProprio } from './fundoConversa'

const chave = (ws: string) => `broto:fundo:${ws}`
const EVENTO = 'broto-fundo'

function le(ws: string): PrefsFundo {
  try {
    return lePrefs(localStorage.getItem(chave(ws)))
  } catch {
    return lePrefs(null)
  }
}

/** As preferências de fundo deste workspace, acompanhando outras abas e outros seletores. */
export function useFundos(ws: string): [PrefsFundo, (p: PrefsFundo) => void] {
  const [p, setP] = useState(() => le(ws))
  useEffect(() => {
    setP(le(ws))
    const atualiza = () => setP(le(ws))
    window.addEventListener('storage', atualiza)
    window.addEventListener(EVENTO, atualiza)
    return () => {
      window.removeEventListener('storage', atualiza)
      window.removeEventListener(EVENTO, atualiza)
    }
  }, [ws])
  const guarda = (novo: PrefsFundo) => {
    setP(novo)
    try {
      localStorage.setItem(chave(ws), JSON.stringify(novo))
    } catch {
      // sem armazenamento: vale até recarregar
    }
    window.dispatchEvent(new Event(EVENTO))
  }
  return [p, guarda]
}

/** O botão do fundo no alto da conversa e o painel com as opções (ADR 0070). */
export function SeletorFundo({ ws, conversaId, cor }: { ws: string; conversaId: string; cor: string }) {
  const [prefs, guarda] = useFundos(ws)
  const [aberto, setAberto] = useState(false)
  const [escopo, setEscopo] = useState<'todas' | 'esta'>(() =>
    temProprio(prefs, conversaId) ? 'esta' : 'todas',
  )
  const caixa = useRef<HTMLDivElement>(null)
  const atual = fundoDe(prefs, conversaId)
  useEffect(() => {
    if (!aberto) return
    const fora = (e: MouseEvent) => {
      if (!caixa.current?.contains(e.target as Node)) setAberto(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false)
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', fora)
      document.removeEventListener('keydown', esc)
    }
  }, [aberto])
  return (
    <div className="seletor-fundo" ref={caixa}>
      <button
        type="button"
        className="busca-conversa-abre fundo-abre"
        aria-label="Fundo da conversa"
        title="Fundo da conversa"
        aria-expanded={aberto}
        onClick={() => setAberto((v) => !v)}
      >
        <Icone nome="paleta" tamanho={15} />
      </button>
      {aberto && (
        <div className="painel-fundo" role="dialog" aria-label="Fundo da conversa">
          <p className="painel-fundo-titulo">Fundo</p>
          <div className="amostras-fundo" role="radiogroup" aria-label="Fundo">
            {FUNDOS.map((f) => (
              // biome-ignore lint/a11y/useSemanticElements: amostra nossa; o rádio nativo não mostra o fundo
              <button
                key={f.id}
                type="button"
                role="radio"
                aria-checked={atual === f.id}
                className={`amostra-fundo ${atual === f.id ? 'marcada' : ''}`}
                onClick={() => guarda(mudaFundo(prefs, escopo, conversaId, f.id as Fundo))}
              >
                <span
                  className="fundo-conversa amostra"
                  data-fundo={f.id}
                  style={{ '--fundo-cor': cor } as CSSProperties}
                />
                <span>{f.nome}</span>
              </button>
            ))}
          </div>
          <Segmentado<'todas' | 'esta'>
            rotulo="Vale para"
            valor={escopo}
            opcoes={[
              { valor: 'todas', texto: 'Todas as conversas' },
              { valor: 'esta', texto: 'Só esta' },
            ]}
            muda={(e) => {
              setEscopo(e)
              // voltar para "todas" tira o fundo próprio desta conversa
              if (e === 'todas' && temProprio(prefs, conversaId))
                guarda(mudaFundo(prefs, 'todas', conversaId, prefs.todas))
            }}
          />
          <p className="discreto pequeno">Só você vê, e fica guardado neste navegador.</p>
        </div>
      )}
    </div>
  )
}
