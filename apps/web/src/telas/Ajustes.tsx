import {
  type AjustesWorkspace,
  custo,
  type Evento,
  FORMAS_DE_WORKSPACE,
  nomeModo,
  type Permissao,
  type Provedor,
  simboloDoId,
  temPreco,
} from '@broto/tipos'
import { acentoDoTema, coresDoWorkspace } from '@broto/tokens'
import { type CSSProperties, useCallback, useMemo, useState } from 'react'
import { api, type Provedores, type UsoDia } from '../cliente/api'
import { vai } from '../cliente/rota'
import { recarrega, useEstado } from '../cliente/store'
import { nomeDoModelo } from '../comum/Modelo'
import { useCarrega } from '../ganchos/carga'
import { Broto } from '../primitivas/Broto'
import { Botao, Etiqueta, Interruptor, quando, Segmentado } from '../primitivas/base'
import { Escolha } from '../primitivas/Escolha'
import { dinheiro } from '../primitivas/Gente'
import { Icone } from '../primitivas/Icone'
import { codigoDoPerfil, EscolheIcone, lePerfil } from '../primitivas/IconePerfil'
import { MarcaWorkspace } from '../primitivas/MarcaWorkspace'
import { opcaoAgente } from '../primitivas/opcoes'
import { PaginaComNav } from '../primitivas/Pagina'
import { AutonomiaSecao } from './AutonomiaSecao'
import { useAjustaWorkspace } from './ajustes/ajustaWorkspace'
import { buscaAjustes } from './ajustes/indiceDeAjustes'
import { OndeRoda } from './ajustes/OndeRoda'
import { PadroesDosAgentes } from './ajustes/PadroesDosAgentes'
import { VisaoGeral } from './ajustes/VisaoGeral'
import { AppsSecao } from './apps/Hub'
import { ClaudeSecao } from './ClaudeSecao'
import { ComputadorSecao, ponteDoApp } from './Computador'
import {
  AvatarPessoa,
  ContaSecao,
  fotoPequena,
  Linha,
  NotificacoesSecao,
  PessoasSecao,
  WorkspaceSecao,
} from './Conta'
import { CargosSecao } from './equipe/Cargos'
import { HistoricoSecao } from './HistoricoSecao'
import { IaSecao } from './ia/IaEUso'
import { MaquinasSecao } from './Maquinas'
import { CofreSecao } from './maquinas/Cofre'
import { PERMISSAO_DA_SECAO } from './permissoesDasSecoes'
import { SsoSecao } from './SsoSecao'
import { ServidorSecao, useAtualizacaoServidor } from './servidor/Atualizacao'
import { TimeSecao } from './TimeSecao'
import { TopoAjustes } from './TopoAjustes'

const GRUPOS: { titulo?: string; itens: [string, string, string][] }[] = [
  {
    titulo: 'Você',
    itens: [
      ['conta', 'Sua conta', 'usuario'],
      ['notificacoes', 'Notificações', 'sino'],
      ['claude', 'Conectar ao Claude', 'ia'],
    ],
  },
  {
    titulo: 'Workspace',
    itens: [
      ['inicio', 'Visão geral', 'inicio'],
      ['geral', 'Identidade', 'grade'],
      ['pessoas', 'Pessoas', 'pessoas'],
      ['cargos', 'Cargos', 'escudo'],
      ['sso', 'Login e SSO', 'cadeado'],
      ['historico', 'Histórico de mudanças', 'desfazer'],
      ['auditoria', 'Auditoria', 'historico'],
      ['workspace', 'Dados e exclusão', 'download'],
    ],
  },
  {
    titulo: 'Agentes',
    itens: [
      ['agentes', 'Padrões dos agentes', 'bot'],
      ['autonomia', 'Autonomia', 'escudo'],
      ['ia', 'IA e uso', 'ia'],
      ['apps', 'Apps', 'tomada'],
      ['maquinas', 'Máquinas', 'computador'],
      ['cofre', 'Cofre', 'cadeado'],
      ['time', 'Importar e exportar', 'pilha'],
    ],
  },
]

const PRECISA = PERMISSAO_DA_SECAO

/** O que aparece numa seção que o cargo da pessoa não abre (pelo endereço ou por um link). */
function SemAcesso() {
  return (
    <div className="vazio-ajustes">
      <h2>Sem acesso a esta seção</h2>
      <p className="discreto">O seu cargo não abre esta parte. Peça a quem cuida do time, em Pessoas.</p>
    </div>
  )
}

