import { criarDigitacao, enviaComGesto } from '@broto/mascote/comportamento'
import {
  type Agente,
  type Aprovacao,
  EMOJIS_DE_REACAO,
  type Execucao,
  LIMITE_DITADO_MS,
  type Mensagem as Msg,
  type Parte,
  type Passo,
  resumoEstragado,
  tamanhoLegivel,
} from '@broto/tipos'
import { corBroto } from '@broto/tokens'
import { Fragment, type KeyboardEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { api, erroDaDecisao } from '../api'
import { recarrega, useEstado } from '../store'
import { aprovo, cuidaDe } from '../telas/equipe/comum'
import { FormAjudaTela } from './AjudaNaTela'
import { BotaoAprovar, type ComoAprovou } from './BotaoAprovar'
import { motivoSemVoz, ouve, SEM_SOM } from './BotaoDitar'
import { acorda, Broto, reage } from './Broto'
import { hora, iniciais } from './base'
import { CartaoAprovacao, lembraPendente } from './CartaoAprovacao'
import { CartaoDelegacao } from './Delegacao'
import { insereDitado } from './ditado'
import { ErroConta } from './ErroConta'
import { DataEscolha, diaIso, Escolha } from './Escolha'
import { CartaoProposta } from './Gestao'
import { relogio, useGravador } from './gravador'
import { Icone } from './Icone'
import { PreviaDeLink } from './PreviaLink'
import {
  CartaoEnquete,
  CartaoEscolhas,
  CartaoFala,
  CartaoMemoria,
  CartaoMudanca,
  CartaoPagina,
  FormPergunta,
  FormSegredo,
  nomeDoAutor,
} from './pecas'
import { primeiroLink } from './primeiroLink'
import { Texto } from './Texto'

const origemPropria = typeof location === 'undefined' ? '' : location.origin

/** Data do separador: "hoje, 20:47", "ontem, 09:10" ou "qua, 9 de dez, 20:47". */
function dataSeparador(t: number) {
  const d = new Date(t)
  const hoje = new Date().setHours(0, 0, 0, 0)
  if (t >= hoje) return `Hoje, ${hora(t)}`
  if (t >= hoje - 864e5) return `Ontem, ${hora(t)}`
  return `${d
    .toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })
    .replace(/\./g, '')}, ${hora(t)}`
}

/** Mais de uma hora sem mensagem, ou outro dia: a linha do tempo ganha a data no meio. */
export const precisaSeparador = (m: Msg, ant: Msg | undefined) =>
  !ant ||
  m.criadoEm - ant.criadoEm > 3_600_000 ||
  new Date(m.criadoEm).getDate() !== new Date(ant.criadoEm).getDate()

export function Separador({ em }: { em: number }) {
  return (
    <div className="separador-data">
      <time dateTime={new Date(em).toISOString()}>{dataSeparador(em)}</time>
    </div>
  )
}

/** Os passos de um trabalho, num cartão que abre e fecha (como a lista de tarefas do turno). */
export function CartaoPassos({ itens, aberto: inicial }: { itens: Passo[]; aberto: boolean }) {
  const [aberto, setAberto] = useState(inicial)
  const feitos = itens.filter((p) => p.estado === 'feito').length
  const falhou = itens.some((p) => p.estado === 'falhou')
  const rodando = itens.some((p) => p.estado === 'rodando')
  const ms = itens.length > 1 ? (itens.at(-1)?.em ?? 0) - (itens[0]?.em ?? 0) : 0
  const tempo =
    ms >= 60_000 ? `${Math.round(ms / 60_000)} min` : ms >= 1000 ? `${Math.round(ms / 1000)} s` : ''
  return (
    <div className={`cartao-passos ${aberto ? 'aberto' : ''}`}>
      <button
        type="button"
        className="cartao-passos-topo"
        aria-expanded={aberto}
        onClick={() => setAberto((v) => !v)}
      >
        {rodando ? (
          <span className="girando" />
        ) : (
          <Icone
            nome={falhou ? 'falhou' : 'feito'}
            tamanho={16}
            className={falhou ? 'papel-texto-erro' : ''}
          />
        )}
        <span>
          {rodando
            ? `${feitos} de ${itens.length} ${itens.length === 1 ? 'passo' : 'passos'}`
            : `${itens.length} ${itens.length === 1 ? 'passo' : 'passos'}`}
          {tempo ? ` · ${tempo}` : ''}
        </span>
        <Icone nome={aberto ? 'baixo' : 'direita'} tamanho={14} />
      </button>
      {aberto && (
        <ol>
          {itens.map((p, i) => (
            <li key={i} className={`passo-linha passo-${p.estado}`}>
              {p.estado === 'rodando' ? (
                <span className="girando pequeno" />
              ) : (
                <Icone
                  nome={p.estado === 'feito' ? 'ok' : p.estado === 'falhou' ? 'x' : 'cadeado'}
                  tamanho={13}
                />
              )}
              <Texto texto={p.texto} />
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

/** Um arquivo entregue: ícone, nome e formato, baixar e abrir. */
export function CartaoArquivo({ parte }: { parte: Extract<Parte, { tipo: 'entrega' }> }) {
  const ws = useEstado((e) => e.ws) as string
  const url = api.urlEntrega(ws, parte.entregaId)
  // imagem entregue (da web ou feita pelo agente) aparece; o resto é o cartão do arquivo
  // resumo antigo tirado de um arquivo binário (vídeo, zip) não aparece como texto quebrado
  const resumo = resumoEstragado(parte.resumo) ? '' : parte.resumo
  if (['webm', 'mp4', 'm4v', 'mov'].includes(parte.formato))
    return (
      <figure className="imagem-entregue video-entregue">
        <video src={url} controls preload="metadata">
          <track kind="captions" />
        </video>
        <figcaption>
          <a href={url} download title="Baixar">
            {resumo ? `${parte.titulo} · ${resumo}` : parte.titulo}
          </a>
        </figcaption>
      </figure>
    )
  if (['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(parte.formato))
    return (
      <figure className="imagem-entregue">
        <a href={url} target="_blank" rel="noreferrer" title={parte.titulo}>
          <img src={url} alt={parte.titulo} loading="lazy" />
        </a>
        <figcaption>{resumo ? `${parte.titulo} · ${resumo}` : parte.titulo}</figcaption>
      </figure>
    )
  return (
    <div className="cartao-arquivo">
      <span className="arquivo-icone">
        <Icone nome="arquivo" tamanho={18} />
      </span>
      <span className="arquivo-textos">
        <span className="arquivo-nome">{parte.titulo}</span>
        <span className="arquivo-sub">
          {parte.formato.toUpperCase()}
          {resumo ? ` · ${resumo}` : ''}
        </span>
      </span>
      <a className="botao-icone" href={url} download aria-label={`Baixar ${parte.titulo}`} title="Baixar">
        <Icone nome="download" tamanho={16} />
      </a>
      <a
        className="botao-icone"
        href={url}
        target="_blank"
        rel="noreferrer"
        aria-label={`Abrir ${parte.titulo}`}
        title="Abrir"
      >
        <Icone nome="externo" tamanho={16} />
      </a>
    </div>
  )
}

/** Pessoa ou agente, no tamanho pedido. */
export function AvatarAutor({
  tipo,
  id,
  tamanho = 30,
}: {
  tipo: Msg['autorTipo']
  id: string | null
  tamanho?: number
}) {
  const agente = useEstado((e) =>
    tipo === 'agente' ? e.painel?.agentes.find((a) => a.id === id) : undefined,
  )
  const pessoa = useEstado((e) =>
    tipo === 'pessoa' ? e.painel?.membros.find((m) => m.id === id) : undefined,
  )
  if (agente)
    return (
      <Broto
        cor={agente.cor}
        estado={agente.estado}
        expressao={agente.expressao}
        agenteId={agente.id}
        tamanho={tamanho}
      />
    )
  return (
    <span className="avatar-pessoa" style={{ width: tamanho, height: tamanho, fontSize: tamanho * 0.36 }}>
      {tipo === 'sistema' ? (
        <Icone nome="ia" tamanho={tamanho * 0.5} />
      ) : tipo === 'integracao' ? (
        <Icone nome="tomada" tamanho={tamanho * 0.5} />
      ) : (
        iniciais(pessoa?.nome ?? '?')
      )}
    </span>
  )
}

/**
 * Uma mensagem na linha do tempo. As suas ficam à direita numa bolha azul; as dos outros à
 * esquerda numa bolha cinza. No canal, quem não é você ganha o Broto (ou as iniciais) e o nome
 * na cor dele, só na primeira de uma sequência.
 */
export function Bolha({
  m,
  aprovacoes,
  canal,
  agrupada,
  comoFizAberto,
  abreThread,
  edita,
  aoEditar,
  refaz,
  viraRegra,
  link,
}: {
  m: Msg
  aprovacoes: Aprovacao[]
  canal: boolean
  agrupada: boolean
  comoFizAberto: boolean
  abreThread?: ((id: string) => void) | undefined
  /** editar uma mensagem sua */
  edita?: ((id: string, texto: string) => Promise<unknown>) | undefined
  /** a pessoa começou a editar (o Broto do agente inclina a cabeça) */
  aoEditar?: (() => void) | undefined
  /** pedir de novo ao agente (na última resposta dele) */
  refaz?: (() => void) | undefined
  /** pedir ao agente que transforme esta correção numa regra do contrato do projeto */
  viraRegra?: ((texto: string) => void) | undefined
  /** endereço que abre a conversa nesta mensagem */
  link?: string | undefined
}) {
  const painel = useEstado((e) => e.painel)
  const conta = useEstado((e) => e.conta)
  const [copiado, setCopiado] = useState(false)
  const [linkCopiado, setLinkCopiado] = useState(false)
  const [editando, setEditando] = useState<string | null>(null)
  const [paleta, setPaleta] = useState(false)
  const ws = useEstado((e) => e.ws)
  if (!painel) return null
  const eu = conta?.pessoa?.id
  const reage = (emoji: string) => {
    setPaleta(false)
    if (ws) api.reage(ws, m.id, emoji).catch(() => {})
  }
  const nomeDe = (q: { tipo: 'pessoa' | 'agente'; id: string }) =>
    q.tipo === 'pessoa' && q.id === eu
      ? 'você'
      : q.tipo === 'agente'
        ? (painel.agentes.find((a) => a.id === q.id)?.nome ?? 'um agente')
        : (painel.membros.find((p) => p.id === q.id)?.nome ?? 'alguém')
  const minha = m.autorTipo === 'pessoa' && m.autorId === eu
  const sistema = m.autorTipo === 'sistema'
  const agente = m.autorTipo === 'agente' ? painel.agentes.find((a) => a.id === m.autorId) : undefined
  const nome = nomeDoAutor(m, painel.agentes, painel.membros, painel.integracoes)
  const primeiro = conta?.pessoa?.nome.split(' ')[0]?.toLowerCase()
  const mostraAutor = canal && !minha && !agrupada
  const corNome = agente && agente.cor in corBroto ? `var(--nome-${agente.cor})` : undefined

  const passos = m.partes.filter((p) => p.tipo === 'passos')
  const dentro: ReactNode[] = []
  const fora: ReactNode[] = []
  m.partes.forEach((p, i) => {
    if (p.tipo === 'entrega') dentro.push(<CartaoArquivo key={i} parte={p} />)
    else if (p.tipo === 'memoria') dentro.push(<CartaoMemoria key={i} parte={p} />)
    else if (p.tipo === 'pagina') dentro.push(<CartaoPagina key={i} parte={p} />)
    else if (p.tipo === 'delegacao') dentro.push(<CartaoDelegacao key={i} delegacaoId={p.delegacaoId} />)
    else if (p.tipo === 'fala') dentro.push(<CartaoFala key={i} parte={p} />)
    else if (p.tipo === 'mudanca') dentro.push(<CartaoMudanca key={i} parte={p} />)
    else if (p.tipo === 'proposta') dentro.push(<CartaoProposta key={i} id={p.propostaId} />)
    else if (p.tipo === 'erro') dentro.push(<ErroConta key={i} texto={p.texto} codigo={p.codigo} compacto />)
    else if (p.tipo === 'escolhas') fora.push(<CartaoEscolhas key={i} mensagemId={m.id} parte={p} />)
    else if (p.tipo === 'enquete') fora.push(<CartaoEnquete key={i} mensagemId={m.id} parte={p} />)
    else if (p.tipo === 'anexo') dentro.push(<AnexoNaMensagem key={i} anexo={p} />)
    else if (p.tipo === 'aprovacao') {
      // o pedido pendente fica em cima do campo de mensagem; aqui o cartão da decisão
      const ap = aprovacoes.find((a) => a.id === p.aprovacaoId)
      if (ap && ap.estado !== 'pendente') fora.push(<CartaoAprovacao key={i} ap={ap} />)
    }
  })
  const linkDaPrevia = m.autorTipo !== 'sistema' ? primeiroLink(m.texto, origemPropria) : null
  if (linkDaPrevia) dentro.push(<PreviaDeLink key="previa" url={linkDaPrevia} />)
  const temBolha = Boolean(m.texto.trim()) || dentro.length > 0

  if (sistema)
    return (
      <div className="msg-sistema">
        <Texto texto={m.texto} />
      </div>
    )

  return (
    <article
      className={`msg ${minha ? 'msg-minha' : 'msg-outra'} ${agrupada ? 'agrupada' : ''} ${canal ? 'no-canal' : ''}`}
    >
      {canal && !minha && (
        <span className="msg-avatar">
          {!agrupada && <AvatarAutor tipo={m.autorTipo} id={m.autorId} tamanho={36} />}
        </span>
      )}
      <div className="msg-coluna">
        {mostraAutor && (
          <span className="msg-nome" style={corNome ? { color: corNome } : undefined}>
            {nome}
            {m.autorTipo === 'integracao' && <span className="chip-mcp">app</span>}
          </span>
        )}
        {canal && minha && !agrupada && null}
        {editando !== null ? (
          <form
            className="bolha bolha-editando"
            onSubmit={async (e) => {
              e.preventDefault()
              if (!editando.trim() || !edita) return
              await edita(m.id, editando.trim())
              setEditando(null)
            }}
          >
            <textarea
              autoFocus
              value={editando}
              rows={Math.min(8, editando.split('\n').length + 1)}
              onChange={(e) => setEditando(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setEditando(null)
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  e.currentTarget.form?.requestSubmit()
                }
              }}
              aria-label="Editar mensagem"
            />
            <span className="linha">
              <button
                type="button"
                className="botao botao-fantasma botao-p"
                onClick={() => setEditando(null)}
              >
                Cancelar
              </button>
              <button type="submit" className="botao botao-principal botao-p" disabled={!editando.trim()}>
                Salvar
              </button>
            </span>
          </form>
        ) : (
          temBolha && (
            <div className="bolha">
              {m.texto.trim() && <Texto texto={m.texto} nomes={primeiro ? [primeiro] : []} />}
              {dentro}
            </div>
          )
        )}
        {fora}
        {/* como fez: depois do que disse, numa linha que abre */}
        {passos.map((p, i) =>
          p.tipo === 'passos' ? <CartaoPassos key={`p${i}`} itens={p.itens} aberto={comoFizAberto} /> : null,
        )}
        {m.reacoes?.length ? (
          <div className="msg-reacoes">
            {m.reacoes.map((r) => {
              const minhaReacao = r.quem.some((q) => q.tipo === 'pessoa' && q.id === eu)
              return (
                <button
                  key={r.emoji}
                  type="button"
                  className="msg-reacao"
                  aria-pressed={minhaReacao}
                  title={`${r.quem.map(nomeDe).join(', ')} ${r.quem.length === 1 ? 'reagiu' : 'reagiram'} ${r.emoji}`}
                  onClick={() => reage(r.emoji)}
                >
                  <span aria-hidden="true">{r.emoji}</span> {r.quem.length}
                </button>
              )
            })}
          </div>
        ) : null}
        {paleta && (
          <fieldset className="msg-paleta">
            <legend className="so-leitor">Reagir</legend>
            {EMOJIS_DE_REACAO.map((e) => (
              <button key={e} type="button" aria-label={`Reagir ${e}`} onClick={() => reage(e)}>
                {e}
              </button>
            ))}
          </fieldset>
        )}
        {abreThread && m.respostas ? (
          <button type="button" className="msg-respostas" onClick={() => abreThread(m.id)}>
            <Icone nome="conversa" tamanho={13} /> {m.respostas}{' '}
            {m.respostas === 1 ? 'resposta' : 'respostas'}
          </button>
        ) : null}
      </div>
      <div className="msg-acoes">
        <time className="msg-hora" dateTime={new Date(m.criadoEm).toISOString()}>
          {hora(m.criadoEm)}
        </time>
        <button
          type="button"
          aria-label="Reagir"
          title="Reagir"
          aria-expanded={paleta}
          onClick={() => setPaleta((v) => !v)}
        >
          <Icone nome={paleta ? 'x' : 'estrela'} tamanho={14} />
        </button>
        {m.texto.trim() && (
          <button
            type="button"
            aria-label="Copiar"
            title={copiado ? 'Copiado' : 'Copiar'}
            onClick={() => {
              navigator.clipboard?.writeText(m.texto).then(() => {
                setCopiado(true)
                setTimeout(() => setCopiado(false), 1200)
              })
            }}
          >
            <Icone nome={copiado ? 'ok' : 'copiar'} tamanho={14} />
          </button>
        )}
        {link && (
          <button
            type="button"
            aria-label="Copiar link da mensagem"
            title={linkCopiado ? 'Link copiado' : 'Copiar link da mensagem'}
            onClick={() => {
              navigator.clipboard?.writeText(link).then(() => {
                setLinkCopiado(true)
                setTimeout(() => setLinkCopiado(false), 1200)
              })
            }}
          >
            <Icone nome={linkCopiado ? 'ok' : 'link'} tamanho={14} />
          </button>
        )}
        {abreThread && (
          <button
            type="button"
            aria-label="Responder em thread"
            title="Responder em thread"
            onClick={() => abreThread(m.id)}
          >
            <Icone nome="conversa" tamanho={14} />
          </button>
        )}
        {minha && edita && editando === null && (
          <button
            type="button"
            aria-label="Editar"
            title="Editar"
            onClick={() => {
              setEditando(m.texto)
              aoEditar?.()
            }}
          >
            <Icone nome="lapis" tamanho={14} />
          </button>
        )}
        {minha && viraRegra && m.texto.trim() && (
          <button
            type="button"
            aria-label="Virar regra do projeto"
            title="Virar regra do projeto: o agente transforma esta correção numa checagem que roda sempre"
            onClick={() => viraRegra(m.texto)}
          >
            <Icone nome="escudo" tamanho={14} />
          </button>
        )}
        {refaz && (
          <button type="button" aria-label="Refazer a resposta" title="Refazer a resposta" onClick={refaz}>
            <Icone nome="reiniciar" tamanho={14} />
          </button>
        )}
      </div>
    </article>
  )
}

/** Quem está trabalhando nesta conversa agora, logo acima do campo de mensagem. */
export function AguardandoRespostas({ ativas }: { ativas: Execucao[] }) {
  const ws = useEstado((e) => e.ws) as string
  const agentes = useEstado((e) => e.painel?.agentes) ?? []
  const [aberto, setAberto] = useState(true)
  if (!ativas.length) return null
  const prontas = ativas.filter((e) => e.estado === 'esperando').length
  return (
    <section className="pilha-cartao" aria-live="polite">
      <button
        type="button"
        className="pilha-topo"
        aria-expanded={aberto}
        onClick={() => setAberto((v) => !v)}
      >
        <span className="girando" />
        <strong>Trabalhando</strong>
        <span className="espaco" />
        <span className="discreto">
          {prontas}/{ativas.length}
        </span>
        <Icone nome={aberto ? 'baixo' : 'cima'} tamanho={14} />
      </button>
      {aberto &&
        ativas.map((e) => {
          const a = agentes.find((x) => x.id === e.agenteId)
          const passo = e.passos.at(-1)?.texto.replace(/`/g, '')
          return (
            <div key={e.id} className="pilha-linha">
              {a && (
                <Broto cor={a.cor} agenteId={a.id} estado={a.estado} expressao={a.expressao} tamanho={18} />
              )}
              <strong>{a?.nome}</strong>
              <span className="pilha-texto">
                {e.estado === 'na_fila' ? 'vai começar' : (passo ?? e.titulo)}
              </span>
              <span className="espaco" />
              <span className={e.estado === 'esperando' ? 'papel-texto-atencao' : 'discreto'}>
                {e.estado === 'esperando'
                  ? 'Esperando você'
                  : e.estado === 'na_fila'
                    ? 'Na fila'
                    : 'Trabalhando'}
              </span>
              {e.estado !== 'esperando' && (
                <button type="button" className="link-botao pequeno" onClick={() => api.para(ws, e.id)}>
                  Parar
                </button>
              )}
            </div>
          )
        })}
    </section>
  )
}

/** "Seiva precisa de você": o pedido de aprovação aberto, com permitir e recusar ali mesmo. */
export function PrecisaDeVoce({ aprovacoes }: { aprovacoes: Aprovacao[] }) {
  const ws = useEstado((e) => e.ws) as string
  const agentes = useEstado((e) => e.painel?.agentes) ?? []
  const [aberto, setAberto] = useState(true)
  const [ocupado, setOcupado] = useState('')
  const [erro, setErro] = useState('')
  const painel = useEstado((e) => e.painel)
  const eu = useEstado((e) => e.conta?.pessoa?.id) ?? ''
  useEffect(() => {
    for (const ap of aprovacoes) lembraPendente(ap.id)
  }, [aprovacoes])
  if (!aprovacoes.length) return null
  const primeira = aprovacoes[0] as Aprovacao
  const decido = (ap: Aprovacao) => {
    const ag = agentes.find((x) => x.id === ap.agenteId)
    return !painel || !ag || aprovo(painel, eu, ag)
  }
  const quemDecide = (ap: Aprovacao) => {
    const ag = agentes.find((x) => x.id === ap.agenteId)
    const id = ag && painel ? cuidaDe(painel, ag) : null
    return (id && painel?.membros.find((m) => m.id === id)?.nome) || 'quem cuida dele'
  }
  const a = agentes.find((x) => x.id === primeira.agenteId)
  const decide = async (ap: Aprovacao, d: 'aprovada' | 'recusada', sempre = false, como?: ComoAprovou) => {
    setOcupado(ap.id)
    setErro('')
    try {
      await api.decide(ws, ap.id, d, sempre, como, ap.versao)
    } catch (e) {
      // 409: o pedido mudou ou já foi decidido; recarrega e o servidor diz o que fazer
      setErro(erroDaDecisao(e, () => recarrega().catch(() => {})))
    } finally {
      setOcupado('')
    }
  }
  return (
    <section className="pilha-cartao precisa" aria-label="Precisa de você">
      <button
        type="button"
        className="pilha-topo"
        aria-expanded={aberto}
        onClick={() => setAberto((v) => !v)}
      >
        <span className="ponto-atencao" />
        <strong>
          {a?.nome ?? 'Um agente'} precisa de você
          {aprovacoes.length > 1 ? ` · ${aprovacoes.length} pedidos` : ''}
        </strong>
        <span className="espaco" />
        <Icone nome={aberto ? 'baixo' : 'cima'} tamanho={14} />
      </button>
      {aberto &&
        aprovacoes.map((ap) => (
          <div key={ap.id} className="pedido-aberto">
            <div className="linha">
              <strong className="pedido-aberto-titulo">{ap.titulo}</strong>
              <span className="espaco" />
              <span className={`selo-espera ${ap.risco === 'alto' ? 'risco' : ''}`}>
                <span className="girando pequeno" />{' '}
                {ap.risco === 'alto' ? 'Ação de risco' : 'Esperando você'}
              </span>
            </div>
            {!decido(ap) ? (
              <p className="discreto pequeno pedido-de-outro">
                <Icone nome="cadeado" tamanho={12} /> Quem decide é {quemDecide(ap)}. Você vê o pedido, mas
                não aprova.
              </p>
            ) : ap.ferramenta === 'cofre_pedir' ? (
              <FormSegredo aprovacao={ap} />
            ) : ap.ferramenta === 'perguntar' ? (
              <FormPergunta aprovacao={ap} />
            ) : ap.ferramenta === 'pedir_ajuda_na_tela' ? (
              <FormAjudaTela aprovacao={ap} />
            ) : (
              <>
                {ap.resumo && <pre className="pedido-aberto-resumo">{ap.resumo}</pre>}
                {ap.motivo && (
                  <p className="pedido-motivo">
                    <Icone nome="escudo" tamanho={12} /> {ap.motivo}
                  </p>
                )}
                <div className="linha pedido-aberto-acoes">
                  <BotaoAprovar
                    tipo="claro"
                    pequeno
                    irreversivel={ap.irreversivel}
                    disabled={ocupado === ap.id}
                    onAprova={(como) => decide(ap, 'aprovada', false, como)}
                  />
                  <button
                    type="button"
                    className="botao botao-fantasma botao-p"
                    disabled={ocupado === ap.id}
                    onClick={() => decide(ap, 'recusada')}
                  >
                    Recusar
                  </button>
                  <span className="espaco" />
                  {ap.liberavel && !ap.irreversivel && (
                    <button
                      type="button"
                      className="link-botao pequeno discreto"
                      disabled={ocupado === ap.id}
                      title="Esta ferramenta não pede mais aprovação para este agente"
                      onClick={() => decide(ap, 'aprovada', true)}
                    >
                      Sempre permitir
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        ))}
      {erro && (
        <p className="erro-texto pequeno pedido-erro" role="alert">
          <Icone nome="falhou" tamanho={13} /> {erro}
        </p>
      )}
    </section>
  )
}

/** O campo de mensagem: uma pílula com + à esquerda e enviar (ou parar) à direita. */
/** Um anexo na mensagem (ADR 0068): imagem aparece; o resto é um cartão que baixa. */
function AnexoNaMensagem({ anexo }: { anexo: Extract<Parte, { tipo: 'anexo' }> }) {
  const ws = useEstado((e) => e.ws) as string
  const url = api.urlAnexo(ws, anexo.id)
  if (anexo.mime.startsWith('audio/'))
    return (
      <div className="anexo-audio">
        {/* biome-ignore lint/a11y/useMediaCaption: mensagem de voz; o texto da mensagem é a transcrição */}
        <audio controls preload="metadata" src={url} />
        <span className="discreto pequeno">
          {anexo.voz
            ? `Mensagem de voz · ${relogio(anexo.voz.duracaoMs)}${anexo.voz.transcrita ? '' : ' · sem transcrição'}`
            : anexo.nome}
        </span>
      </div>
    )
  if (/^image\/(png|jpeg|webp|gif)$/.test(anexo.mime))
    return (
      <a className="anexo-imagem" href={url} target="_blank" rel="noreferrer" title={anexo.nome}>
        <img src={url} alt={anexo.nome} loading="lazy" />
      </a>
    )
  return (
    <a className="anexo-arquivo" href={url} download={anexo.nome}>
      <Icone nome="arquivo" tamanho={18} />
      <span className="anexo-nome">{anexo.nome}</span>
      <span className="discreto">{tamanhoLegivel(anexo.tamanho)}</span>
    </a>
  )
}

const LIMITE_ANEXO = 10 * 1024 * 1024 - 64 * 1024

interface Pendente {
  chave: string
  nome: string
  tamanho: number
  estado: 'subindo' | 'pronto' | 'erro'
  id?: string
  erro?: string
}

const HORAS = Array.from(
  { length: 48 },
  (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`,
)

/** Os horários prontos: daqui a 1 hora, amanhã às 9h e a próxima segunda às 9h. */
export function horariosProntos(agora = new Date()) {
  const amanha = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1, 9, 0)
  const segunda = new Date(
    agora.getFullYear(),
    agora.getMonth(),
    agora.getDate() + ((8 - agora.getDay()) % 7 || 7),
    9,
    0,
  )
  const lista = [
    { rotulo: 'Daqui a 1 hora', quando: agora.getTime() + 3_600_000 },
    { rotulo: 'Amanhã às 9:00', quando: amanha.getTime() },
  ]
  // segunda que não é amanhã
  if (segunda.getTime() !== amanha.getTime())
    lista.push({ rotulo: 'Segunda às 9:00', quando: segunda.getTime() })
  return lista
}

function EscolheHorario({ escolhe, fecha }: { escolhe: (quando: number) => void; fecha: () => void }) {
  const [dia, setDia] = useState(diaIso(new Date(Date.now() + 86_400_000)))
  const [hora, setHora] = useState('09:00')
  const [h, m] = hora.split(':').map(Number)
  const [a, mes, d] = dia.split('-').map(Number)
  const escolhido = a && mes && d ? new Date(a, mes - 1, d, h ?? 9, m ?? 0).getTime() : 0
  return (
    <fieldset className="agenda-envio">
      <legend className="discreto pequeno">Enviar depois, como você:</legend>
      {horariosProntos().map((x) => (
        <button
          key={x.rotulo}
          type="button"
          className="botao botao-secundario botao-p"
          onClick={() => escolhe(x.quando)}
        >
          {x.rotulo}
        </button>
      ))}
      <span className="agenda-outro">
        <DataEscolha rotulo="Dia" valor={dia} muda={setDia} limpar={false} tamanho="p" />
        <Escolha
          rotulo="Hora"
          valor={hora}
          opcoes={HORAS.map((x) => ({ valor: x, rotulo: x }))}
          muda={setHora}
        />
        <button
          type="button"
          className="botao botao-principal botao-p"
          disabled={escolhido < Date.now() + 60_000}
          onClick={() => escolhe(escolhido)}
        >
          Agendar
        </button>
      </span>
      <button type="button" className="botao-icone" aria-label="Fechar" onClick={fecha}>
        <Icone nome="x" tamanho={14} />
      </button>
    </fieldset>
  )
}

export function CampoMensagem({
  para,
  envia,
  anexa,
  agente,
  placeholder,
  onDigitando,
  trabalhando,
  parar,
  agenda,
}: {
  para: string
  envia: (
    t: string,
    anexos?: string[],
    voz?: { anexo: string; duracaoMs: number; transcricao?: string },
  ) => Promise<void>
  /** enviar depois: o servidor manda no horário, como a pessoa; sem isto, o campo não agenda */
  agenda?: ((t: string, quando: number) => Promise<void>) | undefined
  /** sobe um arquivo para a conversa (ADR 0068); sem isto, o campo não anexa */
  anexa?: ((f: File) => Promise<{ id: string }>) | undefined
  agente?: Agente | null | undefined
  placeholder?: string | undefined
  onDigitando?: ((sim: boolean) => void) | undefined
  trabalhando?: boolean | undefined
  parar?: (() => void) | undefined
}) {
  const agentes = useEstado((e) => e.painel?.agentes)
  const habilidades = useEstado((e) => e.painel?.habilidades)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [mais, setMais] = useState(false)
  const [agendando, setAgendando] = useState(false)
  const ref = useRef<HTMLTextAreaElement>(null)
  const seletor = useRef<HTMLInputElement>(null)
  // arquivos escolhidos: sobem na hora e vão na mensagem pelo id (ADR 0068)
  const [pendentes, setPendentes] = useState<Pendente[]>([])
  const sobe = (fs: File[]) => {
    if (!anexa) return
    for (const f of fs.slice(0, 10)) {
      const chave = `${f.name}-${f.size}-${Math.random()}`
      if (f.size > LIMITE_ANEXO) {
        setPendentes((p) => [
          ...p,
          { chave, nome: f.name, tamanho: f.size, estado: 'erro', erro: 'maior que 10 MB' },
        ])
        continue
      }
      setPendentes((p) => [...p, { chave, nome: f.name, tamanho: f.size, estado: 'subindo' }])
      anexa(f).then(
        (a) =>
          setPendentes((p) => p.map((x) => (x.chave === chave ? { ...x, estado: 'pronto', id: a.id } : x))),
        (e) =>
          setPendentes((p) =>
            p.map((x) => (x.chave === chave ? { ...x, estado: 'erro', erro: (e as Error).message } : x)),
          ),
      )
    }
  }
  const prontos = pendentes.filter((p) => p.estado === 'pronto' && p.id).map((p) => p.id as string)
  // a fala vira texto: o microfone dita no campo; a mensagem de voz, com o áudio, fica no +
  const ws = useEstado((e) => e.ws)
  const gravador = useGravador()
  const [gravandoPara, setGravandoPara] = useState<'ditado' | 'voz'>('ditado')
  const [transcrevendo, setTranscrevendo] = useState(false)
  // onde o cursor estava ao começar a ditar: o texto entra ali
  const selecao = useRef<[number, number] | null>(null)
  const grava = async (para: 'ditado' | 'voz') => {
    setErro('')
    if (!ws) return
    if (para === 'ditado') {
      // antes de abrir o microfone: sem motor de voz, falar não adianta
      const motivo = await motivoSemVoz(ws)
      if (motivo) {
        setErro(motivo)
        return
      }
      const el = ref.current
      selecao.current = el ? [el.selectionStart, el.selectionEnd] : null
    }
    setGravandoPara(para)
    await gravador
      .comeca(para === 'ditado' ? LIMITE_DITADO_MS : undefined)
      .catch((e) => setErro((e as Error).message))
  }
  const terminaDitado = async () => {
    const g = await gravador.para()
    if (!g) {
      setErro(SEM_SOM)
      return
    }
    if (g.duracaoMs < 700) {
      setErro('Áudio curto demais. Fale de novo.')
      return
    }
    setTranscrevendo(true)
    try {
      const dito = ws ? await ouve(ws, g.audio, g.duracaoMs) : ''
      if (!dito.trim()) {
        setErro('Não deu para entender. Fale de novo, mais perto do microfone.')
        return
      }
      const [inicio, fim] = selecao.current ?? [texto.length, texto.length]
      const r = insereDitado(texto, dito, inicio, fim)
      setTexto(r.texto)
      requestAnimationFrame(() => {
        ref.current?.focus()
        ref.current?.setSelectionRange(r.cursor, r.cursor)
      })
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setTranscrevendo(false)
    }
  }
  // mensagem de voz: sobe o áudio e, junto, transcreve pelo ditado; sem ditado, o servidor tenta
  const mandaVoz = async () => {
    if (!anexa) return
    setErro('')
    const g = await gravador.para()
    if (!g) {
      setErro(SEM_SOM)
      return
    }
    if (g.duracaoMs < 700) {
      setErro('Áudio curto demais. Grave de novo.')
      return
    }
    setEnviando(true)
    try {
      const ext = g.audio.type.includes('mp4') ? 'm4a' : g.audio.type.includes('ogg') ? 'ogg' : 'webm'
      const [a, dito] = await Promise.all([
        anexa(new File([g.audio], `voz.${ext}`, { type: g.audio.type.split(';')[0] })),
        ws ? ouve(ws, g.audio, g.duracaoMs).catch(() => '') : '',
      ])
      await envia('', [a.id], {
        anexo: a.id,
        duracaoMs: g.duracaoMs,
        ...(dito.trim() ? { transcricao: dito.trim() } : {}),
      })
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setEnviando(false)
    }
  }
  const subindo = pendentes.some((p) => p.estado === 'subindo')
  // o Broto do agente acompanha o campo (#420); o texto só é lido aqui, nada vai para log
  const agenteId = agente?.id
  const expressao = agente?.expressao
  const dormindo = useRef(false)
  dormindo.current = agente?.estado === 'dormindo'
  const digitacao = useMemo(
    () =>
      criarDigitacao({
        reage: (r) => {
          if (!agenteId) return
          // cada acompanhar mantém os olhos abertos enquanto a pessoa digita
          if (dormindo.current) acorda(agenteId)
          reage(agenteId, r)
        },
        // dormindo: a 1ª tecla abre os olhos e o acompanhar vem depois que eles abrem (#554)
        acorda: () => (agenteId !== undefined && dormindo.current ? acorda(agenteId) : false),
      }),
    [agenteId],
  )
  useEffect(() => digitacao.para, [digitacao])
  const mencao = texto.match(/@([\p{L}\d_-]*)$/u)?.[1]
  const sugestoes =
    mencao !== undefined
      ? (agentes ?? []).filter((a) => a.nome.toLowerCase().startsWith(mencao.toLowerCase())).slice(0, 6)
      : []
  const barra = texto.match(/^\/([a-z0-9-]*)$/)?.[1]
  const skills =
    barra !== undefined
      ? (habilidades ?? [])
          .filter((h) => (!h.agenteId || h.agenteId === agente?.id) && h.nome.startsWith(barra))
          .slice(0, 6)
      : []
  const [sel, setSel] = useState(0)
  const opcoes = sugestoes.length ? sugestoes.length : skills.length
  // biome-ignore lint/correctness/useExhaustiveDependencies: volta ao primeiro quando a lista muda
  useEffect(() => setSel(0), [mencao, barra])

  const avisa = useRef(onDigitando)
  avisa.current = onDigitando
  useEffect(() => {
    if (!texto.trim()) {
      avisa.current?.(false)
      return
    }
    avisa.current?.(true)
    const t = setTimeout(() => avisa.current?.(false), 1500)
    return () => clearTimeout(t)
  }, [texto])

  // biome-ignore lint/correctness/useExhaustiveDependencies: a altura acompanha o texto
  useEffect(() => {
    const t = ref.current
    if (!t) return
    t.style.height = 'auto'
    t.style.height = `${Math.min(t.scrollHeight, 240)}px`
  }, [texto])

  const manda = async () => {
    const t = texto.trim()
    if ((!t && !prontos.length) || enviando || subindo) return
    setEnviando(true)
    setErro('')
    // o gesto do envio sai antes da resposta e vence os eventos do servidor dele (#554);
    // se o envio falha, o Broto faz `ops` no lugar (#579)
    digitacao.para()
    try {
      await enviaComGesto(
        t,
        (x) => envia(x, prontos),
        (r) => {
          if (agenteId) reage(agenteId, r, { daPessoa: true })
        },
        expressao,
      )
      setTexto('')
      setPendentes([])
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setEnviando(false)
      ref.current?.focus()
    }
  }
  const escolhe = (i: number) => {
    const a = sugestoes[i]
    const h = skills[i]
    if (a) setTexto(texto.replace(/@[\p{L}\d_-]*$/u, `@${a.nome} `))
    else if (h) setTexto(`/${h.nome} `)
    ref.current?.focus()
  }
  const tecla = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (opcoes && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault()
      setSel((s) => (s + (e.key === 'ArrowDown' ? 1 : opcoes - 1)) % opcoes)
      return
    }
    if ((e.key === 'Enter' || e.key === 'Tab') && opcoes && !e.shiftKey) {
      e.preventDefault()
      escolhe(sel)
      return
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      manda()
    }
  }
  return (
    <div className="campo-mensagem">
      {(sugestoes.length > 0 || skills.length > 0) && (
        <div className="sugestoes-campo" id="sugestoes-campo" role="listbox" aria-label="Sugestões">
          {sugestoes.map((a, i) => (
            <Fragment key={a.id}>
              <button
                type="button"
                id={`sugestao-${i}`}
                role="option"
                aria-selected={sel === i}
                className={sel === i ? 'sel' : ''}
                onClick={() => escolhe(i)}
              >
                <Broto cor={a.cor} agenteId={a.id} estado={a.estado} expressao={a.expressao} tamanho={22} />
                <strong>{a.nome}</strong>
                <span className="discreto">{a.funcao}</span>
              </button>
            </Fragment>
          ))}
          {skills.map((h, i) => (
            <Fragment key={h.id}>
              <button
                type="button"
                id={`sugestao-${sugestoes.length + i}`}
                role="option"
                aria-selected={sel === i}
                className={sel === i ? 'sel' : ''}
                onClick={() => escolhe(i)}
              >
                <span className="habilidade-icone pequeno">
                  <Icone nome="raio" tamanho={13} />
                </span>
                <code>/{h.nome}</code>
                <span className="discreto">{h.titulo}</span>
              </button>
            </Fragment>
          ))}
        </div>
      )}
      {pendentes.length > 0 && (
        <ul className="anexos-pendentes" aria-label="Arquivos anexados">
          {pendentes.map((p) => (
            <li key={p.chave} className={`anexo-pendente ${p.estado}`} title={p.erro ?? p.nome}>
              <Icone nome={p.estado === 'erro' ? 'aviso' : 'arquivo'} tamanho={14} />
              <span className="anexo-nome">{p.nome}</span>
              <span className="discreto">
                {p.estado === 'subindo'
                  ? 'enviando…'
                  : p.estado === 'erro'
                    ? p.erro
                    : tamanhoLegivel(p.tamanho)}
              </span>
              <button
                type="button"
                aria-label={`Tirar ${p.nome}`}
                onClick={() => setPendentes((x) => x.filter((y) => y.chave !== p.chave))}
              >
                <Icone nome="x" tamanho={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: soltar arquivos é atalho; o + › Anexar faz o mesmo */}
      <div
        className="campo-pilula"
        onDragOver={(e) => {
          if (anexa && e.dataTransfer.types.includes('Files')) e.preventDefault()
        }}
        onDrop={(e) => {
          if (!anexa || !e.dataTransfer.files.length) return
          e.preventDefault()
          sobe([...e.dataTransfer.files])
        }}
      >
        {anexa && (
          <input
            ref={seletor}
            type="file"
            multiple
            hidden
            onChange={(e) => {
              sobe([...(e.currentTarget.files ?? [])])
              e.currentTarget.value = ''
            }}
          />
        )}
        <div className="menu-ancora">
          <button
            type="button"
            className="campo-mais"
            aria-label="Adicionar"
            aria-expanded={mais}
            onClick={() => setMais((v) => !v)}
          >
            <Icone nome="mais" tamanho={16} />
          </button>
          {mais && (
            <div className="menu menu-cima">
              <button
                type="button"
                onClick={() => {
                  setMais(false)
                  setTexto((t) => `${t}${t && !t.endsWith(' ') ? ' ' : ''}@`)
                  ref.current?.focus()
                }}
              >
                <Icone nome="bot" tamanho={15} /> Chamar um agente <kbd className="menu-kbd">@</kbd>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMais(false)
                  setTexto('/')
                  ref.current?.focus()
                }}
              >
                <Icone nome="raio" tamanho={15} /> Usar uma habilidade <kbd className="menu-kbd">/</kbd>
              </button>
              {anexa && (
                <button
                  type="button"
                  onClick={() => {
                    setMais(false)
                    seletor.current?.click()
                  }}
                >
                  <Icone nome="arquivo" tamanho={15} /> Anexar arquivos
                </button>
              )}
              {anexa && !texto.trim() && !pendentes.length && (
                <button
                  type="button"
                  onClick={() => {
                    setMais(false)
                    grava('voz')
                  }}
                >
                  <Icone nome="mic" tamanho={15} /> Mensagem de voz
                </button>
              )}
            </div>
          )}
        </div>
        {gravador.gravando && (
          <div className="gravando" role="status" aria-live="polite">
            <span className="ponto-gravando" aria-hidden="true" />
            <span>
              {gravandoPara === 'ditado' ? 'Ouvindo' : 'Gravando'} {relogio(gravador.decorrido)}
            </span>
            <span className="espaco" />
            <button type="button" className="gravando-cancelar" onClick={gravador.cancela}>
              Cancelar
            </button>
          </div>
        )}
        {transcrevendo && (
          <div className="gravando" role="status" aria-live="polite">
            <span className="girando pequeno" aria-hidden="true" />
            <span>Transcrevendo…</span>
          </div>
        )}
        <textarea
          hidden={gravador.gravando || transcrevendo}
          ref={ref}
          rows={1}
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value)
            if (e.target.value.trim()) digitacao.tecla()
            else digitacao.para()
          }}
          onFocus={() => {
            if (agenteId) reage(agenteId, 'olha-baixo')
          }}
          onKeyDown={tecla}
          onPaste={(e) => {
            const fs = [...e.clipboardData.files]
            if (anexa && fs.length) {
              e.preventDefault()
              sobe(fs)
            }
          }}
          placeholder={placeholder ?? `Mensagem para ${para}`}
          aria-label={`Mensagem para ${para}`}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={sugestoes.length > 0 || skills.length > 0}
          aria-controls={sugestoes.length > 0 || skills.length > 0 ? 'sugestoes-campo' : undefined}
          aria-activedescendant={sugestoes.length > 0 || skills.length > 0 ? `sugestao-${sel}` : undefined}
        />
        {!gravador.gravando && !transcrevendo && ws && (
          <button
            type="button"
            className="campo-enviar microfone"
            aria-label="Ditar"
            title="Ditar: fale e o texto entra no campo"
            disabled={enviando}
            onClick={() => grava('ditado')}
          >
            <Icone nome="mic" tamanho={16} />
          </button>
        )}
        {gravador.gravando ? (
          gravandoPara === 'ditado' ? (
            <button
              type="button"
              className="campo-enviar"
              aria-label="Terminar e transcrever"
              title="Terminar e transcrever"
              onClick={terminaDitado}
            >
              <Icone nome="ok" tamanho={16} />
            </button>
          ) : (
            <button type="button" className="campo-enviar" aria-label="Enviar áudio" onClick={mandaVoz}>
              <Icone nome="enviar" tamanho={16} />
            </button>
          )
        ) : transcrevendo ? null : trabalhando && !texto.trim() && !pendentes.length && parar ? (
          <button
            type="button"
            className="campo-enviar parar"
            aria-label="Parar"
            title="Parar o trabalho"
            onClick={parar}
          >
            <span className="quadrado" />
          </button>
        ) : (
          <>
            {agenda && texto.trim() && !pendentes.length && (
              <button
                type="button"
                className="campo-enviar campo-agendar"
                aria-label="Enviar depois"
                title="Enviar depois"
                aria-expanded={agendando}
                disabled={enviando}
                onClick={() => setAgendando((v) => !v)}
              >
                <Icone nome="relogio" tamanho={16} />
              </button>
            )}
            <button
              type="button"
              className="campo-enviar"
              aria-label="Enviar"
              disabled={(!texto.trim() && !prontos.length) || enviando || subindo}
              onClick={manda}
            >
              <Icone nome="enviar" tamanho={16} />
            </button>
          </>
        )}
      </div>
      {agenda && agendando && texto.trim() && (
        <EscolheHorario
          fecha={() => setAgendando(false)}
          escolhe={async (quando) => {
            setErro('')
            setEnviando(true)
            try {
              await agenda(texto.trim(), quando)
              setTexto('')
              setAgendando(false)
            } catch (e) {
              setErro((e as Error).message)
            } finally {
              setEnviando(false)
            }
          }}
        />
      )}
      {erro && <p className="erro-texto pequeno campo-erro">{erro}</p>}
    </div>
  )
}
