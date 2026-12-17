import type { ResumoDeUsos } from '@broto/tipos'
import {
  type Acesso,
  type Agente,
  type AppCatalogo,
  CATALOGO_APPS,
  CATEGORIAS_APP,
  type CategoriaApp,
  type Conexao,
} from '@broto/tipos'
import { type FormEvent, useMemo, useState } from 'react'
import { api, type EstadoGithubApp } from '../../cliente/api'
import { vai } from '../../cliente/rota'
import { useEstado } from '../../cliente/store'
import { useCarrega } from '../../ganchos/carga'
import { useVoltaNoEndereco } from '../../ganchos/endereco'
import { avisa } from '../../primitivas/Avisos'
import { Broto } from '../../primitivas/Broto'
import { Botao, Etiqueta, Interruptor, quando, Segmentado } from '../../primitivas/base'
import { Escolha } from '../../primitivas/Escolha'
import { Icone } from '../../primitivas/Icone'
import { Menu } from '../../primitivas/Menu'
import { ConectarApp, ESTADO, IconeApp, ListaFerramentas } from '../Apps'
import { GithubAppDetalhe } from '../GithubSecao'
import { TopoAjustes } from '../TopoAjustes'
import { AtividadeDaConexao } from './Atividade'
import { Integracoes } from './Integracoes'
import { RotinaSugerida } from './RotinaSugerida'
import { falhandoMuito, linhaDeUso } from './usos'

const chaveDe = (c: Conexao) => `app:${c.id}`

/**
 * O catálogo que este servidor roda: sem os apps de comando local quando o servidor não os
 * permite. Até a resposta chegar (ou na falta dela), o catálogo inteiro.
 */
let catalogoDoServidor: AppCatalogo[] | null = null
function useCatalogo(ws: string): AppCatalogo[] {
  const [c, setC] = useState<AppCatalogo[]>(catalogoDoServidor ?? CATALOGO_APPS)
  useCarrega(() => {
    if (catalogoDoServidor) return
    api
      .catalogoApps(ws)
      .then((r) => {
        catalogoDoServidor = r.apps
        setC(r.apps)
      })
      .catch(() => {})
  }, [ws])
  return c
}
/** Conexão que nunca terminou de ligar: sem entrar na conta, ou com erro e nenhuma ferramenta ainda. */
export const semTerminar = (c: Conexao) =>
  c.estado === 'nova' || c.estado === 'precisa-entrar' || (c.estado === 'erro' && c.ferramentas.length === 0)
/** Conexão que funcionava e quebrou: com erro, mas já teve ferramentas. Os agentes ficam sem ela. */
export const quebrada = (c: Conexao) => c.estado === 'erro' && c.ferramentas.length > 0
const comAcesso = (agentes: Agente[], c: Conexao) =>
  agentes.filter((a) => (a.acessos[chaveDe(c)] ?? 'nenhum') !== 'nenhum')

/** O endereço sem o caminho, para a linha da conexão (o comando, numa local). */
const ondeRoda = (c: Conexao) => {
  if (c.transporte === 'stdio') return 'no seu computador'
  try {
    return new URL(c.url).host
  } catch {
    return c.url
  }
}

/** Alguns Brotos lado a lado, para "quem usa". */
function Brotos({ agentes, max = 3 }: { agentes: Agente[]; max?: number }) {
  return (
    <span className="pilha-brotos" aria-hidden="true">
      {agentes.slice(0, max).map((a) => (
        <Broto key={a.id} cor={a.cor} agenteId={a.id} expressao={a.expressao} tamanho={22} />
      ))}
    </span>
  )
}

/**
 * Configurações › Apps: os apps conectados, a loja e quem acessa o quê. Sub-rotas:
 * `apps` (conectados), `apps/acesso`, `apps/loja`, `apps/github` e `apps/c/<id>` (uma conexão).
 */