export function Ajustes({
  secao,
  raiz = false,
  sub,
  id,
}: {
  secao: string
  raiz?: boolean
  /** uma página dentro da seção (Apps: loja, acesso, github, c/<id>) */
  sub?: string | undefined
  id?: string | undefined
}) {
  const ws = useEstado((e) => e.ws) as string
  const perms = useEstado((e) => e.painel?.permissoes) ?? []
  const pode = (k: string) => !PRECISA[k] || perms.includes(PRECISA[k] as Permissao)
  const servidor = useAtualizacaoServidor().estado
  const comServidor = !!servidor && servidor.modo !== 'nenhum'
  const [termo, setTermo] = useState('')
  // a busca acha seções e ajustes de dentro delas, só do que a pessoa pode abrir aqui
  const podeAbrir = (caminho: string) =>
    pode(caminho.split('/')[0] as string) &&
    pode(caminho) &&
    (caminho !== 'servidor' || comServidor) &&
    (caminho !== 'computador' || Boolean(ponteDoApp()))
  const achados = buscaAjustes(termo, podeAbrir)
  return (
    <PaginaComNav
      titulo="Configurações"
      topo={
        <input
          className="busca-ajustes"
          type="search"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setTermo('')
            if (e.key === 'Enter' && achados[0]) {
              vai(`/w/${ws}/ajustes/${achados[0].caminho}`)
              setTermo('')
            }
          }}
          placeholder="Procurar um ajuste"
          aria-label="Procurar um ajuste"
        />
      }
      atual={secao}
      raiz={raiz}
      ir={(k) => {
        setTermo('')
        vai(`/w/${ws}/ajustes/${k}`)
      }}
      voltar={() => vai(`/w/${ws}/ajustes`)}
      grupos={[
        // no app de computador: a seção do próprio computador
        ...GRUPOS,
        {
          titulo: 'Onde roda',
          itens: [
            ['onde', 'Onde o broto roda', 'globo'],
            ...(comServidor ? [['servidor', 'Servidor', 'chip']] : []),
            ...(ponteDoApp() ? [['computador', 'Este computador', 'computador']] : []),
          ] as [string, string, string][],
        },
      ]
        .map((g) => ({
          ...(g.titulo ? { titulo: g.titulo } : {}),
          itens: g.itens.filter(([k]) => pode(k)).map(([k, t, i]) => ({ chave: k, rotulo: t, icone: i })),
        }))
        // buscando, a lista vira o que achou
        .flatMap((g) => (termo.trim() ? [] : [g]))
        .concat(
          termo.trim()
            ? [
                {
                  titulo: achados.length ? 'Achados' : 'Nada com esse nome',
                  itens: achados.map((a) => ({ chave: a.caminho, rotulo: a.titulo, icone: 'filtro' })),
                },
              ]
            : [],
        )}
    >
      <div className="ajustes-conteudo">
        {(!pode(secao) || (secao === 'ia' && sub === 'uso' && !pode('ia/uso'))) && <SemAcesso />}
        {!pode(secao) || (secao === 'ia' && sub === 'uso' && !pode('ia/uso')) ? null : (
          <>
            {secao === 'conta' && <ContaSecao />}
            {secao === 'notificacoes' && <NotificacoesSecao />}
            {secao === 'claude' && <ClaudeSecao />}
            {secao === 'inicio' && <VisaoGeral />}
            {secao === 'onde' && <OndeRoda />}
            {secao === 'geral' && <Geral />}
            {secao === 'agentes' && <PadroesDosAgentes />}
            {secao === 'autonomia' && <AutonomiaSecao />}
            {(secao === 'ia' || secao === 'provedores' || secao === 'contas') && <IaSecao sub={sub} />}
            {secao === 'apps' && <AppsSecao sub={sub} id={id} />}
            {secao === 'github' && <AppsSecao sub="github" />}
            {secao === 'maquinas' && <MaquinasSecao />}
            {secao === 'cofre' && <CofreSecao />}
            {secao === 'time' && <TimeSecao />}
            {secao === 'uso' && <IaSecao sub="uso" />}
            {secao === 'pessoas' && <PessoasSecao />}
            {secao === 'cargos' && <CargosSecao />}
            {secao === 'sso' && <SsoSecao />}
            {secao === 'historico' && <HistoricoSecao />}
            {secao === 'auditoria' && <Auditoria />}
            {secao === 'workspace' && <WorkspaceSecao />}
            {secao === 'computador' && <ComputadorSecao />}
            {secao === 'servidor' && <ServidorSecao />}
          </>
        )}
      </div>
    </PaginaComNav>
  )
}

const NOME_FUSO: Record<string, string> = {
  'America/Sao_Paulo': 'São Paulo, Brasília',
  'America/Maceio': 'Maceió',
  'America/Manaus': 'Manaus',
  'America/Fortaleza': 'Fortaleza',
  'America/Belem': 'Belém',
  'America/Cuiaba': 'Cuiabá',
  'America/Rio_Branco': 'Rio Branco',
  'America/Noronha': 'Fernando de Noronha',
  'Europe/Lisbon': 'Lisboa',
  UTC: 'UTC',
}

