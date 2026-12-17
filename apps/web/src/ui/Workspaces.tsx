import { useState } from 'react'
import { api } from '../cliente/api'
import { vai } from '../cliente/rota'
import { muda, useEstado } from '../cliente/store'
import { Botao, Campo } from './base'
import { Icone } from './Icone'
import { MarcaWorkspace } from './MarcaWorkspace'
import { Modal } from './Modal'

/**
 * No alto da lista: em qual time a pessoa está e a troca para os outros, sem passar pelas
 * configurações. "Novo workspace" cria e já entra nele.
 */
export function SeletorWorkspace({ compacto = false }: { compacto?: boolean }) {
  const painel = useEstado((e) => e.painel)
  const conta = useEstado((e) => e.conta)
  const [aberto, setAberto] = useState(false)
  const [novo, setNovo] = useState(false)
  if (!painel || !conta?.pessoa) return null
  const atual = painel.workspace
  const todos = conta.workspaces ?? []
  // sem logo, quem pode mudar o workspace vê o pedido no quadradinho e no menu
  const pedeLogo = !atual.ajustes.logo && painel.permissoes.includes('workspace.ajustes')
  const cargo = (c: string) => (c === 'dono' ? 'Dono' : c === 'admin' ? 'Admin' : 'Membro')
  return (
    <div className={`seletor-workspace ${compacto ? 'compacto' : ''}`}>
      <button
        type="button"
        className="seletor-workspace-botao"
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-label={`Workspace ${atual.nome}. Trocar de workspace`}
        onClick={() => setAberto((v) => !v)}
      >
        <span className="marca-com-pedido">
          <MarcaWorkspace
            id={atual.id}
            simbolo={atual.ajustes.simbolo}
            logo={atual.ajustes.logo}
            tamanho={compacto ? 30 : 26}
          />
          {pedeLogo && (
            <span className="marca-pede-logo">
              <Icone nome="mais" tamanho={10} />
            </span>
          )}
        </span>
        {!compacto && (
          <>
            <span className="seletor-workspace-nome">{atual.nome}</span>
            <Icone nome="baixo" tamanho={14} />
          </>
        )}
      </button>
      {aberto && (
        <>
          {/* biome-ignore lint/a11y/noStaticElementInteractions: clicar fora fecha; Esc também */}
          <div
            className="fundo-transparente"
            onClick={() => setAberto(false)}
            onKeyDown={(e) => e.key === 'Escape' && setAberto(false)}
          />
          <div className="menu menu-workspaces" role="menu">
            <p className="menu-titulo">Seus workspaces</p>
            {todos.map((w) => (
              <button
                key={w.id}
                type="button"
                role="menuitemradio"
                aria-checked={w.id === atual.id}
                className={w.id === atual.id ? 'atual' : ''}
                onClick={() => {
                  setAberto(false)
                  if (w.id !== atual.id) vai(`/w/${w.id}`)
                }}
              >
                <MarcaWorkspace
                  id={w.id}
                  simbolo={(w.id === atual.id ? atual : w).ajustes?.simbolo}
                  logo={(w.id === atual.id ? atual : w).ajustes?.logo}
                  tamanho={24}
                />
                <span className="menu-workspace-textos">
                  <span className="menu-workspace-nome">{w.nome}</span>
                  <span className="menu-workspace-cargo">{cargo(w.cargo)}</span>
                </span>
                {w.id === atual.id && <Icone nome="ok" tamanho={15} />}
              </button>
            ))}
            <hr />
            {pedeLogo && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAberto(false)
                  vai(`/w/${atual.id}/ajustes/geral`)
                }}
              >
                <Icone nome="mais" tamanho={15} /> Adicionar logo
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAberto(false)
                setNovo(true)
              }}
            >
              <Icone nome="mais" tamanho={15} /> Novo workspace
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAberto(false)
                vai(`/w/${atual.id}/ajustes/geral`)
              }}
            >
              <Icone nome="ajustes" tamanho={15} /> Ajustes do workspace
            </button>
          </div>
        </>
      )}
      {novo && <NovoWorkspace fecha={() => setNovo(false)} />}
    </div>
  )
}

/** Criar um time separado e entrar nele. */
export function NovoWorkspace({ fecha }: { fecha: () => void }) {
  const [nome, setNome] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const cria = async () => {
    if (!nome.trim()) return
    setOcupado(true)
    setErro('')
    try {
      const w = await api.criaWorkspace(nome.trim())
      const c = await api.conta()
      muda(() => ({ conta: c }))
      fecha()
      vai(`/w/${w.id}`)
    } catch (x) {
      setErro((x as Error).message)
      setOcupado(false)
    }
  }
  return (
    <Modal
      titulo="Novo workspace"
      texto="Um time à parte, com agentes, conversas, arquivos e cofre próprios. Você entra como dono e a Seiva já chega para ajudar."
      fecha={fecha}
      rodape={
        <>
          <Botao tipo="fantasma" onClick={fecha}>
            Cancelar
          </Botao>
          <Botao tipo="principal" disabled={!nome.trim() || ocupado} onClick={cria}>
            {ocupado ? 'Criando…' : 'Criar e entrar'}
          </Botao>
        </>
      }
    >
      <form
        className="novo-workspace"
        onSubmit={(e) => {
          e.preventDefault()
          void cria()
        }}
      >
        <Campo rotulo="Nome do time" dica="Dá para mudar depois.">
          <input
            value={nome}
            maxLength={80}
            placeholder="Estúdio Norte"
            onChange={(e) => setNome(e.target.value)}
          />
        </Campo>
        {erro && <p className="erro-texto">{erro}</p>}
      </form>
    </Modal>
  )
}