export function AppsSecao({ sub, id }: { sub?: string | undefined; id?: string | undefined }) {
  const ws = useEstado((e) => e.ws) as string
  const ir = (resto = '') => vai(`/w/${ws}/ajustes/apps${resto}`)
  if (sub === 'loja') return <Loja voltar={() => ir()} />
  if (sub === 'github') return <GithubAppDetalhe voltar={() => ir()} />
  if (sub === 'c' && id) return <DetalheConexao id={id} voltar={() => ir()} />
  const aba = sub === 'acesso' ? 'acesso' : sub === 'integracoes' ? 'integracoes' : 'apps'
  return (
    <>
      <TopoAjustes
        titulo="Apps"
        texto="As ferramentas de cada app viram ferramentas dos agentes. O que só lê roda direto; o que muda algo pede o seu ok."
      />
      <nav className="abas-pagina" aria-label="Apps">
        {(
          [
            ['apps', 'Apps', ''],
            ['integracoes', 'Integrações', '/integracoes'],
            ['acesso', 'Agentes e acesso', '/acesso'],
          ] as const
        ).map(([k, t, r]) => (
          <button
            key={k}
            type="button"
            className={aba === k ? 'sel' : ''}
            aria-current={aba === k ? 'page' : undefined}
            onClick={() => ir(r)}
          >
            {t}
          </button>
        ))}
      </nav>
      {aba === 'apps' ? (
        <Conectados ir={ir} />
      ) : aba === 'integracoes' ? (
        <Integracoes />
      ) : (
        <AcessoDosAgentes />
      )}
    </>
  )
}