/** As cores sugeridas do workspace, uma bolinha por cor; a primeira é o azul de sempre (ADR 0066). */
function EscolhaCor({
  valor,
  desativado,
  muda,
}: {
  valor: string | null
  desativado: boolean
  muda: (cor: string | null) => void
}) {
  const atual = valor ?? coresDoWorkspace[0].hex
  return (
    <div className="escolha-cor" role="radiogroup" aria-label="Cor do workspace">
      {coresDoWorkspace.map((c, i) => {
        const marcada = atual === c.hex
        return (
          // biome-ignore lint/a11y/useSemanticElements: amostra de cor nossa; o rádio nativo não mostra a cor
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={marcada}
            aria-label={i === 0 ? `${c.nome} (padrão)` : c.nome}
            title={i === 0 ? `${c.nome} (padrão)` : c.nome}
            disabled={desativado}
            className={`amostra-cor ${marcada ? 'marcada' : ''}`}
            style={tinta(c.hex)}
            onClick={() => !marcada && muda(i === 0 ? null : c.hex)}
          >
            {marcada && <Icone nome="ok" tamanho={13} />}
          </button>
        )
      })}
    </div>
  )
}

const tinta = (hex: string) => {
  const t = acentoDoTema(hex, temaAtual())
  return { '--cor': t.acento, '--sobre-cor': t.sobreAcento } as CSSProperties
}

/** O tema que está na tela agora, para a bolinha mostrar a cor como ela vai ficar. */
function temaAtual(): 'claro' | 'escuro' {
  const t = document.documentElement.getAttribute('data-tema')
  if (t === 'claro' || t === 'escuro') return t
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: light)').matches
    ? 'claro'
    : 'escuro'
}

