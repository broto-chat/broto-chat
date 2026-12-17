import type { PonteApp, ServidoresDoApp } from '@broto/tipos'
import { type FormEvent, useEffect, useState } from 'react'
import { Botao } from '../ui/base'
import { Icone } from '../ui/Icone'

/** A ponte do app de computador para trocar de servidor. Fora do app, ou em app antigo, não existe. */
export const ponteServidor = () => (window as unknown as { brotoApp?: PonteApp }).brotoApp?.servidor ?? null

export interface OpcaoServidor {
  valor: string
  nome: string
  detalhe: string
}

export const semProtocolo = (e: string) => e.replace(/^https?:\/\//, '')

/** Este computador primeiro, depois os servidores de fora já usados. */
export function opcoesDeServidor(d: ServidoresDoApp): OpcaoServidor[] {
  return [
    { valor: 'local', nome: 'Este computador', detalhe: 'Os dados ficam aqui' },
    ...d.lista.map((e) => ({ valor: e, nome: semProtocolo(e), detalhe: 'Servidor' })),
  ]
}

export function nomeDoAtual(atual: string | null) {
  if (atual === 'local') return 'Este computador'
  return atual ? semProtocolo(atual) : 'Outro lugar'
}

export function TrocaServidorVista({
  dados,
  aberto,
  indo,
  erro,
  endereco,
  aoAbrir,
  aoEscolher,
  aoDigitar,
  aoConectar,
}: {
  dados: ServidoresDoApp
  aberto: boolean
  /** o valor para onde está indo, enquanto troca */
  indo: string | null
  erro: string
  endereco: string
  aoAbrir: () => void
  aoEscolher: (valor: string) => void
  aoDigitar: (t: string) => void
  aoConectar: (e: FormEvent) => void
}) {
  return (
    <div className={`troca-servidor${aberto ? ' aberto' : ''}`}>
      <button type="button" className="troca-servidor-atual" aria-expanded={aberto} onClick={aoAbrir}>
        <Icone nome={dados.atual === 'local' ? 'computador' : 'globo'} tamanho={14} />
        <span className="troca-servidor-nome">{nomeDoAtual(dados.atual)}</span>
        <span className="troca-servidor-trocar">{aberto ? 'Fechar' : 'Trocar'}</span>
      </button>
      {aberto && (
        <div className="troca-servidor-painel">
          <ul className="troca-servidor-lista">
            {opcoesDeServidor(dados).map((o) => {
              const atual = o.valor === dados.atual
              return (
                <li key={o.valor}>
                  <button
                    type="button"
                    className={`troca-servidor-opcao${atual ? ' atual' : ''}`}
                    aria-current={atual || undefined}
                    disabled={indo !== null}
                    onClick={() => aoEscolher(o.valor)}
                  >
                    <Icone nome={o.valor === 'local' ? 'computador' : 'globo'} tamanho={16} />
                    <span className="troca-servidor-texto">
                      <strong>{o.nome}</strong>
                      <span>{indo === o.valor ? 'Conectando…' : atual ? 'Aqui agora' : o.detalhe}</span>
                    </span>
                    {atual && <Icone nome="ok" tamanho={14} />}
                  </button>
                </li>
              )
            })}
          </ul>
          <form className="troca-servidor-novo" onSubmit={aoConectar}>
            <input
              value={endereco}
              onChange={(e) => aoDigitar(e.target.value)}
              placeholder="Outro endereço, como broto.suaempresa.com"
              aria-label="Endereço do servidor"
              inputMode="url"
              autoCapitalize="off"
              spellCheck={false}
              disabled={indo !== null}
            />
            <Botao type="submit" pequeno disabled={indo !== null || !endereco.trim()}>
              {indo !== null && !opcoesDeServidor(dados).some((o) => o.valor === indo) ? 'Conectando…' : 'Ir'}
            </Botao>
          </form>
          {erro && (
            <p className="erro-texto" role="alert">
              {erro}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * Só dentro do app de computador: mostra onde o login vai entrar e troca entre este computador e
 * os servidores de fora. O app carrega o login do outro lado; cada lado tem as próprias contas.
 */
export function TrocaServidor() {
  const [dados, setDados] = useState<ServidoresDoApp | null>(null)
  const [aberto, setAberto] = useState(false)
  const [indo, setIndo] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const [endereco, setEndereco] = useState('')

  useEffect(() => {
    const p = ponteServidor()
    if (!p) return
    let vivo = true
    p.lista()
      .then((d) => vivo && setDados(d))
      .catch(() => {})
    return () => {
      vivo = false
    }
  }, [])

  if (!dados) return null
  const vai = async (valor: string) => {
    const p = ponteServidor()
    if (!p || valor === dados.atual) return
    setErro('')
    setIndo(valor)
    try {
      const r = await p.troca(valor)
      // deu certo: o app já está carregando o login do outro lado
      if (!r.ok) setErro(r.erro ?? 'Não deu para trocar agora.')
    } catch (x) {
      setErro((x as Error).message || 'Não deu para trocar agora.')
    } finally {
      setIndo(null)
    }
  }
  return (
    <TrocaServidorVista
      dados={dados}
      aberto={aberto}
      indo={indo}
      erro={erro}
      endereco={endereco}
      aoAbrir={() => setAberto(!aberto)}
      aoEscolher={vai}
      aoDigitar={setEndereco}
      aoConectar={(e) => {
        e.preventDefault()
        void vai(endereco.trim())
      }}
    />
  )
}