/** A aba Apps: a entrada da loja, o que falta configurar e os conectados. */
function Conectados({ ir }: { ir: (resto?: string) => void }) {
  const ws = useEstado((e) => e.ws) as string
  const conexoes = useEstado((e) => e.painel?.conexoes) ?? []
  const agentes = useEstado((e) => e.painel?.agentes) ?? []
  const [github, setGithub] = useState<EstadoGithubApp | null>(null)
  const [proprio, setProprio] = useState(false)
  const [usos, setUsos] = useState<Record<string, ResumoDeUsos>>({})
  const qtas = conexoes.length
  useCarrega(
    (vivo) =>
      api
        .usosDasConexoes(ws)
        .then((u) => vivo() && setUsos(u))
        .catch(() => vivo() && setUsos({})),
    [ws, qtas],
  )
  useCarrega(
    () =>
      api
        .githubApp(ws)
        .then(setGithub)
        .catch(() => setGithub(null)),
    [ws],
  )
  // a volta do OAuth chega no endereço: lida uma vez, e o endereço fica limpo (recarregar não repete)
  const [volta] = useState(() => {
    try {
      const q = new URLSearchParams(location.search)
      return { conectado: q.get('conectado'), erro: q.get('erro') }
    } catch {
      return { conectado: null, erro: null }
    }
  })
  useVoltaNoEndereco(() => Boolean(volta.conectado || volta.erro))
  const aviso = volta.conectado
    ? { papel: 'pronto', texto: 'Conta conectada. As ferramentas já estão com os agentes.' }
    : volta.erro
      ? { papel: 'erro', texto: `A entrada não deu certo: ${volta.erro}` }
      : null
  // a conexão que acabou de entrar: ganha a rotina sugerida logo abaixo do aviso
  const recemConectada = volta.conectado ? (conexoes.find((c) => c.id === volta.conectado) ?? null) : null
  const catalogo = useCatalogo(ws)
  const vitrine = catalogo.filter((a) => a.destaque).slice(0, 5)
  const githubFalta = github && github.estado !== 'instalado'
  // conexão que nunca terminou (OAuth sem entrar, sem ferramentas): fica em Para configurar
  const pendentes = conexoes.filter(semTerminar)
  const quebradas = conexoes.filter(quebrada)
  const prontas = conexoes.filter((c) => !semTerminar(c) && !quebrada(c))
  const [testando, setTestando] = useState<string | null>(null)
  const testa = async (c: Conexao) => {
    setTestando(c.id)
    try {
      const { conexao: d } = await api.testaConexao(ws, c.id)
      const ok = d.estado === 'ligada'
      avisa(ok ? `${c.nome} voltou a funcionar.` : (d.erro ?? `${c.nome} ainda não responde.`), { erro: !ok })
    } catch (e) {
      avisa((e as Error).message, { erro: true })
    } finally {
      setTestando(null)
    }
  }
  const [terminando, setTerminando] = useState<string | null>(null)
  const [entrarEm, setEntrarEm] = useState<Record<string, string>>({})
  const termina = async (c: Conexao) => {
    setTerminando(c.id)
    try {
      const r = await api.testaConexao(ws, c.id)
      if (r.entrar) {
        setEntrarEm((x) => ({ ...x, [c.id]: r.entrar as string }))
        try {
          window.open(r.entrar, '_blank', 'noopener')
        } catch {
          // o link fica na linha
        }
      }
    } catch {
      // o estado novo chega pelo aviso da conexão
    } finally {
      setTerminando(null)
    }
  }

  return (
    <>
      {aviso && <p className={`papel-texto-${aviso.papel} margem-baixo`}>{aviso.texto}</p>}
      <div className="loja-entrada">
        <span className="pilha-icones" aria-hidden="true">
          {vitrine.map((a) => (
            <IconeApp key={a.id} app={a.id} nome={a.nome} tamanho={30} />
          ))}
        </span>
        <strong>{catalogo.length} apps para conectar</strong>
        <span className="espaco" />
        <Botao pequeno tipo="principal" onClick={() => ir('/loja')}>
          Abrir a loja de apps
        </Botao>
      </div>

      {(githubFalta || pendentes.length > 0) && (
        <section className="grupo-apps">
          <h3>Para configurar</h3>
          <ul className="lista-apps">
            {pendentes.map((c) => (
              <li key={c.id} className="linha-conta">
                <IconeApp app={c.app} nome={c.nome} />
                <span className="item-textos">
                  <span className="item-nome">{c.nome}</span>
                  <span
                    className={`item-sub ${c.estado === 'erro' ? 'papel-texto-erro' : 'papel-texto-atencao'}`}
                  >
                    {c.estado === 'erro'
                      ? (c.erro ?? 'Não ligou. Tente de novo.')
                      : c.autenticacao === 'oauth'
                        ? 'Falta entrar na sua conta para terminar'
                        : 'Ainda não terminou de conectar'}
                  </span>
                  {entrarEm[c.id] && (
                    <a className="item-sub" href={entrarEm[c.id]} target="_blank" rel="noreferrer">
                      Abrir a página de entrada
                    </a>
                  )}
                </span>
                <Botao pequeno tipo="principal" disabled={terminando === c.id} onClick={() => termina(c)}>
                  {terminando === c.id
                    ? 'Abrindo…'
                    : c.autenticacao === 'oauth'
                      ? 'Entrar'
                      : 'Tentar de novo'}
                </Botao>
                <button
                  type="button"
                  className="botao-icone"
                  aria-label={`Abrir ${c.nome}`}
                  onClick={() => ir(`/c/${c.id}`)}
                >
                  <Icone nome="direita" tamanho={16} />
                </button>
              </li>
            ))}
          </ul>
          {githubFalta && (
            <button type="button" className="linha-app" onClick={() => ir('/github')}>
              <IconeApp app="github" nome="GitHub" />
              <span className="item-textos">
                <span className="item-nome">App do GitHub deste servidor</span>
                <span className="item-sub papel-texto-atencao">
                  {github.estado === 'criado' ? 'Falta instalar nos repositórios' : 'Ainda não criado'}
                </span>
              </span>
              <span className="botao botao-secundario botao-p">
                {github.estado === 'criado' ? 'Instalar' : 'Criar no GitHub'}
              </span>
              <Icone nome="direita" tamanho={16} />
            </button>
          )}
        </section>
      )}

      {quebradas.length > 0 && (
        <section className="grupo-apps">
          <h3>Pararam de funcionar</h3>
          <p className="discreto pequeno">
            Enquanto não voltam, os agentes ficam sem as ferramentas destes apps.
          </p>
          <ul className="lista-apps">
            {quebradas.map((c) => (
              <li key={c.id} className="linha-conta">
                <IconeApp app={c.app} nome={c.nome} />
                <span className="item-textos">
                  <span className="item-nome">{c.nome}</span>
                  <span className="item-sub papel-texto-erro">{c.erro ?? 'Parou de responder.'}</span>
                </span>
                <Botao pequeno disabled={testando === c.id} onClick={() => testa(c)}>
                  {testando === c.id ? 'Testando…' : 'Testar de novo'}
                </Botao>
                {c.autenticacao === 'oauth' && (
                  <Botao pequeno tipo="principal" disabled={terminando === c.id} onClick={() => termina(c)}>
                    Entrar de novo
                  </Botao>
                )}
                <button
                  type="button"
                  className="botao-icone"
                  aria-label={`Abrir ${c.nome}`}
                  onClick={() => ir(`/c/${c.id}`)}
                >
                  <Icone nome="direita" tamanho={16} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="grupo-apps">
        <h3>Conectados</h3>
        {prontas.length === 0 ? (
          <div className="vazio-apps">
            <p className="discreto">
              Nenhum app ligado ainda. Na loja, conecte GitHub, Jira, Notion e outros.
            </p>
            <Botao pequeno icone="mais" onClick={() => ir('/loja')}>
              Conectar um app
            </Botao>
          </div>
        ) : (
          <ul className="lista-apps">
            {prontas.map((c) => {
              const quem = comAcesso(agentes, c)
              const info = ESTADO[c.estado]
              return (
                <li key={c.id}>
                  <button type="button" className="linha-app" onClick={() => ir(`/c/${c.id}`)}>
                    <IconeApp app={c.app} nome={c.nome} />
                    <span className="item-textos">
                      <span className="item-nome">
                        {c.nome}
                        {c.estado !== 'ligada' && <Etiqueta papel={info.papel}>{info.texto}</Etiqueta>}
                      </span>
                      <span className="item-sub">
                        {ondeRoda(c)} · {c.ferramentas.length}{' '}
                        {c.ferramentas.length === 1 ? 'ferramenta' : 'ferramentas'}
                      </span>
                      <span className={`item-sub ${falhandoMuito(usos[c.id]) ? 'papel-texto-atencao' : ''}`}>
                        {linhaDeUso(usos[c.id], quando)}
                      </span>
                    </span>
                    <Brotos agentes={quem} />
                    <span className="item-sub quem-usa-contagem">
                      {quem.length === 0
                        ? 'nenhum agente'
                        : quem.length === 1
                          ? '1 agente'
                          : `${quem.length} agentes`}
                    </span>
                    <Icone nome="direita" tamanho={16} />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <p className="discreto pequeno">
          Falta um app na loja?{' '}
          <button type="button" className="link-botao" onClick={() => setProprio(true)}>
            Conectar por endereço
          </button>
        </p>
      </section>
      {recemConectada && <RotinaSugerida conexao={recemConectada} />}
      {proprio && <ConectarApp app="mcp" fecha={() => setProprio(false)} />}
    </>
  )
}

const OPCOES_ACESSO: { valor: Acesso; rotulo: string }[] = [
  { valor: 'nenhum', rotulo: 'Sem acesso' },
  { valor: 'ler', rotulo: 'Ler' },
  { valor: 'escrever', rotulo: 'Ler e escrever' },
]

/** A aba Agentes e acesso: uma linha por agente, uma coluna por app. */
function AcessoDosAgentes() {
  const ws = useEstado((e) => e.ws) as string
  const conexoes = useEstado((e) => e.painel?.conexoes) ?? []
  const agentes = useEstado((e) => e.painel?.agentes) ?? []
  const [erro, setErro] = useState('')
  const muda = async (a: Agente, c: Conexao, v: Acesso) => {
    setErro('')
    try {
      await api.mudaAgente(ws, a.id, { acessos: { ...a.acessos, [chaveDe(c)]: v } })
    } catch (e) {
      setErro((e as Error).message)
    }
  }
  if (!conexoes.length)
    return <p className="discreto">Conecte um app para escolher o que cada agente acessa.</p>
  return (
    <section className="grupo-apps">
      <p className="discreto pequeno">
        Ler roda direto. Escrever pede o seu ok, pela regra de autonomia de cada agente.
      </p>
      {erro && (
        <p className="erro-texto pequeno" role="alert">
          {erro}
        </p>
      )}
      <section className="matriz-acesso" aria-label="Acesso dos agentes aos apps">
        <table>
          <thead>
            <tr>
              <th scope="col">Agente</th>
              {conexoes.map((c) => (
                <th key={c.id} scope="col">
                  <span className="matriz-app">
                    <IconeApp app={c.app} nome={c.nome} tamanho={22} />
                    {c.nome}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {agentes.map((a) => (
              <tr key={a.id}>
                <th scope="row">
                  <span className="matriz-agente">
                    <Broto cor={a.cor} agenteId={a.id} expressao={a.expressao} tamanho={22} />
                    <span className="item-textos">
                      <span className="item-nome">{a.nome}</span>
                      {a.funcao && <span className="item-sub">{a.funcao}</span>}
                    </span>
                  </span>
                </th>
                {conexoes.map((c) => {
                  const v = a.acessos[chaveDe(c)] ?? 'nenhum'
                  return (
                    <td key={c.id} className={`acesso-${v}`}>
                      <Escolha<Acesso>
                        rotulo={`${a.nome} no ${c.nome}`}
                        tamanho="p"
                        variante="fantasma"
                        valor={v}
                        opcoes={OPCOES_ACESSO}
                        muda={(x) => muda(a, c, x)}
                      />
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </section>
  )
}

/** Uma conexão: estado, quem usa (e com que acesso), ferramentas, testar, ligar e remover. */
function DetalheConexao({ id, voltar }: { id: string; voltar: () => void }) {
  const ws = useEstado((e) => e.ws) as string
  const c = useEstado((e) => e.painel?.conexoes.find((x) => x.id === id))
  const agentes = useEstado((e) => e.painel?.agentes) ?? []
  const [entrar, setEntrar] = useState('')
  const [apagar, setApagar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [janela, setJanela] = useState<'reconectar' | 'outra' | null>(null)
  const [renomeando, setRenomeando] = useState<string | null>(null)
  const [erroNome, setErroNome] = useState('')
  if (!c)
    return (
      <>
        <Voltar voltar={voltar} />
        <p className="discreto">Essa conexão não existe mais.</p>
      </>
    )
  const info = ESTADO[c.estado]
  const testa = async () => {
    setOcupado(true)
    try {
      const r = await api.testaConexao(ws, c.id)
      if (r.entrar) {
        setEntrar(r.entrar)
        try {
          window.open(r.entrar, '_blank', 'noopener')
        } catch {
          // o link fica na tela
        }
      }
    } finally {
      setOcupado(false)
    }
  }
  const remove = async () => {
    if (!apagar) return setApagar(true)
    try {
      await api.apagaConexao(ws, c.id)
      voltar()
    } catch (e) {
      setApagar(false)
      avisa((e as Error).message, { erro: true })
    }
  }
  const renomeia = async (e: FormEvent) => {
    e.preventDefault()
    const novo = (renomeando ?? '').trim()
    if (!novo || novo === c.nome) return setRenomeando(null)
    try {
      await api.mudaConexao(ws, c.id, { nome: novo })
      setRenomeando(null)
      setErroNome('')
    } catch (x) {
      setErroNome((x as Error).message)
    }
  }
  return (
    <>
      <Voltar voltar={voltar} />
      <header className="detalhe-app-topo">
        <IconeApp app={c.app} nome={c.nome} tamanho={56} />
        <div className="item-textos">
          {renomeando === null ? (
            <h2>{c.nome}</h2>
          ) : (
            <form className="renomear-conexao" onSubmit={renomeia}>
              <input
                aria-label="Nome da conexão"
                value={renomeando}
                maxLength={60}
                onChange={(e) => setRenomeando(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && setRenomeando(null)}
              />
              <Botao pequeno tipo="principal" type="submit">
                Salvar
              </Botao>
              <Botao pequeno tipo="fantasma" onClick={() => setRenomeando(null)}>
                Cancelar
              </Botao>
            </form>
          )}
          {erroNome && <span className="erro-texto">{erroNome}</span>}
          <span className="item-sub">
            <Etiqueta papel={info.papel}>{info.texto}</Etiqueta> {ondeRoda(c)} · desde {quando(c.criadoEm)}
          </span>
          {c.cabecalhos.length > 0 && (
            <span className="item-sub">
              Envia também: <code>{c.cabecalhos.join(', ')}</code>. Para mudar, use Reconectar.
            </span>
          )}
        </div>
        <span className="espaco" />
        <Botao
          pequeno
          icone={c.estado === 'precisa-entrar' ? 'link' : 'ok'}
          onClick={testa}
          disabled={ocupado}
        >
          {c.estado === 'precisa-entrar' ? 'Entrar' : ocupado ? 'Testando…' : 'Testar'}
        </Botao>
        <Interruptor
          rotulo={`${c.nome} ligado`}
          ligado={c.estado !== 'desligada'}
          muda={(v) => api.mudaConexao(ws, c.id, { ligada: v })}
        />
        <Menu
          rotulo={`Mais ações de ${c.nome}`}
          itens={[
            ...(c.autenticacao === 'github-app'
              ? []
              : [{ rotulo: 'Reconectar', icone: 'reiniciar', faz: () => setJanela('reconectar') }]),
            { rotulo: 'Renomear', icone: 'lapis', faz: () => setRenomeando(c.nome) },
            ...(c.autenticacao === 'github-app'
              ? []
              : [
                  {
                    rotulo: `Adicionar outra conta do ${c.nome}`,
                    icone: 'mais',
                    faz: () => setJanela('outra'),
                  },
                ]),
            {
              rotulo: 'Desconectar',
              icone: 'lixo',
              perigo: true,
              separa: true,
              faz: () => {
                setApagar(true)
                requestAnimationFrame(() =>
                  document.getElementById('remover-conexao')?.scrollIntoView({ block: 'center' }),
                )
              },
            },
          ]}
        />
      </header>
      {janela === 'reconectar' && <ConectarApp app={c.app} reconectar={c} fecha={() => setJanela(null)} />}
      {janela === 'outra' && <ConectarApp app={c.app} base={c} fecha={() => setJanela(null)} />}
      {c.erro && c.estado !== 'ligada' && <p className="papel-texto-erro">{c.erro}</p>}
      <RotinaSugerida conexao={c} />
      {entrar && (
        <p>
          <a href={entrar} target="_blank" rel="noreferrer">
            Abrir a página de entrada
          </a>
        </p>
      )}
      {c.autenticacao === 'github-app' && (
        <p className="discreto pequeno">
          Usa o app do GitHub deste servidor.{' '}
          <button type="button" className="link-botao" onClick={() => vai(`/w/${ws}/ajustes/apps/github`)}>
            Gerenciar o app
          </button>
        </p>
      )}

      <section className="grupo-apps">
        <h3>Quem usa</h3>
        <ul className="lista-acessos">
          {agentes.map((a) => (
            <li key={a.id}>
              <Broto cor={a.cor} agenteId={a.id} expressao={a.expressao} tamanho={26} />
              <span className="item-textos">
                <span className="item-nome">{a.nome}</span>
                {a.funcao && <span className="item-sub">{a.funcao}</span>}
              </span>
              <Segmentado<Acesso>
                rotulo={`Acesso de ${a.nome} ao ${c.nome}`}
                valor={a.acessos[chaveDe(c)] ?? 'nenhum'}
                opcoes={OPCOES_ACESSO.map((o) => ({ valor: o.valor, texto: o.rotulo }))}
                muda={(v) =>
                  void api
                    .mudaAgente(ws, a.id, { acessos: { ...a.acessos, [chaveDe(c)]: v } })
                    .catch((e) => avisa((e as Error).message, { erro: true }))
                }
              />
            </li>
          ))}
        </ul>
      </section>

      <AtividadeDaConexao conexao={c} />

      <section className="grupo-apps">
        <h3>
          {c.ferramentas.length} {c.ferramentas.length === 1 ? 'ferramenta' : 'ferramentas'}
        </h3>
        {c.ferramentas.length ? (
          <ListaFerramentas conexao={c} />
        ) : (
          <p className="discreto">Teste a conexão para ver as ferramentas.</p>
        )}
      </section>

      <section className="grupo-apps" id="remover-conexao">
        <Botao pequeno tipo={apagar ? 'perigo' : 'fantasma'} icone="lixo" onClick={remove}>
          {apagar ? `Confirmar: remover ${c.nome}` : 'Remover a conexão'}
        </Botao>
      </section>
    </>
  )
}

function Voltar({ voltar, texto = 'Apps' }: { voltar: () => void; texto?: string }) {
  return (
    <button type="button" className="link-voltar" onClick={voltar}>
      <Icone nome="esquerda" tamanho={14} /> {texto}
    </button>
  )
}

type Prateleira = 'destaques' | CategoriaApp

/** A loja: destaques, prateleiras por categoria e busca. */
function Loja({ voltar }: { voltar: () => void }) {
  const ws = useEstado((e) => e.ws) as string
  const conexoes = useEstado((e) => e.painel?.conexoes) ?? []
  const [aba, setAba] = useState<Prateleira>('destaques')
  const [busca, setBusca] = useState('')
  const [conectar, setConectar] = useState<string | null>(null)
  const catalogo = useCatalogo(ws)
  const categorias = CATEGORIAS_APP.filter((c) => catalogo.some((a) => a.categoria === c.id))
  const termo = busca.trim().toLowerCase()
  const achados = termo
    ? catalogo.filter((a) => `${a.nome} ${a.descricao}`.toLowerCase().includes(termo))
    : []
  const abre = (app: string) => {
    const ja = conexoes.find((c) => c.app === app)
    if (ja) vai(`/w/${ws}/ajustes/apps/c/${ja.id}`)
    else setConectar(app)
  }
  const destaques = catalogo.filter((a) => a.destaque)

  return (
    <>
      <Voltar voltar={voltar} />
      <header className="loja-topo">
        <h2>Loja de apps</h2>
        <span className="espaco" />
        <label className="busca-loja">
          <Icone nome="busca" tamanho={14} />
          <input
            aria-label="Buscar app"
            placeholder="Buscar pelo nome ou pelo que faz"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </label>
      </header>
      {!termo && (
        <nav className="abas-pagina" aria-label="Prateleiras">
          {[{ id: 'destaques' as Prateleira, nome: 'Destaques' }, ...categorias].map((c) => (
            <button
              key={c.id}
              type="button"
              className={aba === c.id ? 'sel' : ''}
              aria-current={aba === c.id ? 'page' : undefined}
              onClick={() => setAba(c.id)}
            >
              {c.nome}
            </button>
          ))}
        </nav>
      )}

      {termo ? (
        achados.length ? (
          <ListaLoja apps={achados.map((a) => a.id)} abre={abre} />
        ) : (
          <p className="discreto">Nada com “{busca.trim()}”. Conecte por endereço, se o app fala MCP.</p>
        )
      ) : aba === 'destaques' ? (
        <>
          <div className="vitrine">
            {destaques.map((a, i) => (
              <button
                key={a.id}
                type="button"
                className={`vitrine-cartao ${i === 0 ? 'grande' : ''}`}
                style={{ '--cor-app': a.cor } as never}
                onClick={() => abre(a.id)}
              >
                <IconeApp app={a.id} nome={a.nome} tamanho={i === 0 ? 56 : 40} />
                <span className="item-textos">
                  <strong>{a.nome}</strong>
                  <span className="item-sub">{a.descricao}</span>
                </span>
                {conexoes.some((c) => c.app === a.id && !semTerminar(c)) && (
                  <Etiqueta papel="pronto">conectado</Etiqueta>
                )}
              </button>
            ))}
          </div>
          {categorias.map((c) => {
            const apps = catalogo.filter((a) => a.categoria === c.id)
            return (
              <section key={c.id} className="grupo-apps">
                <div className="linha">
                  <h3>{c.nome}</h3>
                  <span className="espaco" />
                  {apps.length > 4 && (
                    <button type="button" className="link-botao pequeno" onClick={() => setAba(c.id)}>
                      Ver todos
                    </button>
                  )}
                </div>
                <ListaLoja apps={apps.slice(0, 4).map((a) => a.id)} abre={abre} />
              </section>
            )
          })}
        </>
      ) : (
        <ListaLoja apps={catalogo.filter((a) => a.categoria === aba).map((a) => a.id)} abre={abre} />
      )}

      <section className="grupo-apps">
        <button type="button" className="linha-app" onClick={() => setConectar('mcp')}>
          <IconeApp app="mcp" nome="MCP" />
          <span className="item-textos">
            <span className="item-nome">Servidor MCP próprio</span>
            <span className="item-sub">
              Qualquer app que fale MCP: um endereço https ou um comando local.
            </span>
          </span>
          <Icone nome="direita" tamanho={16} />
        </button>
      </section>
      {conectar && <ConectarApp app={conectar} fecha={() => setConectar(null)} />}
    </>
  )
}

/** Apps em duas colunas: ícone, nome, o que faz e se já está conectado. */
function ListaLoja({ apps, abre }: { apps: string[]; abre: (app: string) => void }) {
  const conexoes = useEstado((e) => e.painel?.conexoes) ?? []
  return (
    <ul className="lista-loja">
      {apps.map((id) => {
        const a = CATALOGO_APPS.find((x) => x.id === id)
        if (!a) return null
        const conectado = conexoes.some((c) => c.app === a.id && !semTerminar(c))
        return (
          <li key={a.id}>
            <button type="button" className="linha-app" onClick={() => abre(a.id)}>
              <IconeApp app={a.id} nome={a.nome} />
              <span className="item-textos">
                <span className="item-nome">
                  {a.nome} <span className="chip-mcp">{a.transporte === 'stdio' ? 'local' : 'MCP'}</span>
                </span>
                <span className="item-sub">{a.descricao}</span>
              </span>
              {conectado && <span className="papel-texto-pronto pequeno">Conectado</span>}
              <Icone nome="direita" tamanho={16} />
            </button>
          </li>
        )
      })}
    </ul>
  )
}