function Geral() {
  const painel = useEstado((e) => e.painel)
  const [nome, setNome] = useState(painel?.workspace.nome ?? '')
  const [erro, setErro] = useState('')
  const [escolhendoSimbolo, setEscolhendoSimbolo] = useState(false)
  if (!painel) return null
  const ws = painel.workspace
  const pode = painel.permissoes.includes('workspace.ajustes')
  const ajusta = useAjustaWorkspace(setErro)
  return (
    <>
      <header className="ajustes-topo">
        <h2>Identidade</h2>
        <p className="discreto">Como o workspace aparece para o time: nome, marca, cor e fuso.</p>
      </header>
      {!pode && <p className="aviso-linha atencao">Só quem cuida dos ajustes do time muda estas opções.</p>}
      {erro && <p className="erro-texto">{erro}</p>}
      <section className="grupo-ajustes">
        <h3>Identidade</h3>
        <div className="lista-ajustes">
          <Linha titulo="Nome do workspace" texto="Aparece no topo da lista.">
            <form
              className="linha"
              onSubmit={(e) => {
                e.preventDefault()
                ajusta({ nome }, `Nome mudou para ${nome}`, { nome: ws.nome })
              }}
            >
              <input
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                disabled={!pode}
                aria-label="Nome do workspace"
              />
              {nome !== ws.nome && (
                <Botao pequeno type="submit">
                  Salvar
                </Botao>
              )}
            </form>
          </Linha>
          <Linha titulo="Logo" texto="Aparece no topo da lista e na troca de workspace. Uma imagem quadrada.">
            <span className="linha">
              <MarcaWorkspace id={ws.id} simbolo={ws.ajustes.simbolo} logo={ws.ajustes.logo} tamanho={40} />
              {pode && (
                <label className="botao botao-secundario botao-p arquivo-escolhe">
                  {ws.ajustes.logo ? 'Trocar' : 'Enviar logo'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={async (e) => {
                      const f = e.target.files?.[0]
                      e.target.value = ''
                      if (f)
                        ajusta(
                          { ajustes: { logo: await fotoPequena(f, 128, 'image/png') } },
                          'Logo trocada',
                          {
                            ajustes: { logo: ws.ajustes.logo ?? null },
                          },
                        )
                    }}
                  />
                </label>
              )}
              {pode && ws.ajustes.logo && (
                <Botao
                  pequeno
                  tipo="fantasma"
                  onClick={() =>
                    ajusta({ ajustes: { logo: null } }, 'Logo tirada', { ajustes: { logo: ws.ajustes.logo } })
                  }
                >
                  Tirar
                </Botao>
              )}
            </span>
          </Linha>
          <Linha
            titulo="Símbolo"
            texto={
              ws.ajustes.logo
                ? 'Fica guardado para quando a logo sair.'
                : 'Aparece enquanto o time não tem logo.'
            }
          >
            <span className="linha">
              <MarcaWorkspace id={ws.id} simbolo={ws.ajustes.simbolo} tamanho={40} />
              {pode && (
                <Botao pequeno onClick={() => setEscolhendoSimbolo(true)}>
                  Trocar
                </Botao>
              )}
            </span>
          </Linha>
          {escolhendoSimbolo && (
            <EscolheIcone
              titulo="Símbolo do workspace"
              atual={lePerfil(ws.ajustes.simbolo) ?? simboloDoId(ws.id)}
              formas={FORMAS_DE_WORKSPACE}
              fecha={() => setEscolhendoSimbolo(false)}
              salva={(i) => {
                setEscolhendoSimbolo(false)
                ajusta({ ajustes: { simbolo: codigoDoPerfil(i) } }, 'Símbolo trocado', {
                  ajustes: { simbolo: ws.ajustes.simbolo ?? null },
                })
              }}
            />
          )}
          <Linha titulo="Cor do workspace" texto="Vale para todo o time: botões, links e seleção.">
            <EscolhaCor
              valor={ws.ajustes.cor ?? null}
              desativado={!pode}
              muda={(cor) =>
                ajusta({ ajustes: { cor } }, 'Cor do workspace trocada', {
                  ajustes: { cor: ws.ajustes.cor ?? null },
                })
              }
            />
          </Linha>
          <Linha
            titulo="Fuso horário"
            texto="Usado pelas rotinas, pelas horas na tela e pelo silêncio das notificações."
          >
            <Escolha
              rotulo="Fuso horário"
              desativado={!pode}
              valor={ws.ajustes.fuso}
              opcoes={[
                'America/Sao_Paulo',
                'America/Maceio',
                'America/Manaus',
                'America/Fortaleza',
                'America/Belem',
                'America/Cuiaba',
                'America/Rio_Branco',
                'America/Noronha',
                'Europe/Lisbon',
                'UTC',
              ].map((f) => ({ valor: f, rotulo: NOME_FUSO[f] ?? f }))}
              muda={(f) =>
                ajusta({ ajustes: { fuso: f } }, `Fuso mudou para ${NOME_FUSO[f] ?? f}`, {
                  ajustes: { fuso: ws.ajustes.fuso },
                })
              }
            />
          </Linha>
        </div>
      </section>
    </>
  )
}

const NOMES: Record<string, [string, string]> = {
  ANTHROPIC_API_KEY: ['Anthropic', 'Chave da API (sk-ant-…) para os modelos Claude.'],
  OPENAI_API_KEY: ['OpenAI', 'Chave da API para modelos GPT ou serviços compatíveis.'],
  OPENAI_BASE_URL: ['Endereço compatível com OpenAI', 'Opcional: OpenRouter, Groq, LM Studio…'],
  OLLAMA_URL: ['Endereço do Ollama', 'Padrão: http://localhost:11434'],
  VOZ_URL: [
    'Voz: endereço da transcrição',
    'Opcional: um Whisper do time, no formato da OpenAI. Sem ele, usa a conta OpenAI ou Groq.',
  ],
  VOZ_API_KEY: ['Voz: chave da transcrição', 'Opcional: a chave do endereço acima.'],
  VOZ_MODELO: ['Voz: modelo', 'Opcional. Padrão: whisper-1.'],
  BRAVE_API_KEY: ['Busca na web: Brave', 'Opcional. Sem chave, os agentes buscam pelo DuckDuckGo.'],
  SEARXNG_URL: ['Busca na web: SearXNG', 'Opcional: o endereço do SearXNG do time, com formato JSON ligado.'],
}

export function Uso({ semTopo = false }: { semTopo?: boolean } = {}) {
  const ws = useEstado((e) => e.ws) as string
  const painel = useEstado((e) => e.painel)
  const agentes = useEstado((e) => e.painel?.agentes) ?? []
  const precos = painel?.workspace.ajustes.precos ?? {}
  const [dias, setDias] = useState(7)
  const [uso, setUso] = useState<Awaited<ReturnType<typeof api.uso>>>([])
  const [diario, setDiario] = useState<UsoDia[]>([])
  useCarrega(() => {
    api
      .uso(ws, dias)
      .then(setUso)
      .catch(() => {})
    api
      .usoDiario(ws, dias)
      .then(setDiario)
      .catch(() => {})
  }, [ws, dias])
  const agenteDe = (id: string) => agentes.find((x) => x.id === id)
  // custo estimado com o cérebro atual de cada agente; null quando o modelo não tem preço
  const custoDe = (agenteId: string, entrada: number, saida: number) => {
    const a = agenteDe(agenteId)
    return a ? custo(a.provedor, a.modelo, entrada, saida, precos) : null
  }
  const total = uso.reduce((s, u) => s + u.entrada + u.saida, 0)
  const execucoes = uso.reduce((s, u) => s + u.execucoes, 0)
  const custos = uso.map((u) => custoDe(u.agenteId, u.entrada, u.saida))
  const custoTotal = custos.reduce<number>((s, c) => s + (c ?? 0), 0)
  const semPreco = custos.some((c) => c === null)
  // com uso e nenhum modelo com preço, US$ 0,00 enganaria: melhor dizer que não sabe
  const nenhumPreco = custos.length > 0 && custos.every((c) => c === null)
  const locais = uso
    .filter((u) => {
      const a = agenteDe(u.agenteId)
      return a && (a.provedor === 'ollama' || a.provedor === 'demo')
    })
    .reduce((s, u) => s + u.execucoes, 0)

  // um ponto por dia do período, com zero nos dias sem uso
  const pontos = useMemo(() => {
    const porDia = new Map<string, number>()
    for (const d of diario) porDia.set(d.dia, (porDia.get(d.dia) ?? 0) + d.entrada + d.saida)
    const lista: { dia: string; valor: number }[] = []
    const hoje = new Date()
    for (let i = Math.max(dias, 1) - 1; i >= 0; i--) {
      const d = new Date(hoje)
      d.setDate(hoje.getDate() - i)
      const chave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      lista.push({ dia: chave, valor: porDia.get(chave) ?? 0 })
    }
    return lista
  }, [diario, dias])
  const maior = Math.max(1, ...pontos.map((p) => p.valor))
  const dinheiro = (v: number) =>
    v.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })

  return (
    <>
      <header className="ajustes-topo">
        {semTopo ? <span className="espaco" /> : <h2>Uso e custo</h2>}
        <span className="linha">
          <Segmentado
            rotulo="Período"
            valor={String(dias)}
            opcoes={[
              { valor: '1', texto: 'Hoje' },
              { valor: '7', texto: '7 dias' },
              { valor: '30', texto: '30 dias' },
            ]}
            muda={(v) => setDias(Number(v))}
          />
          <Botao
            pequeno
            tipo="fantasma"
            icone="download"
            disabled={!diario.length}
            onClick={() =>
              baixaCsv(`uso-${dias}-dias.csv`, [
                ['dia', 'agente', 'execucoes', 'tokens_entrada', 'tokens_saida', 'custo_usd'],
                ...diario.map((d) => {
                  const c = custoDe(d.agenteId, d.entrada, d.saida)
                  return [
                    d.dia,
                    agenteDe(d.agenteId)?.nome ?? d.agenteId,
                    d.execucoes,
                    d.entrada,
                    d.saida,
                    c === null ? '' : c.toFixed(4),
                  ]
                }),
              ])
            }
          >
            CSV
          </Botao>
        </span>
      </header>
      <TetoDoMes />
      <div className="grade-numeros tres">
        <div className="cartao">
          <p className="numero-grande">{nenhumPreco ? 'sem preço conhecido' : dinheiro(custoTotal)}</p>
          <p className="discreto">
            {nenhumPreco
              ? 'custo estimado: preencha o preço dos modelos abaixo'
              : `custo estimado${semPreco ? ' (fora os modelos sem preço conhecido)' : ''}`}
          </p>
        </div>
        <div className="cartao">
          <p className="numero-grande">{execucoes}</p>
          <p className="discreto">execuções{locais ? ` · ${locais} de graça, no seu computador` : ''}</p>
        </div>
        <div className="cartao">
          <p className="numero-grande">{total.toLocaleString('pt-BR')}</p>
          <p className="discreto">tokens</p>
        </div>
      </div>
      {dias > 1 && (
        <section className="cartao grafico-uso" aria-label="Tokens por dia">
          <h3 className="pequeno discreto">Tokens por dia</h3>
          <div className="barras" style={{ gridTemplateColumns: `repeat(${pontos.length}, minmax(0, 1fr))` }}>
            {pontos.map((p) => (
              <div
                key={p.dia}
                className="barra-dia"
                title={`${p.dia}: ${p.valor.toLocaleString('pt-BR')} tokens`}
              >
                {pontos.length <= 14 && p.valor > 0 && <em className="barra-valor">{curto(p.valor)}</em>}
                <span style={{ height: `${Math.max(p.valor ? 4 : 0, (p.valor / maior) * 100)}%` }} />
              </div>
            ))}
          </div>
          <div
            className="barras-eixo discreto pequeno"
            style={{ gridTemplateColumns: `repeat(${pontos.length}, minmax(0, 1fr))` }}
          >
            {pontos.map((p, i) => (
              <span key={p.dia}>
                {i === pontos.length - 1
                  ? 'hoje'
                  : pontos.length <= 14 || i % 5 === 0
                    ? rotuloDia(p.dia)
                    : ''}
              </span>
            ))}
          </div>
        </section>
      )}
      <div className="lista-ajustes">
        {uso.length === 0 && <p className="discreto">Nenhum uso no período.</p>}
        {[...uso]
          .sort((a, b) => b.entrada + b.saida - (a.entrada + a.saida))
          .map((u) => {
            const a = agenteDe(u.agenteId)
            const parte = total ? ((u.entrada + u.saida) / total) * 100 : 0
            const c = custoDe(u.agenteId, u.entrada, u.saida)
            return (
              <div key={u.agenteId} className="linha-ajuste">
                <div className="linha">
                  {a && (
                    <Broto
                      cor={a.cor}
                      agenteId={a.id}
                      estado={a.estado}
                      expressao={a.expressao}
                      tamanho={36}
                    />
                  )}
                  <span className="item-textos">
                    <span className="item-nome">{a?.nome ?? 'Arquivado'}</span>
                    <span className="item-sub">{a ? nomeDoModelo(a.provedor, a.modelo) : ''}</span>
                  </span>
                </div>
                <div className="barra-uso" aria-hidden="true">
                  <span style={{ width: `${parte}%` }} />
                </div>
                <span className="discreto uso-numeros">
                  {u.execucoes} execuções · {(u.entrada + u.saida).toLocaleString('pt-BR')} tokens ·{' '}
                  <strong>
                    {c === null ? 'sem preço conhecido' : c === 0 ? 'grátis, local' : dinheiro(c)}
                  </strong>
                </span>
              </div>
            )
          })}
      </div>
      <PrecosProprios />
      <p className="discreto pequeno">
        Estimativa pelo preço de tabela por milhão de tokens e pelo cérebro atual de cada agente. Ollama e a
        demonstração rodam no seu computador e custam zero. A conta real é a do seu provedor.
      </p>
    </>
  )
}

