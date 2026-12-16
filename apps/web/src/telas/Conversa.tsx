import {
  type Aprovacao,
  type Conversa as Conv,
  type Mensagem as Msg,
  type Participante,
  podeFalar,
  podeNoCanal,
} from '@broto/tipos'
import { pedidoDeRegra } from '@broto/tipos/contrato'
import { corAgente } from '@broto/tokens'
import { type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { type Agendada, api, ErroApi } from '../api'
import { vai } from '../rota'
import { muda, ouveAvisos, pega, useEstado } from '../store'
import { Broto, reage } from '../ui/Broto'
import { AguardandoRespostas, Bolha, PrecisaDeVoce, precisaSeparador, Separador } from '../ui/Chat'
import { Icone } from '../ui/Icone'
import { linkDaMensagem, mensagemDoLink, semMensagem } from '../ui/linkMensagem'
import { nomeDoAutor } from '../ui/pecas'
import { sugestoesPara } from '../ui/sugestoes'
import { PerguntasDeOutroLugar } from './Caixa'
import { CampoRascunho } from './CampoRascunho'
import { CartaoComPonteiro } from './CartaoComPonteiro'
import { meuContexto } from './equipe/comum'
import { fundoDe } from './fundoConversa'
import { anuncio, decideRolagem, marcou, minha, primeiraNova, resumoChegadas, rotuloBotao } from './lugar'
import { PainelAgente, PainelCanal } from './PainelAgente'
import { ResumoDeVolta } from './ResumoDeVolta'
import { rascunhos } from './rascunhoNoAparelho'
import { SeletorFundo, useFundos } from './SeletorFundo'

// na demonstração a rota fica em memória: sem endereço para copiar nem ?m para ler
const memoriaDeRota = import.meta.env.VITE_ROTA === 'memoria'

/** Duas mensagens seguidas do mesmo autor, em menos de dois minutos e sem cartões, se juntam. */
const junta = (m: Msg, ant: Msg | undefined) =>
  Boolean(
    ant &&
      ant.autorId === m.autorId &&
      ant.autorTipo === m.autorTipo &&
      m.criadoEm - ant.criadoEm < 120_000 &&
      !m.partes.some((p) => p.tipo === 'passos'),
  )

const nomeDe = (m: Msg) => {
  const p = pega().painel
  return p ? nomeDoAutor(m, p.agentes, p.membros, p.integracoes) : ''
}
const nomePessoa = () => pega().conta?.pessoa?.nome ?? ''

export function Conversa({
  id,
  thread,
  painel: painelAberto,
}: {
  id: string
  thread: string | null
  painel: boolean
}) {
  const ws = useEstado((e) => e.ws) as string
  const painel = useEstado((e) => e.painel)
  const eu = useEstado((e) => e.conta?.pessoa?.id) ?? ''
  const execucoes = useEstado((e) => e.execucoes)
  const [conversa, setConversa] = useState<Conv | null>(null)
  const [participantes, setParticipantes] = useState<Participante[]>([])
  const [mensagens, setMensagens] = useState<Msg[] | null>(null)
  const [aprovacoes, setAprovacoes] = useState<Aprovacao[]>([])
  const [digitando, setDigitando] = useState(false)
  const [erro, setErro] = useState('')
  // buscar nesta conversa: ⌘F abre; Enter vai para a próxima ocorrência
  const [busca, setBusca] = useState<string | null>(null)
  const [achado, setAchado] = useState(0)
  const rolagem = useRef<HTMLElement>(null)
  // mensagem aberta por link: fica marcada por um instante
  const [ligada, setLigada] = useState<string | null>(null)
  useEffect(() => {
    if (!ligada) return
    const t = setTimeout(() => setLigada(null), 2600)
    return () => clearTimeout(t)
  }, [ligada])
  const colado = useRef(true)
  // não perder o lugar (#670): linha "Novas", o que chegou longe do fim, resposta longa aberta no começo
  const [novasDesde, setNovasDesde] = useState<string | null>(null)
  const [chegaram, setChegaram] = useState<Msg[]>([])
  const [longe, setLonge] = useState(false)
  const [lendoResposta, setLendoResposta] = useState(false)
  // a única região de status da conversa (#671): o leitor de tela lê só o que vai aqui
  const [anunciado, setAnunciado] = useState('')
  const relogioAviso = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  // avisos pontuais (ex.: "Rascunho recuperado"): limpa antes para o mesmo texto ser lido de novo
  const avisa = (t: string) => {
    clearTimeout(relogioAviso.current)
    setAnunciado('')
    relogioAviso.current = setTimeout(() => setAnunciado(t), 50)
  }
  useEffect(() => () => clearTimeout(relogioAviso.current), [])
  const abriu = useRef(false)
  // a resposta longa que já abriu no começo: não abre de novo a cada edição, reação ou aprovação
  const abertaNoInicio = useRef<string | null>(null)
  const fila = useRef<{
    n: number
    quem: string | null
    ultimo: number
    timer: ReturnType<typeof setTimeout> | null
  }>({ n: 0, quem: null, ultimo: 0, timer: null })

  useEffect(() => {
    muda(() => ({ aberta: id }))
    let vivo = true
    const euAgora = pega().conta?.pessoa?.id ?? ''
    const naoLidas = pega().painel?.conversas.find((c) => c.id === id)?.naoLidas ?? 0
    abriu.current = false
    abertaNoInicio.current = null
    colado.current = true
    setNovasDesde(null)
    setChegaram([])
    setLendoResposta(false)
    const f = fila.current
    const anunciadas = new Set<string>()
    // a região de status fala no máximo a cada 5 s, juntando o que chegou no meio
    const anuncia = (m: Msg) => {
      f.n++
      if (!f.quem && marcou(m, nomePessoa())) f.quem = nomeDe(m)
      if (f.timer) return
      f.timer = setTimeout(
        () => {
          setAnunciado(anuncio(f.n, f.quem))
          f.n = 0
          f.quem = null
          f.ultimo = Date.now()
          f.timer = null
        },
        Math.max(500, 5000 - (Date.now() - f.ultimo)),
      )
    }
    Promise.all([api.conversa(ws, id), api.mensagens(ws, id), api.aprovacoes(ws)])
      .then(([c, ms, aps]) => {
        if (!vivo) return
        setConversa(c.conversa)
        setParticipantes(c.participantes)
        setMensagens(ms)
        setNovasDesde(primeiraNova(ms, naoLidas, euAgora))
        setAprovacoes(aps)
      })
      .catch((e) => {
        // conversa apagada ou sem acesso: o rascunho dela some deste aparelho
        const semAcesso = e instanceof ErroApi && (e.status === 403 || e.status === 404)
        if (semAcesso) rascunhos.apagaDaConversa(ws, id)
        setErro(e.message)
      })
    api.lida(ws, id).catch(() => {})
    muda((e) =>
      e.painel
        ? {
            painel: {
              ...e.painel,
              conversas: e.painel.conversas.map((c) => (c.id === id ? { ...c, naoLidas: 0 } : c)),
            },
          }
        : {},
    )
    const para = ouveAvisos((a) => {
      if (a.tipo === 'mensagem' && a.conversaId === id) {
        if (a.mensagem.threadId) {
          setMensagens(
            (ms) =>
              ms?.map((m) =>
                m.id === a.mensagem.threadId ? { ...m, respostas: (m.respostas ?? 0) + 1 } : m,
              ) ?? ms,
          )
        } else {
          setMensagens((ms) => (ms && !ms.some((m) => m.id === a.mensagem.id) ? [...ms, a.mensagem] : ms))
          const m = a.mensagem
          // o mesmo aviso pode chegar duas vezes (reconexão do SSE): anuncia e conta uma vez só
          if (!minha(m, euAgora) && !anunciadas.has(m.id)) {
            anunciadas.add(m.id)
            anuncia(m)
            // longe do fim: não move nada, só conta no botão e marca onde começou
            if (!colado.current) {
              setChegaram((l) => (l.some((x) => x.id === m.id) ? l : [...l, m]))
              setNovasDesde((d) => d ?? m.id)
            }
          }
          api.lida(ws, id).catch(() => {})
        }
      }
      if (a.tipo === 'mensagem-alterada' && a.conversaId === id)
        setMensagens(
          (ms) =>
            ms?.map((m) => (m.id === a.mensagem.id ? { ...a.mensagem, respostas: m.respostas } : m)) ?? ms,
        )
      if (a.tipo === 'aprovacao')
        setAprovacoes((l) => [a.aprovacao, ...l.filter((x) => x.id !== a.aprovacao.id)])
      if (a.tipo === 'conversa' && a.conversa.id === id) {
        setConversa((c) => (c ? { ...c, ...a.conversa } : c))
        api
          .conversa(ws, id)
          .then((c) => setParticipantes(c.participantes))
          .catch(() => {})
      }
    })
    return () => {
      vivo = false
      para()
      if (f.timer) clearTimeout(f.timer)
      f.timer = null
      // a contagem é desta conversa: não passa para a próxima
      f.n = 0
      f.quem = null
      muda(() => ({ aberta: null }))
    }
  }, [ws, id])

  const ativas = Object.values(execucoes).filter(
    (e) => e.conversaId === id && !e.threadId && ['na_fila', 'rodando', 'esperando'].includes(e.estado),
  )
  // na conversa direta com um agente, os pedidos dele de qualquer lugar (um canal, uma thread, uma
  // rotina sem conversa) aparecem aqui também: quem abre o agente que está esperando acha o que liberar
  const pendentes = [
    ...aprovacoes.filter((a) => a.estado === 'pendente' && a.conversaId === id),
    ...(conversa?.tipo === 'direta' && conversa.agenteId
      ? (painel?.aprovacoes ?? []).filter(
          (a) => a.estado === 'pendente' && a.agenteId === conversa.agenteId && a.conversaId !== id,
        )
      : []),
  ].filter((a, i, l) => l.findIndex((x) => x.id === a.id) === i)

  // ao abrir: na linha "Novas" se ela está a mais de uma tela do fim; senão no fim.
  // depois: desce sozinho só para quem está no fim; resposta de agente mais alta que a tela para no começo
  // biome-ignore lint/correctness/useExhaustiveDependencies: rola quando muda o que aparece embaixo
  useLayoutEffect(() => {
    const r = rolagem.current
    if (!r || !mensagens) return
    if (!abriu.current) {
      abriu.current = true
      // link de uma mensagem (?m=): abre nela, no meio da tela, e tira o ?m do endereço
      const pedida = memoriaDeRota ? null : mensagemDoLink(location.search)
      const alvo = pedida ? document.getElementById(`msg-${pedida}`) : null
      if (pedida) history.replaceState(null, '', semMensagem(location.pathname, location.search))
      if (alvo && pedida) {
        r.scrollTop = alvo.offsetTop - (r.clientHeight - alvo.offsetHeight) / 2
        colado.current = false
        setLonge(true)
        setLigada(pedida)
        return
      }
      const linha = document.getElementById('linha-novas')
      if (linha && r.scrollHeight - linha.offsetTop > 2 * r.clientHeight) {
        r.scrollTop = linha.offsetTop - 12
        colado.current = false
        setLonge(true)
      } else r.scrollTop = r.scrollHeight
      return
    }
    const ultima = mensagens[mensagens.length - 1]
    const el = ultima ? document.getElementById(`msg-${ultima.id}`) : null
    const acao = decideRolagem({
      noFim: colado.current,
      lendoResposta,
      minha: Boolean(ultima && minha(ultima, eu) && colado.current),
      deAgente: ultima?.autorTipo === 'agente',
      alturaUltima: el?.offsetHeight ?? 0,
      visivel: r.clientHeight,
      jaAbriu: Boolean(ultima && abertaNoInicio.current === ultima.id),
    })
    if (acao === 'fim') r.scrollTop = r.scrollHeight
    if (acao === 'inicio' && el && ultima) {
      abertaNoInicio.current = ultima.id
      r.scrollTop = el.offsetTop - 12
      colado.current = false
      setLendoResposta(true)
    }
  }, [mensagens, ativas.length, pendentes.length, digitando, lendoResposta])

  const vaiAoFim = () => {
    const r = rolagem.current
    if (!r) return
    const linha = document.getElementById('linha-novas')
    const naLinha = !lendoResposta && linha && linha.offsetTop - 12 > r.scrollTop + r.clientHeight
    const top = naLinha ? linha.offsetTop - 12 : r.scrollHeight
    const reduzido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    r.scrollTo({ top, behavior: reduzido ? 'auto' : 'smooth' })
    if (!naLinha) {
      colado.current = true
      setLendoResposta(false)
      setChegaram([])
    }
  }
  const vaiAoFimAgora = useRef(vaiAoFim)
  vaiAoFimAgora.current = vaiAoFim

  const agente = useMemo(
    () => (conversa?.agenteId ? (painel?.agentes.find((a) => a.id === conversa.agenteId) ?? null) : null),
    [conversa, painel],
  )

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        setBusca((b) => b ?? '')
      }
      // ⌘↓ vai para o fim sem tirar o foco do campo; dentro do campo o cursor também vai ao fim do texto
      if ((e.metaKey || e.ctrlKey) && e.key === 'ArrowDown') {
        const t = e.target as HTMLElement | null
        if (!t?.closest('textarea, input, [contenteditable="true"]')) e.preventDefault()
        vaiAoFimAgora.current()
      }
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [])
  const termo = busca?.trim().toLowerCase() ?? ''
  const achados = useMemo(
    () =>
      termo && mensagens
        ? mensagens.filter((m) => m.texto.toLowerCase().includes(termo)).map((m) => m.id)
        : [],
    [termo, mensagens],
  )
  const atual = achados.length
    ? achados[((achado % achados.length) + achados.length) % achados.length]
    : undefined
  useEffect(() => {
    if (!atual) return
    colado.current = false
    document.getElementById(`msg-${atual}`)?.scrollIntoView({ block: 'center' })
  }, [atual])
  const [fundos] = useFundos(ws)
  if (erro) return <p className="pagina erro-texto">{erro}</p>
  if (!conversa || !mensagens || !painel) return <div className="carregando" aria-busy="true" />

  const canal = conversa.tipo === 'canal'
  // numa direta em que outro agente respondeu (um pedido entre agentes), cada um aparece com o nome
  const variasVozes =
    canal || new Set(mensagens.filter((x) => x.autorTipo === 'agente').map((x) => x.autorId)).size > 1
  const ctx = meuContexto(painel, eu)
  const podeCanal = (acao: 'enviar' | 'chamar') =>
    !canal || podeNoCanal(acao, eu, ctx, conversa.permissoes ?? []).pode
  const podeEnviar = podeCanal('enviar')
  const podeChamar = podeCanal('chamar')
  const podeFalarAqui = !agente || podeFalar(eu, agente, ctx)
  const nomeConversa = canal ? `#${conversa.nome}` : (agente?.nome ?? conversa.nome)
  // o fundo toma a cor da conversa: a do agente na direta, a do workspace no canal (ADR 0070)
  const corDoFundo = !canal && agente ? (corAgente[agente.cor] ?? 'var(--acento)') : 'var(--acento)'
  const comoFiz = painel.workspace.ajustes.comoFizAberto
  const semPedido = !mensagens.some((m) => m.autorTipo === 'pessoa')
  const pensando = agente && (agente.estado === 'pensando' || ativas.some((e) => e.estado === 'na_fila'))
  // refazer: só na última resposta de agente, e quando ninguém está trabalhando aqui
  const ultimaDoAgente = ativas.length
    ? undefined
    : [...mensagens].reverse().find((m) => m.autorTipo === 'agente')
  const chegadas = resumoChegadas(chegaram, nomeDe, nomePessoa())
  const rotulo = rotuloBotao(chegadas, lendoResposta)
  const mostraBotao = lendoResposta || chegadas.n > 0 || longe

  return (
    <div className="conversa-tela">
      <section className="conversa-coluna">
        {busca !== null ? (
          <form
            className="busca-conversa"
            onSubmit={(e) => {
              e.preventDefault()
              setAchado((n) => n + 1)
            }}
          >
            <Icone nome="busca" tamanho={15} />
            <input
              autoFocus
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value)
                setAchado(0)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setBusca(null)
                if (e.key === 'Enter' && e.shiftKey) {
                  e.preventDefault()
                  setAchado((n) => n - 1)
                }
              }}
              placeholder={`Buscar em ${nomeConversa}`}
              aria-label="Buscar nesta conversa"
            />
            <span className="discreto pequeno">
              {termo
                ? achados.length
                  ? `${achados.indexOf(atual ?? '') + 1} de ${achados.length}`
                  : 'nada'
                : ''}
            </span>
            <button
              type="button"
              className="botao-icone"
              aria-label="Anterior"
              disabled={!achados.length}
              onClick={() => setAchado((n) => n - 1)}
            >
              <Icone nome="cima" tamanho={15} />
            </button>
            <button
              type="button"
              className="botao-icone"
              aria-label="Próxima"
              disabled={!achados.length}
              onClick={() => setAchado((n) => n + 1)}
            >
              <Icone nome="baixo" tamanho={15} />
            </button>
            <button
              type="button"
              className="botao-icone"
              aria-label="Fechar a busca"
              onClick={() => setBusca(null)}
            >
              <Icone nome="x" tamanho={15} />
            </button>
          </form>
        ) : (
          <button
            type="button"
            className="busca-conversa-abre"
            aria-label="Buscar nesta conversa (⌘F)"
            title="Buscar nesta conversa (⌘F)"
            onClick={() => setBusca('')}
          >
            <Icone nome="busca" tamanho={15} />
          </button>
        )}
        {busca === null && (
          <BaixarConversa
            ws={ws}
            conversaId={id}
            threadId={null}
            vazia={mensagens.length === 0}
            className="busca-conversa-abre exporta-conversa"
            rotulo="Baixar a conversa em Markdown"
            tamanho={15}
          />
        )}
        {busca === null && <SeletorFundo ws={ws} conversaId={id} cor={corDoFundo} />}
        <div
          className="lugar-area fundo-conversa"
          data-fundo={fundoDe(fundos, id)}
          style={{ '--fundo-cor': corDoFundo } as CSSProperties}
        >
          <section
            className="linha-tempo"
            ref={rolagem}
            // biome-ignore lint/a11y/noNoninteractiveTabindex: a lista rola pelo teclado e o Esc tira a linha "Novas"
            tabIndex={0}
            aria-label={`Mensagens de ${nomeConversa}`}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && e.target === e.currentTarget) setNovasDesde(null)
            }}
            onScroll={(e) => {
              const r = e.currentTarget
              const dist = r.scrollHeight - r.scrollTop - r.clientHeight
              colado.current = dist < 80
              const l = dist > r.clientHeight
              if (l !== longe) setLonge(l)
              if (colado.current) {
                if (chegaram.length) setChegaram([])
                if (lendoResposta) setLendoResposta(false)
              }
            }}
          >
            {semPedido && agente && (
              <CartaoComPonteiro agente={agente} className="vazio-agente">
                <Broto
                  cor={agente.cor}
                  estado={agente.estado}
                  expressao={digitando ? 'attentif' : agente.expressao}
                  olhar={digitando ? 'baixo' : undefined}
                  agenteId={agente.id}
                  tamanho={96}
                  seguir={!digitando}
                  interativo
                  reacao="piscadinha"
                />
                <h2>
                  <span className="vazio-cinza">{agente.nome} está pronto.</span>
                  <br />
                  Peça e veja {agente.nome.length > 10 ? 'o agente' : agente.nome}{' '}
                  <em className="palavra-viva">trabalhar</em>.
                </h2>
                <p className="discreto">{agente.funcao || 'Escreve, organiza, lembra e chama colegas.'}</p>
                <div className="vazio-sugestoes">
                  {sugestoesPara(agente).map((t) => (
                    <button key={t} type="button" className="sugestao" onClick={() => api.envia(ws, id, t)}>
                      {t}
                    </button>
                  ))}
                  {painel.habilidades
                    .filter((h) => !h.agenteId || h.agenteId === agente.id)
                    .slice(0, 2)
                    .map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        className="sugestao"
                        onClick={() => api.envia(ws, id, `/${h.nome}`)}
                      >
                        <Icone nome="raio" tamanho={12} /> /{h.nome}
                      </button>
                    ))}
                </div>
              </CartaoComPonteiro>
            )}
            {canal && mensagens.length === 0 && (
              <div className="vazio-agente">
                <span className="canal-icone enorme">
                  <Icone nome="hash" tamanho={34} />
                </span>
                <h2>
                  <span className="vazio-cinza">#{conversa.nome}</span>
                  <br />
                  Comece a conversa.
                </h2>
                <p className="discreto">Use @nome para chamar um agente. Todo mundo do canal vê.</p>
              </div>
            )}
            {mensagens.map((m, i) => {
              const ant = mensagens[i - 1]
              const sep = precisaSeparador(m, ant)
              return (
                <div
                  key={m.id}
                  id={`msg-${m.id}`}
                  className={`linha-msg ${achados.includes(m.id) ? 'achada' : ''} ${m.id === atual ? 'achada-atual' : ''} ${m.id === ligada ? 'msg-ligada' : ''}`}
                >
                  {sep && <Separador em={m.criadoEm} />}
                  {m.id === novasDesde && (
                    // biome-ignore lint/a11y/useSemanticElements: o separador leva o rótulo "Novas" dentro
                    <div
                      id="linha-novas"
                      className="linha-novas"
                      role="separator"
                      aria-label="Mensagens novas"
                    >
                      <span>Novas</span>
                    </div>
                  )}
                  <Bolha
                    m={m}
                    aprovacoes={aprovacoes}
                    canal={variasVozes}
                    agrupada={!sep && junta(m, ant)}
                    comoFizAberto={comoFiz}
                    abreThread={(t) => vai(`/w/${ws}/c/${id}/t/${t}`)}
                    edita={(mid, t) => api.editaMensagem(ws, mid, t)}
                    aoEditar={agente ? () => reage(agente.id, 'inclina-curioso') : undefined}
                    refaz={m.id === ultimaDoAgente?.id ? () => api.refaz(ws, id).catch(() => {}) : undefined}
                    viraRegra={
                      conversa.tipo === 'direta' && agente?.acessos.comandos === 'escrever'
                        ? (t) => api.envia(ws, id, pedidoDeRegra(t)).catch(() => {})
                        : undefined
                    }
                    link={memoriaDeRota ? undefined : linkDaMensagem(location.origin, ws, id, m.id)}
                  />
                </div>
              )
            })}
            {pensando && (
              <output className="pensando-linha" aria-label={`${agente.nome} está pensando`}>
                <Broto cor={agente.cor} agenteId={agente.id} estado="pensando" tamanho={28} />
                <span className="pensando-texto">
                  {agente.atividade || 'Pensando'}
                  <span className="reticencias" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                </span>
              </output>
            )}
          </section>
          {mostraBotao && (
            <button
              type="button"
              className={`ir-fim${rotulo.texto ? ' pilula' : ''}${lendoResposta ? ' fim-resposta' : chegadas.marcaram ? ' marcada' : ''}`}
              aria-label={rotulo.aria}
              title="Ir para o fim (⌘↓)"
              onClick={vaiAoFim}
            >
              <Icone nome="baixo" tamanho={14} />
              {rotulo.texto && <span className="ir-fim-conta">{rotulo.texto}</span>}
              {!lendoResposta && chegadas.n > 0 && (
                <span className="ir-fim-quem">{chegadas.marcaram ? 'marcaram você' : chegadas.quem}</span>
              )}
            </button>
          )}
        </div>
        <output className="so-leitor">{anunciado}</output>

        <div className="conversa-rodape">
          <ResumoDeVolta />
          <PrecisaDeVoce aprovacoes={pendentes} />
          {conversa.tipo === 'direta' && conversa.agenteId && (
            <PerguntasDeOutroLugar agenteId={conversa.agenteId} conversaId={id} />
          )}
          <AguardandoRespostas
            ativas={pendentes.length ? ativas.filter((e) => e.estado !== 'esperando') : ativas}
          />
          {!podeEnviar || !podeFalarAqui ? (
            <p className="campo-bloqueado">
              <Icone nome="cadeado" tamanho={14} />
              {!podeEnviar
                ? `Você não pode enviar mensagens em #${conversa.nome}.`
                : `Você não está entre quem pode falar com ${agente?.nome ?? 'este agente'}.`}{' '}
              Peça a quem cuida {canal ? 'do canal' : 'dele'}.
            </p>
          ) : (
            <>
              <AgendadasDaConversa ws={ws} conversaId={id} threadId={null} />
              <CampoRascunho
                chave={{ pessoa: eu, ws, conversa: id, thread: null }}
                anuncia={avisa}
                agenda={async (t, quando) => {
                  await api.agendaMensagem(ws, id, t, quando)
                  avisa('Mensagem agendada.')
                }}
                para={nomeConversa}
                agente={agente}
                onDigitando={setDigitando}
                trabalhando={ativas.some((e) => e.estado !== 'esperando')}
                parar={() => {
                  for (const e of ativas) if (e.estado !== 'esperando') api.para(ws, e.id)
                }}
                anexa={(f) => api.anexa(ws, id, f)}
                envia={async (t, anexos, voz) => {
                  colado.current = true
                  setNovasDesde(null)
                  setChegaram([])
                  setLendoResposta(false)
                  await api.envia(ws, id, t, null, anexos, voz)
                }}
                placeholder={
                  canal
                    ? podeChamar
                      ? `Mensagem para ${nomeConversa} · @ chama um agente`
                      : `Mensagem para ${nomeConversa} · aqui você não chama agentes`
                    : undefined
                }
              />
            </>
          )}
        </div>
      </section>

      {thread ? (
        <Thread
          conversaId={id}
          threadId={thread}
          anuncia={avisa}
          aprovacoes={aprovacoes}
          canal={variasVozes}
          fecha={() => vai(`/w/${ws}/c/${id}`)}
        />
      ) : painelAberto ? (
        agente ? (
          <PainelAgente key={agente.id} agenteId={agente.id} />
        ) : canal ? (
          <PainelCanal conversa={conversa} participantes={participantes} />
        ) : null
      ) : null}
    </div>
  )
}

