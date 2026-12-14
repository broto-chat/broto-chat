import { type AppCatalogo, CATALOGO_APPS, type Conexao } from '@broto/tipos'
import { type FormEvent, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { api, type Ligacao, type NovaConexao } from '../api'
import { useEstado } from '../store'
import { Broto } from '../ui/Broto'
import { Botao, BotaoIcone, Campo, Etiqueta, Interruptor, type Papel, quando, Segmentado } from '../ui/base'
import { Icone } from '../ui/Icone'
import { Logo, temLogo } from '../ui/Logo'

export const ESTADO: Record<Conexao['estado'], { papel: Papel; texto: string }> = {
  nova: { papel: 'neutro', texto: 'nova' },
  ligada: { papel: 'pronto', texto: 'ligada' },
  'precisa-entrar': { papel: 'atencao', texto: 'precisa entrar' },
  erro: { papel: 'erro', texto: 'com erro' },
  desligada: { papel: 'neutro', texto: 'desligada' },
}

/** Ícone de um app: a inicial sobre a cor dele. */
export function IconeApp({ app, nome, tamanho = 36 }: { app: string; nome: string; tamanho?: number }) {
  const cor = CATALOGO_APPS.find((x) => x.id === app)?.cor ?? '#9d80f0'
  return (
    <span
      className="icone-app"
      style={{ width: tamanho, height: tamanho, '--cor-app': cor } as never}
      aria-hidden="true"
    >
      {app === 'mcp' ? (
        <Icone nome="tomada" tamanho={tamanho * 0.5} />
      ) : temLogo(app) ? (
        <Logo id={app} tamanho={Math.round(tamanho * 0.55)} />
      ) : (
        nome.charAt(0)
      )}
    </span>
  )
}

/** Janela para conectar um app do catálogo ou um servidor MCP próprio. */
export function ConectarApp({ app, fecha }: { app: string; fecha: () => void }) {
  const ws = useEstado((e) => e.ws) as string
  const agentes = useEstado((e) => e.painel?.agentes) ?? []
  const modelo = CATALOGO_APPS.find((a) => a.id === app)
  const proprio = !modelo
  const [nome, setNome] = useState(modelo?.nome ?? '')
  const [transporte, setTransporte] = useState<Conexao['transporte']>(modelo?.transporte ?? 'http')
  const [url, setUrl] = useState(modelo?.transporte === 'stdio' ? '' : (modelo?.url ?? ''))
  const [comando, setComando] = useState(
    modelo?.transporte === 'stdio' ? [modelo.url, ...(modelo.args ?? [])].join(' ') : '',
  )
  const [autenticacao, setAutenticacao] = useState<Conexao['autenticacao']>(modelo?.autenticacao ?? 'nenhuma')
  const [token, setToken] = useState('')
  // app do catálogo com outras entradas por token: '' é a autenticação padrão dele
  const [modoToken, setModoToken] = useState('')
  const [email, setEmail] = useState('')
  const modo = modelo?.modosToken?.find((m) => m.id === modoToken)
  const [clienteId, setClienteId] = useState('')
  const [clienteSegredo, setClienteSegredo] = useState('')
  const [quem, setQuem] = useState<string[]>(() => agentes.map((a) => a.id))
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const [feito, setFeito] = useState<Ligacao | null>(null)

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fecha()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [fecha])

  const conecta = async (e: FormEvent) => {
    e.preventDefault()
    setErro('')
    setOcupado(true)
    const partes = comando.trim().split(/\s+/).filter(Boolean)
    const d: NovaConexao = {
      app: modelo?.id ?? 'mcp',
      nome: nome.trim() || modelo?.nome || 'App',
      agentes: quem,
      ...(proprio || modelo?.transporte === 'stdio'
        ? transporte === 'stdio'
          ? { transporte, url: partes[0] ?? '', args: partes.slice(1) }
          : { transporte, url: url.trim() }
        : {}),
      ...(proprio ? { autenticacao } : {}),
      ...(token.trim() ? { token: token.trim() } : {}),
      ...(modo ? { modoToken: modo.id, ...(modo.email ? { email: email.trim() } : {}) } : {}),
      ...(clienteId.trim() ? { clienteId: clienteId.trim() } : {}),
      ...(clienteSegredo.trim() ? { clienteSegredo: clienteSegredo.trim() } : {}),
    }
    try {
      const r = await api.criaConexao(ws, d)
      setFeito(r)
      if (r.entrar) {
        try {
          window.open(r.entrar, '_blank', 'noopener')
        } catch {
          // sem janela: o link fica na tela
        }
      }
    } catch (x) {
      setErro((x as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  const precisaToken = autenticacao === 'token' || Boolean(modo)
  const oauth = autenticacao === 'oauth' && !modo
  // no body: dentro de páginas com rolagem própria o fixed não cobre a tela
  return createPortal(
    // biome-ignore lint/a11y/noStaticElementInteractions: clicar fora fecha; o teclado fecha com Esc
    <div className="fundo-modal" onMouseDown={(e) => e.target === e.currentTarget && fecha()}>
      <dialog open className="modal modal-medio" aria-label={`Conectar ${nome || 'app'}`}>
        <header className="modal-topo">
          <IconeApp app={modelo?.id ?? 'mcp'} nome={nome || 'MCP'} tamanho={40} />
          <div>
            <h2>{proprio ? 'Servidor MCP próprio' : `Conectar ${modelo.nome}`}</h2>
            <p className="discreto">{proprio ? 'Qualquer app que fale MCP.' : modelo.descricao}</p>
          </div>
          <BotaoIcone icone="x" rotulo="Fechar" onClick={fecha} />
        </header>
        {feito ? (
          <Resultado ligacao={feito} fecha={fecha} />
        ) : (
          <form onSubmit={conecta}>
            <div className="modal-corpo">
              {proprio && (
                <>
                  <Campo rotulo="Nome">
                    <input
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      required
                      placeholder="Meu CRM"
                    />
                  </Campo>
                  <div>
                    <p className="campo-rotulo">Onde ele roda</p>
                    <Segmentado
                      rotulo="Onde ele roda"
                      valor={transporte}
                      opcoes={[
                        { valor: 'http', texto: 'Na internet (https)' },
                        { valor: 'stdio', texto: 'No seu computador (comando)' },
                      ]}
                      muda={setTransporte}
                    />
                  </div>
                </>
              )}
              {(proprio || modelo?.transporte === 'stdio') &&
                (transporte === 'http' ? (
                  <Campo rotulo="Endereço do servidor">
                    <input
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      required
                      type="url"
                      className="mono"
                      placeholder="https://mcp.exemplo.com/mcp"
                    />
                  </Campo>
                ) : (
                  <Campo
                    rotulo="Comando"
                    dica="Roda na máquina do broto, com as permissões dela. Só conecte o que você confia."
                  >
                    <input
                      value={comando}
                      onChange={(e) => setComando(e.target.value)}
                      required
                      className="mono"
                      placeholder="npx -y @modelcontextprotocol/server-filesystem ~/Documentos"
                    />
                  </Campo>
                ))}
              {proprio && transporte === 'http' && (
                <div>
                  <p className="campo-rotulo">Como entra</p>
                  <Segmentado
                    rotulo="Como entra"
                    valor={autenticacao}
                    opcoes={[
                      { valor: 'nenhuma', texto: 'Aberto' },
                      { valor: 'token', texto: 'Token' },
                      { valor: 'oauth', texto: 'Entrar com a conta' },
                    ]}
                    muda={setAutenticacao}
                  />
                </div>
              )}
              {modelo?.modosToken && (
                <div>
                  <p className="campo-rotulo">Como entra</p>
                  <Segmentado
                    rotulo="Como entra"
                    valor={modoToken}
                    opcoes={[
                      { valor: '', texto: modelo.autenticacao === 'oauth' ? 'Entrar com a conta' : 'Padrão' },
                      ...modelo.modosToken.map((m) => ({ valor: m.id, texto: m.rotulo })),
                    ]}
                    muda={setModoToken}
                  />
                </div>
              )}
              {modo?.email && (
                <Campo rotulo="E-mail da conta">
                  <input
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    type="email"
                    autoComplete="off"
                  />
                </Campo>
              )}
              {precisaToken && (
                <Campo
                  rotulo={modo && !modo.email ? 'Chave' : 'Token'}
                  dica={modo?.ajuda ?? modelo?.ajudaToken ?? 'Vai no cabeçalho Authorization, como Bearer.'}
                >
                  <input
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    required
                    type="password"
                    autoComplete="off"
                    className="mono"
                  />
                </Campo>
              )}
              {oauth && (
                <>
                  <p className="discreto pequeno">
                    <Icone nome="cadeado" tamanho={12} className="inline" /> Ao conectar, abre a página de
                    entrada do {nome || 'app'}. Depois você volta para cá sozinho.
                  </p>
                  {modelo?.ajudaOauth && <p className="discreto pequeno">{modelo.ajudaOauth}</p>}
                  {(modelo?.precisaCliente || proprio) && (
                    <details open={Boolean(modelo?.precisaCliente)} className="detalhes-cliente">
                      <summary>
                        {modelo?.precisaCliente
                          ? 'Client ID e secret (obrigatórios)'
                          : 'Tenho client ID e secret'}
                      </summary>
                      {modelo?.precisaCliente && <p className="discreto pequeno">{modelo.precisaCliente}</p>}
                      <div className="grade-2">
                        <Campo rotulo="Client ID">
                          <input
                            value={clienteId}
                            onChange={(e) => setClienteId(e.target.value)}
                            required={Boolean(modelo?.precisaCliente)}
                            className="mono"
                          />
                        </Campo>
                        <Campo rotulo="Client secret">
                          <input
                            value={clienteSegredo}
                            onChange={(e) => setClienteSegredo(e.target.value)}
                            type="password"
                            autoComplete="off"
                            className="mono"
                          />
                        </Campo>
                      </div>
                    </details>
                  )}
                </>
              )}
              <fieldset className="quem-usa" aria-label="Quem pode usar">
                <p className="campo-rotulo">Quem pode usar</p>
                <div className="filtros">
                  {agentes.map((a) => {
                    const sel = quem.includes(a.id)
                    return (
                      <button
                        key={a.id}
                        type="button"
                        aria-pressed={sel}
                        className={`pilula pilula-agente ${sel ? 'sel' : ''}`}
                        onClick={() => setQuem((q) => (sel ? q.filter((x) => x !== a.id) : [...q, a.id]))}
                      >
                        <Broto cor={a.cor} agenteId={a.id} expressao={a.expressao} tamanho={18} /> {a.nome}
                      </button>
                    )
                  })}
                </div>
                <p className="discreto pequeno">
                  O que só lê roda direto; o que muda algo no {nome || 'app'} pede o seu ok, pela regra de
                  aprovações.
                </p>
              </fieldset>
            </div>
            <footer className="modal-rodape">
              {erro && <span className="erro-texto">{erro}</span>}
              <span className="espaco" />
              <Botao tipo="fantasma" onClick={fecha}>
                Cancelar
              </Botao>
              <Botao tipo="principal" type="submit" icone="tomada" disabled={ocupado}>
                {ocupado ? 'Conectando…' : oauth ? 'Conectar e entrar' : 'Conectar'}
              </Botao>
            </footer>
          </form>
        )}
      </dialog>
    </div>,
    document.body,
  )
}

function Resultado({ ligacao, fecha }: { ligacao: Ligacao; fecha: () => void }) {
  const c = useEstado((e) => e.painel?.conexoes.find((x) => x.id === ligacao.conexao.id)) ?? ligacao.conexao
  return (
    <>
      <div className="modal-corpo resultado-conexao">
        {c.estado === 'ligada' ? (
          <>
            <Broto cor="vert" estado="respondeu" tamanho={104} interativo />
            <h3>{c.nome} está ligado</h3>
            <p className="discreto">
              {c.ferramentas.length} {c.ferramentas.length === 1 ? 'ferramenta' : 'ferramentas'} para os
              agentes. Peça, por exemplo: "use o {c.nome} para…".
            </p>
            <ListaFerramentas conexao={c} />
          </>
        ) : ligacao.entrar && c.estado !== 'erro' ? (
          <>
            <Broto cor="ouro" estado="esperando" tamanho={104} interativo />
            <h3>Falta entrar na sua conta</h3>
            <p className="discreto">
              Abrimos a página de entrada do {c.nome}. Se ela não abriu, use o botão.
            </p>
            <a className="botao botao-principal" href={ligacao.entrar} target="_blank" rel="noreferrer">
              <Icone nome="link" tamanho={16} /> Entrar no {c.nome}
            </a>
          </>
        ) : (
          <>
            <Broto cor="rose" estado="falhou" tamanho={104} interativo />
            <h3>Não consegui ligar</h3>
            <p className="erro-texto">{c.erro ?? 'Erro desconhecido.'}</p>
            <p className="discreto pequeno">
              A conexão ficou salva: corrija em Configurações › Apps e teste de novo.
            </p>
          </>
        )}
      </div>
      <footer className="modal-rodape">
        <span className="espaco" />
        <Botao tipo="principal" onClick={fecha}>
          Pronto
        </Botao>
      </footer>
    </>
  )
}

export function ListaFerramentas({ conexao }: { conexao: Conexao }) {
  if (!conexao.ferramentas.length) return null
  return (
    <ul className="lista-ferramentas-app">
      {conexao.ferramentas.slice(0, 60).map((f) => (
        <li key={f.nome}>
          <code>{f.nome}</code>
          <span className="discreto">{f.titulo !== f.nome ? f.titulo : f.descricao.split('.')[0]}</span>
          <span className="espaco" />
          {f.destrutiva ? (
            <Etiqueta papel="risco">pede ok</Etiqueta>
          ) : f.soLeitura ? (
            <Etiqueta papel="neutro">só lê</Etiqueta>
          ) : (
            <Etiqueta papel="atencao">muda algo</Etiqueta>
          )}
        </li>
      ))}
    </ul>
  )
}