/** Baixa linhas como CSV (separado por vírgula, com aspas quando precisa). */
export function baixaCsv(nome: string, linhas: (string | number)[][]) {
  const txt = linhas
    .map((l) =>
      l.map((v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))).join(','),
    )
    .join('\n')
  const url = URL.createObjectURL(new Blob([`\ufeff${txt}`], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** O teto do mês do time: passou, os agentes param até alguém aumentar. */
function TetoDoMes() {
  const painel = useEstado((e) => e.painel)
  const [valor, setValor] = useState(
    painel?.workspace.ajustes.tetoMensal ? String(painel.workspace.ajustes.tetoMensal) : '',
  )
  const [gasto, setGasto] = useState<number | null>(null)
  const ws = painel?.workspace
  useCarrega(() => {
    if (!ws) return
    const inicio = new Date()
    inicio.setDate(1)
    const dias = Math.max(1, Math.ceil((Date.now() - inicio.setHours(0, 0, 0, 0)) / 86_400_000))
    api
      .uso(ws.id, dias)
      .then((u) =>
        setGasto(
          u.reduce((s, x) => {
            const a = painel?.agentes.find((y) => y.id === x.agenteId)
            return s + (a ? (custo(a.provedor, a.modelo, x.entrada, x.saida, ws.ajustes.precos) ?? 0) : 0)
          }, 0),
        ),
      )
      .catch(() => {})
  }, [ws, painel?.agentes])
  if (!painel || !ws) return null
  const teto = ws.ajustes.tetoMensal
  const pode = painel.cargo !== 'membro'
  const n = Number(valor.replace(',', '.'))
  const valido = valor === '' || (Number.isFinite(n) && n > 0)
  const mudou = valor === '' ? teto !== null : n !== teto
  const parte = teto && gasto !== null ? Math.min(100, (gasto / teto) * 100) : 0
  return (
    <section className="cartao teto-mes">
      <div className="linha">
        <span className="item-textos">
          <span className="item-nome">Teto do mês</span>
          <span className="item-sub">
            {gasto === null ? '…' : `${dinheiro(gasto)} gastos neste mês`}
            {teto ? ` de ${dinheiro(teto)}` : ' · sem teto'}
          </span>
        </span>
        <span className="espaco" />
        <form
          className="linha"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!valido) return
            await api.ajusta(ws.id, { ajustes: { tetoMensal: valor === '' ? null : n } })
            await recarrega()
          }}
        >
          <span className="prefixo-campo">US$</span>
          <input
            inputMode="decimal"
            value={valor}
            disabled={!pode}
            onChange={(e) => setValor(e.target.value)}
            placeholder="sem teto"
            aria-label="Teto do mês em dólares"
            aria-invalid={!valido}
            className="campo-curto"
          />
          {mudou && pode && (
            <Botao pequeno type="submit" disabled={!valido}>
              Salvar
            </Botao>
          )}
        </form>
      </div>
      {teto ? (
        <div className={`barra-uso ${parte >= 90 ? 'quase' : ''}`} aria-hidden="true">
          <span style={{ width: `${parte}%` }} />
        </div>
      ) : null}
      <p className="discreto pequeno">
        Ao chegar no teto, os agentes param e avisam. Cada agente pode ter o próprio limite no perfil.
      </p>
    </section>
  )
}

