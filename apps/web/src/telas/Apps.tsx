import { type AppCatalogo, appOficial, CATALOGO_APPS, type Conexao, valeLeitura } from '@broto/tipos'
import { type FormEvent, useState } from 'react'
import { createPortal } from 'react-dom'
import { api, type Ligacao, type NovaConexao } from '../cliente/api'
import { useEstado } from '../cliente/store'
import { useEvento } from '../ganchos/evento'
import { useQuandoMuda } from '../ganchos/quandoMuda'
import { avisa } from '../primitivas/Avisos'
import { Broto } from '../primitivas/Broto'
import {
  Botao,
  BotaoIcone,
  Campo,
  Etiqueta,
  Interruptor,
  type Papel,
  quando,
  Segmentado,
} from '../primitivas/base'
import { Escolha } from '../primitivas/Escolha'
import { Icone } from '../primitivas/Icone'
import { Logo, temLogo } from '../primitivas/Logo'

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

/** Um cabeçalho em edição: a chave estável é só para a lista do React. */
interface LinhaCabecalho {
  chave: number
  nome: string
  valor: string
}

/** Como a conexão entra, como a pessoa escolhe na tela. */
type ComoEntra = 'automatico' | 'nenhuma' | 'token' | 'oauth' | 'oauth-proprio' | `modo:${string}`

/**
 * Janela para conectar um app do catálogo ou um servidor MCP próprio. Com `base`, conecta outra
 * conta do mesmo app (outro nome, outra credencial); com `reconectar`, entra de novo na conexão
 * que já existe (troca token, app OAuth ou cabeçalhos) sem perder quem usa.
 */
