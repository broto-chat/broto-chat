import type { VersaoClaudeCode as Versao } from '@broto/tipos/versoes'
import { type ReactNode, useState } from 'react'
import { claudeCode } from '../../../cliente/claudeCode'
import { useCarrega } from '../../../ganchos/carga'
import { avisa } from '../../../primitivas/Avisos'
import { Botao } from '../../../primitivas/base'

export function textoDaVersao(v: Versao): string {
  if (!v.instalada) return 'Não deu para ler a versão do claude desta máquina.'
  if (v.atrasada) return `Versão ${v.instalada}. A ${v.maisNova} já saiu.`
  if (!v.maisNova) return `Versão ${v.instalada}.`
  return `Versão ${v.instalada}, a mais nova.`
}

export function VersaoClaudeCode({ ws, pode, logo }: { ws: string; pode: boolean; logo: ReactNode }) {
  const [v, setV] = useState<Versao | null>(null)
  const [atualizando, setAtualizando] = useState(false)
  useCarrega(
    (vivo) =>
      claudeCode
        .versao(ws)
        .then((r) => vivo() && setV(r))
        .catch(() => {}),
    [ws],
  )
  if (!v) return null
  const atualiza = async () => {
    setAtualizando(true)
    try {
      const r = await claudeCode.atualiza(ws)
      setV(r)
      avisa(r.instalada ? `Claude Code na versão ${r.instalada}.` : 'Claude Code atualizado.')
    } catch (e) {
      avisa((e as Error).message, { erro: true })
    } finally {
      setAtualizando(false)
    }
  }
  return (
    <section className="grupo-apps">
      <h3>Claude Code neste servidor</h3>
      <ul className="lista-apps">
        <li className="linha-conta">
          {logo}
          <span className="item-textos">
            <span className="item-nome">
              Claude Code{' '}
              {v.atrasada && <span className="etiqueta papel-atencao">Atualização disponível</span>}
            </span>
            <span className="item-sub">{textoDaVersao(v)}</span>
          </span>
          {v.atrasada && pode && (
            <Botao pequeno disabled={atualizando} onClick={atualiza}>
              {atualizando ? 'Atualizando…' : 'Atualizar'}
            </Botao>
          )}
        </li>
      </ul>
    </section>
  )
}