function Thread({
  conversaId,
  threadId,
  anuncia,
  aprovacoes,
  canal,
  fecha,
}: {
  conversaId: string
  threadId: string
  anuncia: (t: string) => void
  aprovacoes: Aprovacao[]
  canal: boolean
  fecha: () => void
}) {
  const ws = useEstado((e) => e.ws) as string
  const eu = useEstado((e) => e.conta?.pessoa?.id) ?? ''
  const comoFiz = useEstado((e) => e.painel?.workspace.ajustes.comoFizAberto ?? false)
  const [ms, setMs] = useState<Msg[]>([])
  useEffect(() => {
    api.mensagens(ws, conversaId, threadId).then(setMs)
    return ouveAvisos((a) => {
      if (a.tipo === 'mensagem' && a.mensagem.threadId === threadId)
        setMs((l) => (l.some((m) => m.id === a.mensagem.id) ? l : [...l, a.mensagem]))
    })
  }, [ws, conversaId, threadId])
  return (
    <aside className="painel-direito" aria-label="Thread">
      <header className="painel-topo">
        <span className="painel-titulo">Thread</span>
        <span className="discreto pequeno">{Math.max(0, ms.length - 1)} respostas</span>
        <span className="espaco" />
        <BaixarConversa
          ws={ws}
          conversaId={conversaId}
          threadId={threadId}
          vazia={ms.length === 0}
          className="topo-botao topo-botao-32"
          rotulo="Baixar a thread em Markdown"
          tamanho={16}
        />
        <button type="button" className="topo-botao" aria-label="Fechar thread" onClick={fecha}>
          <Icone nome="x" tamanho={16} />
        </button>
      </header>
      <div className="linha-tempo estreita">
        {ms.map((m, i) => (
          <Bolha
            key={m.id}
            m={m}
            aprovacoes={aprovacoes}
            canal={canal}
            agrupada={junta(m, ms[i - 1])}
            comoFizAberto={comoFiz}
          />
        ))}
      </div>
      <div className="conversa-rodape">
        <AgendadasDaConversa ws={ws} conversaId={conversaId} threadId={threadId} />
        <CampoRascunho
          chave={{ pessoa: eu, ws, conversa: conversaId, thread: threadId }}
          anuncia={anuncia}
          para="a thread"
          placeholder="Responder na thread"
          envia={async (t) => {
            await api.envia(ws, conversaId, t, threadId)
          }}
          agenda={async (t, quando) => {
            await api.agendaMensagem(ws, conversaId, t, quando, threadId)
            anuncia('Mensagem agendada.')
          }}
        />
      </div>
    </aside>
  )
}