/** Preço por milhão de tokens dos modelos que o broto.chat não conhece. */
function PrecosProprios() {
  const painel = useEstado((e) => e.painel)
  const [edita, setEdita] = useState<Record<string, { entrada: string; saida: string }>>({})
  if (!painel) return null
  const ws = painel.workspace
  const precos = ws.ajustes.precos
  const modelos = [
    ...new Set(painel.agentes.filter((a) => !temPreco(a.provedor, a.modelo)).map((a) => a.modelo)),
  ]
  if (!modelos.length) return null
  const pode = painel.cargo !== 'membro'
  return (
    <section className="grupo-ajustes">
      <h3>Preço dos modelos sem tabela</h3>
      <div className="lista-ajustes">
        {modelos.map((m) => {
          const atual = precos[m]
          const e = edita[m] ?? {
            entrada: atual ? String(atual.entrada) : '',
            saida: atual ? String(atual.saida) : '',
          }
          const num = (v: string) => Number(v.replace(',', '.'))
          const ok = e.entrada !== '' && e.saida !== '' && num(e.entrada) >= 0 && num(e.saida) >= 0
          return (
            <form
              key={m}
              className="linha-ajuste"
              onSubmit={async (ev) => {
                ev.preventDefault()
                if (!ok) return
                await api.ajusta(ws.id, {
                  ajustes: { precos: { ...precos, [m]: { entrada: num(e.entrada), saida: num(e.saida) } } },
                })
                await recarrega()
                setEdita(({ [m]: _, ...resto }) => resto)
              }}
            >
              <div className="item-textos">
                <span className="item-nome">{m}</span>
                <span className="item-sub">US$ por milhão de tokens (entrada / saída)</span>
              </div>
              <input
                inputMode="decimal"
                className="campo-curto"
                value={e.entrada}
                disabled={!pode}
                placeholder="entrada"
                aria-label={`Preço de entrada de ${m}`}
                onChange={(x) => setEdita((d) => ({ ...d, [m]: { ...e, entrada: x.target.value } }))}
              />
              <input
                inputMode="decimal"
                className="campo-curto"
                value={e.saida}
                disabled={!pode}
                placeholder="saída"
                aria-label={`Preço de saída de ${m}`}
                onChange={(x) => setEdita((d) => ({ ...d, [m]: { ...e, saida: x.target.value } }))}
              />
              {edita[m] && pode && (
                <Botao pequeno type="submit" disabled={!ok}>
                  Salvar
                </Botao>
              )}
            </form>
          )
        })}
      </div>
    </section>
  )
}