export function ConectarApp({
  app,
  fecha,
  base,
  reconectar,
}: {
  app: string
  fecha: () => void
  base?: Conexao
  reconectar?: Conexao
}) {
  const ws = useEstado((e) => e.ws) as string
  const agentes = useEstado((e) => e.painel?.agentes) ?? []
  const origem = reconectar ?? base
  const modelo = CATALOGO_APPS.find((a) => a.id === (origem?.app ?? app))
  const proprio = !modelo
  const stdio = (origem?.transporte ?? modelo?.transporte) === 'stdio'
  const [nome, setNome] = useState(reconectar ? reconectar.nome : base ? '' : (modelo?.nome ?? ''))
  const [transporte, setTransporte] = useState<Conexao['transporte']>(
    origem?.transporte ?? modelo?.transporte ?? 'http',
  )
  const [url, setUrl] = useState(
    origem?.transporte === 'http' ? origem.url : modelo?.transporte === 'stdio' ? '' : (modelo?.url ?? ''),
  )
  const [comando, setComando] = useState(
    origem?.transporte === 'stdio'
      ? [origem.url, ...origem.args].join(' ')
      : modelo?.transporte === 'stdio'
        ? [modelo.url, ...(modelo.args ?? [])].join(' ')
        : '',
  )
  const inicial: ComoEntra = origem
    ? origem.autenticacao === 'github-app'
      ? 'token'
      : origem.autenticacao
    : proprio
      ? 'automatico'
      : modelo.autenticacao === 'github-app'
        ? 'token'
        : modelo.autenticacao
  const [como, setComo] = useState<ComoEntra>(inicial)
  const [token, setToken] = useState('')
  const [email, setEmail] = useState('')
  const [clienteId, setClienteId] = useState('')
  const [clienteSegredo, setClienteSegredo] = useState('')
  const [cabecalhos, setCabecalhos] = useState<LinhaCabecalho[]>(() =>
    (origem?.cabecalhos ?? []).map((n, i) => ({ chave: i + 1, nome: n, valor: '' })),
  )
  // reconectar: os cabeçalhos guardados ficam como estão, até a pessoa pedir para trocar
  const [trocaCabecalhos, setTrocaCabecalhos] = useState(!reconectar)
  const [avancado, setAvancado] = useState(Boolean(proprio && !reconectar))
  const [quem, setQuem] = useState<string[]>(() =>
    base
      ? agentes.filter((a) => (a.acessos[`app:${base.id}`] ?? 'nenhum') !== 'nenhum').map((a) => a.id)
      : agentes.map((a) => a.id),
  )
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const [feito, setFeito] = useState<Ligacao | null>(null)

  useEvento('janela', 'keydown', (e) => e.key === 'Escape' && fecha())

  const modo = como.startsWith('modo:') ? modelo?.modosToken?.find((m) => `modo:${m.id}` === como) : undefined
  const precisaToken = como === 'token' || Boolean(modo)
  const oauth = como === 'oauth' || como === 'oauth-proprio'
  const http = transporte === 'http' && !stdio

  // as formas de entrar que este app aceita
  const opcoesComo: { valor: ComoEntra; texto: string }[] = reconectar
    ? []
    : proprio
      ? transporte === 'http'
        ? [
            { valor: 'automatico', texto: 'Automático' },
            { valor: 'token', texto: 'Chave de API' },
            { valor: 'oauth-proprio', texto: 'App OAuth próprio' },
          ]
        : []
      : [
          ...(modelo.autenticacao === 'oauth'
            ? [{ valor: 'oauth' as ComoEntra, texto: 'Entrar com a conta' }]
            : modelo.autenticacao === 'token'
              ? [{ valor: 'token' as ComoEntra, texto: 'Chave de API' }]
              : []),
          ...(modelo.modosToken ?? []).map((m) => ({ valor: `modo:${m.id}` as ComoEntra, texto: m.rotulo })),
          ...(modelo.autenticacao === 'oauth' && !modelo.precisaCliente
            ? [{ valor: 'oauth-proprio' as ComoEntra, texto: 'App OAuth próprio' }]
            : []),
        ]

  const listaCabecalhos = () =>
    cabecalhos.map((h) => ({ nome: h.nome.trim(), valor: h.valor })).filter((h) => h.nome || h.valor)

  const conecta = async (e: FormEvent) => {
    e.preventDefault()
    setErro('')
    setOcupado(true)
    try {
      const hs = http && trocaCabecalhos ? listaCabecalhos() : undefined
      const credenciais = {
        ...(token.trim() ? { token: token.trim() } : {}),
        ...(modo?.email && email.trim() ? { email: email.trim() } : {}),
        ...(clienteId.trim() ? { clienteId: clienteId.trim() } : {}),
        ...(clienteSegredo.trim() ? { clienteSegredo: clienteSegredo.trim() } : {}),
      }
      if (reconectar) {
        const r = await api.reconectaConexao(ws, reconectar.id, {
          ...credenciais,
          ...(hs ? { cabecalhos: hs } : {}),
        })
        setFeito(r)
        abreEntrada(r)
        return
      }
      const partes = comando.trim().split(/\s+/).filter(Boolean)
      const autenticacao: NovaConexao['autenticacao'] | undefined =
        como === 'oauth-proprio'
          ? 'oauth'
          : como === 'automatico' || como === 'nenhuma' || como === 'token' || como === 'oauth'
            ? como
            : undefined
      const d: NovaConexao = {
        app: modelo?.id ?? 'mcp',
        ...(nome.trim() ? { nome: nome.trim() } : !proprio ? { nome: modelo.nome } : {}),
        agentes: quem,
        ...(proprio || stdio
          ? transporte === 'stdio' || stdio
            ? { transporte: 'stdio' as const, url: partes[0] ?? '', args: partes.slice(1) }
            : { transporte, url: url.trim() }
          : url.trim() && url.trim() !== modelo.url
            ? { url: url.trim() }
            : {}),
        ...(proprio || (autenticacao && autenticacao !== modelo.autenticacao) ? { autenticacao } : {}),
        ...credenciais,
        ...(modo ? { modoToken: modo.id } : {}),
        ...(hs?.length ? { cabecalhos: hs } : {}),
      }
      const r = await api.criaConexao(ws, d)
      setFeito(r)
      abreEntrada(r)
    } catch (x) {
      setErro((x as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  const abreEntrada = (r: Ligacao) => {
    if (!r.entrar) return
    try {
      window.open(r.entrar, '_blank', 'noopener')
    } catch {
      // sem janela: o link fica na tela
    }
  }

  const nomeApp = modelo?.nome ?? (nome || 'app')
  const titulo = reconectar
    ? `Reconectar ${reconectar.nome}`
    : base
      ? `Outra conta do ${base.nome}`
      : proprio
        ? 'Conectar pelo endereço'
        : `Conectar ${modelo.nome}`
  const subtitulo = reconectar
    ? reconectar.autenticacao === 'oauth'
      ? 'Abre a página de entrada de novo. Quem usa e as ferramentas continuam iguais.'
      : 'Troque o que precisar. Quem usa e as ferramentas continuam iguais.'
    : base
      ? 'Entre numa conta que ainda não está conectada: o broto não consegue conferir qual é.'
      : proprio
        ? 'Qualquer servidor que fale MCP.'
        : modelo.descricao

  // no body: dentro de páginas com rolagem própria o fixed não cobre a tela
  return createPortal(
    // biome-ignore lint/a11y/noStaticElementInteractions: clicar fora fecha; o teclado fecha com Esc
    <div className="fundo-modal" onMouseDown={(e) => e.target === e.currentTarget && fecha()}>
      <dialog open className="modal modal-medio" aria-label={titulo}>
        <header className="modal-topo">
          <IconeApp app={modelo?.id ?? 'mcp'} nome={nome || 'MCP'} tamanho={40} />
          <div>
            <h2>{titulo}</h2>
            <p className="discreto">{subtitulo}</p>
          </div>
          <BotaoIcone icone="x" rotulo="Fechar" onClick={fecha} />
        </header>
        {feito ? (
          <Resultado ligacao={feito} fecha={fecha} />
        ) : (
          <form onSubmit={conecta}>
            <div className="modal-corpo">
              {proprio && !reconectar && !base && (
                <div>
                  <p className="campo-rotulo">Onde ele roda</p>
                  <Segmentado
                    rotulo="Onde ele roda"
                    valor={transporte}
                    opcoes={[
                      { valor: 'http', texto: 'Na internet (https)' },
                      { valor: 'stdio', texto: 'No seu computador (comando)' },
                    ]}
                    muda={(v) => {
                      setTransporte(v)
                      if (v === 'stdio') setComo('nenhuma')
                      else setComo('automatico')
                    }}
                  />
                </div>
              )}
              {!reconectar &&
                (proprio || stdio) &&
                (transporte === 'http' && !stdio ? (
                  <Campo rotulo="Endereço do servidor MCP">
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
              {(base || (!reconectar && !proprio && !stdio)) && !avancado && (
                <Campo rotulo="Nome" dica="Para saber qual conta é qual, ex.: GitHub da empresa.">
                  <input
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    required={Boolean(base)}
                    placeholder={base ? `${base.nome} (outra conta)` : modelo?.nome}
                  />
                </Campo>
              )}
              {opcoesComo.length > 1 && (
                <div>
                  <p className="campo-rotulo">Como entrar</p>
                  <Segmentado rotulo="Como entrar" valor={como} opcoes={opcoesComo} muda={setComo} />
                </div>
              )}
              {como === 'automatico' && !reconectar && (
                <p className="discreto pequeno">
                  Liga direto se o servidor for aberto. Se ele pedir conta, abre a página de entrada.
                </p>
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
                  rotulo={modo && !modo.email ? 'Chave' : 'Chave de API'}
                  dica={
                    modo?.ajuda ??
                    modelo?.ajudaToken ??
                    'Vai no cabeçalho Authorization, como Bearer. Para outro cabeçalho, use as configurações avançadas.'
                  }
                >
                  <div className="campo-com-acao">
                    <input
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                      required={!reconectar}
                      type="password"
                      autoComplete="off"
                      className="mono"
                      placeholder={
                        reconectar ? 'Cole o token novo, ou deixe vazio para manter o atual' : undefined
                      }
                    />
                    {modelo?.linkToken && !modo && (
                      <a
                        className="botao botao-secundario botao-p"
                        href={modelo.linkToken}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Icone nome="externo" tamanho={14} /> Criar token
                      </a>
                    )}
                  </div>
                </Campo>
              )}
              {oauth && (
                <>
                  <p className="discreto pequeno">
                    <Icone nome="cadeado" tamanho={12} className="inline" /> Ao conectar, abre a página de
                    entrada do {nomeApp}. Depois você volta para cá sozinho.
                  </p>
                  {modelo?.ajudaOauth && !reconectar && (
                    <p className="discreto pequeno">{modelo.ajudaOauth}</p>
                  )}
                  {(modelo?.precisaCliente ||
                    como === 'oauth-proprio' ||
                    (reconectar && como === 'oauth')) && (
                    <details
                      open={Boolean(modelo?.precisaCliente || como === 'oauth-proprio')}
                      className="detalhes-cliente"
                    >
                      <summary>
                        {modelo?.precisaCliente
                          ? 'Client ID e secret (obrigatórios)'
                          : reconectar
                            ? 'Trocar o app OAuth (client ID e secret)'
                            : 'Client ID e secret do seu app OAuth'}
                      </summary>
                      {modelo?.precisaCliente && <p className="discreto pequeno">{modelo.precisaCliente}</p>}
                      <p className="discreto pequeno">
                        Endereço de retorno para cadastrar no app:{' '}
                        <code>{`${location.origin}/api/oauth/retorno`}</code>
                      </p>
                      <div className="grade-2">
                        <Campo rotulo="Client ID">
                          <input
                            value={clienteId}
                            onChange={(e) => setClienteId(e.target.value)}
                            required={
                              Boolean(modelo?.precisaCliente || como === 'oauth-proprio') && !reconectar
                            }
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

              {avancado && (
                <section className="avancado-conexao" aria-label="Configurações avançadas">
                  {!reconectar && (
                    <Campo
                      rotulo="Nome"
                      dica={proprio ? 'Vem do servidor quando vazio.' : 'Para saber qual conta é qual.'}
                    >
                      <input
                        value={nome}
                        onChange={(e) => setNome(e.target.value)}
                        required={Boolean(base)}
                        placeholder={proprio ? 'Ex.: Suporte' : (modelo?.nome ?? '')}
                      />
                    </Campo>
                  )}
                  {!reconectar && !proprio && !stdio && modelo.enderecos && (
                    <div>
                      <p className="campo-rotulo">Região</p>
                      <Escolha
                        rotulo="Região"
                        valor={modelo.enderecos.find((x) => x.url === url)?.url ?? ''}
                        vazio="Endereço próprio"
                        cheia
                        opcoes={modelo.enderecos.map((x) => ({ valor: x.url, rotulo: x.rotulo }))}
                        muda={setUrl}
                      />
                    </div>
                  )}
                  {!reconectar && !proprio && !stdio && (
                    <Campo rotulo="Endereço do servidor MCP" dica="Só mude se o app usar outro endereço.">
                      <input
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        type="url"
                        className="mono"
                      />
                    </Campo>
                  )}
                  {http && (
                    <div className="cabecalhos-conexao">
                      <p className="campo-rotulo">Cabeçalhos da requisição</p>
                      <p className="discreto pequeno">
                        Para uma chave que vai em outro cabeçalho, ou um gateway na frente do servidor. A
                        maioria dos servidores não precisa.
                      </p>
                      {!trocaCabecalhos ? (
                        <p className="discreto pequeno">
                          Envia hoje: {(reconectar?.cabecalhos ?? []).join(', ') || 'nenhum'}.{' '}
                          <button
                            type="button"
                            className="link-botao"
                            onClick={() => setTrocaCabecalhos(true)}
                          >
                            Trocar os cabeçalhos
                          </button>
                        </p>
                      ) : (
                        <>
                          {cabecalhos.length > 0 && (
                            <ul className="lista-cabecalhos">
                              {cabecalhos.map((h, i) => (
                                <li key={h.chave}>
                                  <input
                                    aria-label={`Nome do cabeçalho ${i + 1}`}
                                    value={h.nome}
                                    placeholder="X-API-Key"
                                    className="mono"
                                    onChange={(e) =>
                                      setCabecalhos((l) =>
                                        l.map((x) =>
                                          x.chave === h.chave ? { ...x, nome: e.target.value } : x,
                                        ),
                                      )
                                    }
                                  />
                                  <input
                                    aria-label={`Valor do cabeçalho ${i + 1}`}
                                    value={h.valor}
                                    type="password"
                                    autoComplete="off"
                                    className="mono"
                                    required={Boolean(h.nome.trim())}
                                    onChange={(e) =>
                                      setCabecalhos((l) =>
                                        l.map((x) =>
                                          x.chave === h.chave ? { ...x, valor: e.target.value } : x,
                                        ),
                                      )
                                    }
                                  />
                                  <BotaoIcone
                                    icone="x"
                                    rotulo={`Remover cabeçalho ${i + 1}`}
                                    onClick={() => setCabecalhos((l) => l.filter((x) => x.chave !== h.chave))}
                                  />
                                </li>
                              ))}
                            </ul>
                          )}
                          <Botao
                            pequeno
                            tipo="secundario"
                            icone="mais"
                            disabled={cabecalhos.length >= 20}
                            onClick={() =>
                              setCabecalhos((l) => [
                                ...l,
                                { chave: Math.max(0, ...l.map((x) => x.chave)) + 1, nome: '', valor: '' },
                              ])
                            }
                          >
                            Adicionar cabeçalho
                          </Botao>
                        </>
                      )}
                    </div>
                  )}
                </section>
              )}

              {!reconectar && (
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
                    Começam só lendo; o agente principal também pode mudar algo no {nomeApp}, sempre com o seu
                    ok. Depois, em Quem usa, você abre ou fecha para cada agente.
                  </p>
                </fieldset>
              )}
            </div>
            <footer className="modal-rodape">
              {(http || !proprio) && (
                <button type="button" className="link-botao" onClick={() => setAvancado((v) => !v)}>
                  <Icone nome="filtro" tamanho={14} className="inline" />{' '}
                  {avancado ? 'Ocultar configurações avançadas' : 'Configurações avançadas'}
                </button>
              )}
              {erro && <span className="erro-texto">{erro}</span>}
              <span className="espaco" />
              <Botao tipo="fantasma" onClick={fecha}>
                Cancelar
              </Botao>
              <Botao tipo="principal" type="submit" icone="tomada" disabled={ocupado}>
                {ocupado
                  ? 'Conectando…'
                  : reconectar
                    ? oauth
                      ? 'Entrar de novo'
                      : 'Reconectar'
                    : oauth
                      ? 'Conectar e entrar'
                      : 'Conectar'}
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

/**
 * As ferramentas do app e o que cada uma vale para quem tem acesso "Ler": a mesma regra do
 * servidor. Fora dos apps oficiais, só conta como leitura o que alguém marcou aqui; ferramenta que
 * mudou deixa de contar até alguém rever.
 */
export function ListaFerramentas({ conexao }: { conexao: Conexao }) {
  const ws = useEstado((e) => e.ws) as string
  const pode = useEstado((e) => e.painel?.permissoes.includes('apps.conectar') ?? false)
  const [c, setC] = useState(conexao)
  const [todas, setTodas] = useState(false)
  const [marcando, setMarcando] = useState<string | null>(null)
  useQuandoMuda([conexao], () => setC(conexao))
  if (!c.ferramentas.length) return null
  const oficial = appOficial(c)
  const mudaram = c.ferramentas.filter((f) => f.alterada).length
  const marca = async (f: Conexao['ferramentas'][number], soLeitura: boolean) => {
    if (!f.impressao) return
    setMarcando(f.nome)
    try {
      setC(await api.marcaLeitura(ws, c.id, f.nome, soLeitura, f.impressao))
    } catch (e) {
      avisa((e as Error).message, { erro: true })
    } finally {
      setMarcando(null)
    }
  }
  const vistas = todas ? c.ferramentas : c.ferramentas.slice(0, 60)
  return (
    <>
      {!oficial && (
        <p className="discreto pequeno">
          Este app não é um dos oficiais do catálogo: quem tem acesso <strong>Ler</strong> só usa as
          ferramentas marcadas como leitura aqui.
          {pode ? ' Marque as que só consultam.' : ' Quem cuida dos apps marca quais só consultam.'}
        </p>
      )}
      {mudaram > 0 && (
        <p className="aviso-linha atencao">
          {mudaram === 1 ? '1 ferramenta mudou' : `${mudaram} ferramentas mudaram`} desde a última revisão e
          não contam como leitura até alguém conferir.
        </p>
      )}
      <ul className="lista-ferramentas-app">
        {vistas.map((f) => {
          const leitura = valeLeitura(c, f)
          return (
            <li key={f.nome}>
              <code>{f.nome}</code>
              <span className="discreto">{f.titulo !== f.nome ? f.titulo : f.descricao.split('.')[0]}</span>
              <span className="espaco" />
              {f.alterada && <Etiqueta papel="atencao">mudou</Etiqueta>}
              {f.destrutiva ? (
                <Etiqueta papel="risco">pede ok</Etiqueta>
              ) : leitura ? (
                <Etiqueta papel="neutro">só lê</Etiqueta>
              ) : (
                <Etiqueta papel="atencao">muda algo</Etiqueta>
              )}
              {pode && f.impressao && !f.destrutiva && (
                <span className="marca-leitura" title="Conta como leitura para quem tem acesso Ler">
                  <Interruptor
                    ligado={leitura}
                    rotulo={`${f.nome} conta como leitura`}
                    muda={(v) => marcando === null && void marca(f, v)}
                  />
                </span>
              )}
            </li>
          )
        })}
      </ul>
      {c.ferramentas.length > 60 && !todas && (
        <button type="button" className="link-botao" onClick={() => setTodas(true)}>
          Ver as {c.ferramentas.length} ferramentas
        </button>
      )}
    </>
  )
}