const quandoSai = (t: number) => {
  const dia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date(t))
  const dias = Math.round((dia(new Date(t)) - dia(new Date())) / 86_400_000)
  if (dias === 0) return `hoje, ${hora}`
  if (dias === 1) return `amanhã, ${hora}`
  return quandoSaiLongo(t)
}

const quandoSaiLongo = (t: number) =>
  new Intl.DateTimeFormat('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(t))

/** As mensagens que a pessoa agendou para esta conversa (ou thread), com cancelar; e a que falhou, com o motivo. */
function AgendadasDaConversa({
  ws,
  conversaId,
  threadId,
}: {
  ws: string
  conversaId: string
  threadId: string | null
}) {
  const [lista, setLista] = useState<Agendada[]>([])
  useEffect(() => {
    let vivo = true
    const carrega = () =>
      api
        .agendadas(ws)
        .then((l) => {
          if (vivo) setLista(l)
        })
        .catch(() => {})
    carrega()
    const para = ouveAvisos((a) => {
      if (a.tipo === 'agendada') carrega()
    })
    return () => {
      vivo = false
      para()
    }
  }, [ws])
  const daqui = lista.filter(
    (a) =>
      a.conversaId === conversaId &&
      a.threadId === threadId &&
      (a.estado === 'agendada' || (a.estado === 'falhou' && Date.now() - a.quando < 86_400_000)),
  )
  if (!daqui.length) return null
  return (
    <ul className="agendadas" aria-label="Mensagens agendadas">
      {daqui.map((a) => (
        <li key={a.id} className={`agendada ${a.estado}`}>
          <Icone nome={a.estado === 'falhou' ? 'aviso' : 'relogio'} tamanho={13} />
          <span className="agendada-quando">
            {a.estado === 'falhou' ? `Não saiu (${a.motivo ?? 'erro'})` : `Sai ${quandoSai(a.quando)}`}
          </span>
          <span className="agendada-texto" title={a.texto}>
            {a.texto}
          </span>
          {a.estado === 'falhou' && (
            <button
              type="button"
              className="botao botao-fantasma botao-p agendada-acao"
              onClick={() => {
                api.tentaAgendadaDeNovo(ws, a.id).catch(() => {})
              }}
            >
              Tentar de novo
            </button>
          )}
          <button
            type="button"
            className="botao botao-fantasma botao-p agendada-acao"
            onClick={() => {
              api.cancelaAgendada(ws, a.id).catch(() => {})
            }}
          >
            Cancelar
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Baixa a conversa (ou thread): sem mensagem fica desligado com a dica; se o servidor falhar, diz numa linha. */
function BaixarConversa({
  ws,
  conversaId,
  threadId,
  vazia,
  className,
  rotulo,
  tamanho,
}: {
  ws: string
  conversaId: string
  threadId: string | null
  vazia: boolean
  className: string
  rotulo: string
  tamanho: number
}) {
  const [falhou, setFalhou] = useState(false)
  const [baixando, setBaixando] = useState(false)
  const dica = vazia ? 'Nada para baixar ainda' : rotulo
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={dica}
        title={dica}
        disabled={vazia || baixando}
        onClick={() => {
          setFalhou(false)
          setBaixando(true)
          api
            .baixaConversa(ws, conversaId, threadId ?? undefined)
            .catch(() => setFalhou(true))
            .finally(() => setBaixando(false))
        }}
      >
        <Icone nome="download" tamanho={tamanho} />
      </button>
      {falhou && (
        <span className="exporta-erro" role="alert">
          Não deu para baixar. Tente de novo.
        </span>
      )}
    </>
  )
}