/** 98.400 → "98 mil"; 1.250.000 → "1,3 mi" */
const curto = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
    : n >= 1000
      ? `${Math.round(n / 1000)} mil`
      : String(n)

const rotuloDia = (d?: string) => {
  if (!d) return ''
  const [a, m, dia] = d.split('-').map(Number)
  return new Date(a ?? 0, (m ?? 1) - 1, dia ?? 1)
    .toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })
    .replace(' de ', ' ')
    .replace('.', '')
}

const GRUPOS_AUDITORIA: { chave: string; rotulo: string; icone: string; prefixos: string[] }[] = [
  { chave: 'tudo', rotulo: 'Tudo', icone: 'historico', prefixos: [] },
  { chave: 'aprovacoes', rotulo: 'Aprovações', icone: 'cadeado', prefixos: ['aprovacao.'] },
  { chave: 'agentes', rotulo: 'Agentes', icone: 'bot', prefixos: ['agente.', 'memoria.', 'habilidade.'] },
  { chave: 'trabalho', rotulo: 'Trabalho', icone: 'tarefas', prefixos: ['tarefa.', 'rotina.', 'entrega.'] },
  {
    chave: 'seguranca',
    rotulo: 'Acesso e segredos',
    icone: 'escudo',
    prefixos: ['segredo.', 'cofre.', 'pessoa.', 'conexao.', 'maquina.'],
  },
]

