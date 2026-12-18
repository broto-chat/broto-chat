import type { VersaoClaudeCode as Versao } from '@broto/tipos/versoes'
import { type ReactNode, useState } from 'react'
import { claudeCode } from '../../../cliente/claudeCode'
import { codex } from '../../../cliente/codex'
import { useCarrega } from '../../../ganchos/carga'
import { avisa } from '../../../primitivas/Avisos'
import { Botao } from '../../../primitivas/base'

export function textoDaVersao(v: Versao, bin = 'claude'): string {
  if (!v.instalada) return `Não deu para ler a versão do ${bin} desta máquina.`
  if (v.atrasada) return `Versão ${v.instalada}. A ${v.maisNova} já saiu.`
  if (!v.maisNova) return `Versão ${v.instalada}.`
  return `Versão ${v.instalada}, a mais nova.`
}

export function VersaoClaudeCode({
  ws,
  pode,
  logo,
  programa = 'claude',
}: {
  ws: string
  pode: boolean
  logo: ReactNode
  programa?: 'claude' | 'codex'
}) {
  const cliente = programa === 'codex' ? codex : claudeCode
  const nome = programa === 'codex' ? 'Codex' : 'Claude Code'
  const [v, setV] = useState<Versao | null>(null)
  const [atualizando, setAtualizando] = useState(false)
  useCarrega(
    (vivo) =>
      cliente
        .versao(ws)
        .then((r) => vivo() && setV(r))
        .catch(() => {}),
    [ws, programa],
  )
  if (!v) return null
  const atualiza = async () => {
    setAtualizando(true)
    try {
      const r = await cliente.atualiza(ws)
      setV(r)
      avisa(r.instalada ? `${nome} na versão ${r.instalada}.` : `${nome} atualizado.`)
    } catch (e) {
      avisa((e as Error).message, { erro: true })
    } finally {
      setAtualizando(false)
    }
  }
  return (
    <section className="grupo-apps">
      <h3>{nome} neste servidor</h3>
      <ul className="lista-apps">
        <li className="linha-conta">
          {logo}
          <span className="item-textos">
            <span className="item-nome">
              {nome} {v.atrasada && <span className="etiqueta papel-atencao">Atualização disponível</span>}
            </span>
            <span className="item-sub">{textoDaVersao(v, programa)}</span>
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