/** O ícone de um tipo de evento, para a linha se ler sem o código. */
const iconeDoEvento = (tipo: string) =>
  GRUPOS_AUDITORIA.find((g) => g.prefixos.some((p) => tipo.startsWith(p)))?.icone ?? 'historico'

function Auditoria() {
  const ws = useEstado((e) => e.ws) as string
  const painel = useEstado((e) => e.painel)
  const [eventos, setEventos] = useState<Evento[]>([])
  const [grupo, setGrupo] = useState('tudo')
  const [periodo, setPeriodo] = useState('30')
  const [ator, setAtor] = useState('')
  useCarrega(() => {
    const desde = periodo === 'tudo' ? undefined : Date.now() - Number(periodo) * 86_400_000
    api
      .auditoria(ws, { ...(desde ? { desde } : {}), ...(ator ? { ator } : {}) })
      .then(setEventos)
      .catch(() => {})
  }, [ws, periodo, ator])
  const g = GRUPOS_AUDITORIA.find((x) => x.chave === grupo)
  const lista = eventos.filter((e) => !g?.prefixos.length || g.prefixos.some((p) => e.tipo.startsWith(p)))
  const autor = (e: Evento) => {
    if (e.atorTipo === 'agente') {
      const a = painel?.agentes.find((x) => x.id === e.atorId)
      return a ? (
        <Broto cor={a.cor} agenteId={a.id} estado={a.estado} expressao={a.expressao} tamanho={28} />
      ) : (
        <span className="avatar-pessoa pequeno">?</span>
      )
    }
    const m = painel?.membros.find((x) => x.id === e.atorId)
    return m ? <AvatarPessoa nome={m.nome} tamanho={28} /> : <span className="avatar-pessoa pequeno">·</span>
  }
  const nome = (e: Evento) =>
    e.atorTipo === 'agente'
      ? painel?.agentes.find((a) => a.id === e.atorId)?.nome
      : painel?.membros.find((m) => m.id === e.atorId)?.nome
  return (
    <>
      <header className="ajustes-topo">
        <h2>Auditoria</h2>
        <Botao
          pequeno
          tipo="fantasma"
          icone="download"
          disabled={!lista.length}
          onClick={() =>
            baixaCsv('auditoria.csv', [
              ['quando', 'quem', 'tipo', 'o_que'],
              ...lista.map((e) => [
                new Date(e.criadoEm).toISOString(),
                nome(e) ?? 'Sistema',
                e.tipo,
                e.resumo,
              ]),
            ])
          }
        >
          CSV
        </Botao>
      </header>
      <div className="linha filtros-linha margem-baixo">
        <Escolha
          rotulo="Período"
          tamanho="p"
          valor={periodo}
          opcoes={[
            { valor: '1', rotulo: 'Últimas 24 horas' },
            { valor: '7', rotulo: 'Últimos 7 dias' },
            { valor: '30', rotulo: 'Últimos 30 dias' },
            { valor: '90', rotulo: 'Últimos 90 dias' },
            { valor: 'tudo', rotulo: 'Desde o começo' },
          ]}
          muda={setPeriodo}
        />
        <Escolha
          rotulo="Quem"
          tamanho="p"
          valor={ator}
          opcoes={[
            { valor: '', rotulo: 'Todo mundo' },
            ...(painel?.membros ?? []).map((m) => ({
              valor: m.id,
              rotulo: m.nome,
              grupo: 'Pessoas',
              marca: <AvatarPessoa nome={m.nome} tamanho={20} />,
            })),
            ...(painel?.agentes ?? []).map((a) => ({ ...opcaoAgente(a), grupo: 'Agentes' })),
          ]}
          muda={setAtor}
        />
      </div>
      <div className="filtros">
        {GRUPOS_AUDITORIA.map((x) => (
          <button
            key={x.chave}
            type="button"
            className={`pilula ${grupo === x.chave ? 'sel' : ''}`}
            onClick={() => setGrupo(x.chave)}
          >
            {x.rotulo}
          </button>
        ))}
      </div>
      <div className="lista-ajustes">
        {lista.length === 0 && <p className="discreto">Nada registrado aqui.</p>}
        {lista.map((e) => (
          <div key={e.id} className="linha-ajuste linha-auditoria">
            {autor(e)}
            <div className="item-textos">
              <span className="item-nome">{e.resumo}</span>
              <span className="item-sub">
                {nome(e) ?? 'Sistema'} · {quando(e.criadoEm)}
              </span>
            </div>
            <span className="auditoria-tipo" title={e.tipo}>
              <Icone nome={iconeDoEvento(e.tipo)} tamanho={15} />
            </span>
          </div>
        ))}
      </div>
    </>
  )
}
