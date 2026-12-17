import {
  type AcaoDeReuniao,
  type EventoAgenda,
  MODELOS_REUNIAO,
  type ModeloReuniao,
  type PerguntaReuniao,
  type ResumoDeReuniao,
  type Reuniao,
  type SituacaoAgenda,
  type TrechoReuniao,
} from '@broto/tipos'
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { api } from '../api'
import { vai } from '../rota'
import { ouveAvisos, useEstado } from '../store'
import { avisa } from '../ui/Avisos'
import { Botao, BotaoIcone, Etiqueta, hora, Segmentado, Vazio } from '../ui/base'
import { Esqueleto, Falha } from '../ui/Estados'
import { relogio } from '../ui/gravador'
import {
  comecaReuniao,
  continuaReuniao,
  type GravacaoReuniao,
  noAppDoComputador,
  reenviaGuardados,
  religaSomDaChamada,
  type SituacaoFonte,
  terminaReuniao,
  useGravacaoReuniao,
} from '../ui/gravaReuniao'
import { Icone } from '../ui/Icone'
import { Menu } from '../ui/Menu'
import { Confirma } from '../ui/Modal'
import { blocosDasNotas } from '../ui/notasDaIa'
import { Texto } from '../ui/Texto'
import {
  AcaoNaLinha,
  AcoesAbertas,
  AntesDaReuniao,
  CorrigirNome,
  MudarNotas,
  VersoesDasNotas,
} from './reunioes/NotasExtras'

/** Reuniões: grava a chamada, transcreve ao vivo e, no fim, escreve as notas com as suas. */
export function Reunioes({ id }: { id?: string | undefined }) {
  return id ? <PaginaReuniao key={id} id={id} /> : <ListaReunioes />
}

const tituloDeAgora = () =>
  `Reunião de ${new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`

const dia = (t: number) => {
  const d = new Date(t).setHours(0, 0, 0, 0)
  const hoje = new Date().setHours(0, 0, 0, 0)
  if (d === hoje) return 'Hoje'
  if (d === hoje - 86_400_000) return 'Ontem'
  if (d === hoje + 86_400_000) return 'Amanhã'
  return new Date(t).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
}

const minutos = (ms: number) => {
  const m = Math.max(1, Math.round(ms / 60_000))
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`
}

/** A primeira linha de verdade do resumo, sem marcação, para a lista. */
const previa = (r: Reuniao) =>
  (r.resumo ?? r.notas)
    .split('\n')
    .map((l) =>
      l
        .replace(/^[#>\-*\s[\]x]+/, '')
        .replace(/[*_`]/g, '')
        .trim(),
    )
    .find((l) => l.length > 3) ?? ''

type Pessoa = { nome: string | null; email: string }
const nomeDe = (p: Pessoa) => p.nome ?? p.email.split('@')[0] ?? p.email
const iniciais = (p: Pessoa) =>
  nomeDe(p)
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((x) => x[0]?.toUpperCase())
    .join('')

/** Quem foi convidado, em rostinhos sobrepostos. */
function Rostos({ pessoas, max = 3 }: { pessoas: Pessoa[]; max?: number }) {
  if (!pessoas.length) return null
  return (
    <span className="rostos" title={pessoas.map(nomeDe).join(', ')}>
      {pessoas.slice(0, max).map((p) => (
        <span key={p.email} className="rosto" title={nomeDe(p)}>
          {iniciais(p)}
        </span>
      ))}
      {pessoas.length > max && <span className="rosto mais">+{pessoas.length - max}</span>}
    </span>
  )
}

/** As quatro barrinhas, cada uma com a sua altura em relação ao volume. */
const BARRAS = [
  ['a', 0.55],
  ['b', 1],
  ['c', 0.75],
  ['d', 0.4],
] as const

/** Barrinhas que sobem com a voz: o sinal de que está ouvindo. */
function Ondas({ nivel }: { nivel: number }) {
  return (
    <span className="ondas" aria-hidden="true">
      {BARRAS.map(([chave, f]) => (
        <span key={chave} style={{ transform: `scaleY(${Math.max(0.18, Math.min(1, nivel * f * 1.4))})` }} />
      ))}
    </span>
  )
}

/** Começa a gravar e leva para a página da reunião. */
function useGravar(ws: string) {
  const [abrindo, setAbrindo] = useState(false)
  /** grava; de um evento da agenda, a reunião leva o nome, o link e os participantes dele */
  const grava = async (evento?: EventoAgenda) => {
    setAbrindo(true)
    try {
      const r = await comecaReuniao(ws, evento?.titulo ?? tituloDeAgora(), evento?.id)
      vai(`/w/${ws}/reunioes/${r.id}`)
    } catch (e) {
      avisa((e as Error).message, { erro: true })
    } finally {
      setAbrindo(false)
    }
  }
  return { abrindo, grava }
}

/** Começa a gravar e abre a chamada noutra janela: o toque de "Entrar e gravar". */
const entraEGrava = (e: EventoAgenda, grava: (e: EventoAgenda) => Promise<void>) => {
  // a captura primeiro: abrir a janela gasta o gesto que o navegador exige para ouvir a chamada
  void grava(e)
  if (e.link) window.open(e.link, '_blank', 'noopener')
}

const hostDo = (link: string) => {
  try {
    return new URL(link).hostname.replace(/^www\./, '')
  } catch {
    return link
  }
}

/**
 * A barra de perguntas, embaixo da tela: sobre uma reunião (com a transcrição) ou sobre as
 * recentes. As respostas ficam em cima dela, como uma conversa curta.
 */
function BarraPergunta({
  ws,
  reuniaoId,
  sugestoes,
  placeholder,
  antes,
}: {
  ws: string
  reuniaoId: string | null
  sugestoes: string[]
  placeholder: string
  antes?: ReactNode
}) {
  const [conversa, setConversa] = useState<(PerguntaReuniao & { chave: number })[]>([])
  const contador = useRef(0)
  const [esperando, setEsperando] = useState<string | null>(null)
  const [texto, setTexto] = useState('')
  const fim = useRef<HTMLDivElement>(null)
  const total = conversa.length
  useEffect(() => {
    if (total || esperando) fim.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [total, esperando])
  const pergunta = async (q: string) => {
    const p = q.trim()
    if (!p || esperando) return
    setTexto('')
    setEsperando(p)
    try {
      const r = await api.perguntaReuniao(
        ws,
        reuniaoId,
        p,
        conversa.map(({ pergunta, resposta }) => ({ pergunta, resposta })),
      )
      contador.current++
      setConversa((c) => [...c, { ...r, chave: contador.current }])
    } catch (e) {
      avisa((e as Error).message, { erro: true })
      setTexto(p)
    } finally {
      setEsperando(null)
    }
  }
  return (
    <>
      {(total > 0 || esperando) && (
        <section className="perguntas" aria-label="Perguntas">
          {conversa.map((c) => (
            <div key={c.chave} className="pergunta">
              <p className="pergunta-q">{c.pergunta}</p>
              <div className="pergunta-r">
                <Texto texto={c.resposta} />
                <BotaoIcone
                  icone="copiar"
                  rotulo="Copiar a resposta"
                  onClick={() =>
                    navigator.clipboard.writeText(c.resposta).then(
                      () => avisa('Copiado.'),
                      () => avisa('Não deu para copiar.', { erro: true }),
                    )
                  }
                />
              </div>
            </div>
          ))}
          {esperando && (
            <div className="pergunta">
              <p className="pergunta-q">{esperando}</p>
              <p className="pergunta-r pensando" role="status">
                <span className="girando pequeno" aria-hidden="true" /> Lendo as reuniões…
              </p>
            </div>
          )}
          <div ref={fim} />
        </section>
      )}
      <div className="barra-inferior">
        {!total && !esperando && (
          <div className="sugestoes-pergunta">
            {sugestoes.map((s) => (
              <button key={s} type="button" onClick={() => void pergunta(s)}>
                {s}
              </button>
            ))}
          </div>
        )}
        <form
          className="barra-pergunta"
          onSubmit={(e) => {
            e.preventDefault()
            void pergunta(texto)
          }}
        >
          {antes}
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
            disabled={Boolean(esperando)}
          />
          <button
            type="submit"
            className="campo-enviar"
            aria-label="Perguntar"
            disabled={!texto.trim() || Boolean(esperando)}
          >
            <Icone nome="enviar" tamanho={15} />
          </button>
        </form>
      </div>
    </>
  )
}

// ---- a lista

function ListaReunioes() {
  const ws = useEstado((e) => e.ws) as string
  const gravacao = useGravacaoReuniao()
  const [lista, setLista] = useState<Reuniao[] | null>(null)
  const [falhou, setFalhou] = useState(false)
  const { abrindo, grava } = useGravar(ws)

  useEffect(() => {
    const carrega = () =>
      api
        .reunioes(ws)
        .then((l) => {
          setLista(l)
          setFalhou(false)
        })
        .catch(() => setFalhou(true))
    void carrega()
    return ouveAvisos((a) => {
      if (a.tipo === 'reuniao') void carrega()
    })
  }, [ws])

  const grupos: [string, Reuniao[]][] = []
  for (const r of lista ?? []) {
    const d = dia(r.inicio)
    const g = grupos.find(([x]) => x === d)
    if (g) g[1].push(r)
    else grupos.push([d, [r]])
  }

  return (
    <div className="pagina pagina-reunioes">
      <div className="pagina-coluna media reunioes">
        <header className="pagina-topo">
          <div>
            <h1>Reuniões</h1>
          </div>
          <div className="topo-secao-acoes">
            {gravacao ? (
              <Botao
                tipo="principal"
                icone="mic"
                onClick={() => vai(`/w/${ws}/reunioes/${gravacao.reuniaoId}`)}
              >
                Voltar à reunião
              </Botao>
            ) : (
              <Botao tipo="principal" icone="mic" disabled={abrindo} onClick={() => grava()}>
                {abrindo ? 'Abrindo…' : 'Gravar agora'}
              </Botao>
            )}
          </div>
        </header>
        <Agenda ws={ws} gravando={Boolean(gravacao)} grava={grava} />
        <AcoesAbertas ws={ws} />
        {falhou && !lista ? (
          <Falha aoTentar={() => location.reload()} />
        ) : !lista ? (
          <Esqueleto linhas={4} />
        ) : !lista.length ? (
          <Vazio
            titulo="Nenhuma reunião ainda"
            texto={
              noAppDoComputador()
                ? 'Grave a próxima chamada: o app ouve você e o som da chamada, sem robô. Anote o que importa; no fim, a IA completa as notas.'
                : 'Grave a próxima chamada: escolha a aba dela e marque "Compartilhar áudio da aba". No app de computador, o som vem sozinho.'
            }
          />
        ) : (
          grupos.map(([d, rs]) => (
            <section key={d} className="reunioes-grupo">
              <h2>{d}</h2>
              <ul>
                {rs.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      className="reuniao-item"
                      onClick={() => vai(`/w/${ws}/reunioes/${r.id}`)}
                    >
                      <span className="reuniao-item-icone" aria-hidden="true">
                        <Icone nome={r.estado === 'gravando' ? 'mic' : 'arquivo'} tamanho={15} />
                      </span>
                      <span className="reuniao-item-texto">
                        <span className="reuniao-item-topo">
                          <strong>{r.titulo}</strong>
                          {r.estado === 'gravando' && <Etiqueta papel="ao-vivo">Gravando</Etiqueta>}
                          {r.estado === 'resumindo' && <Etiqueta papel="ia">Escrevendo</Etiqueta>}
                          {r.estado === 'falhou' && <Etiqueta papel="erro">Sem notas da IA</Etiqueta>}
                        </span>
                        {previa(r) && <span className="reuniao-item-previa">{previa(r)}</span>}
                      </span>
                      <Rostos pessoas={r.evento?.participantes ?? []} />
                      <span className="reuniao-item-meta">
                        {hora(r.inicio)}
                        {r.fim ? ` · ${minutos(r.fim - r.inicio)}` : ''}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
        {!!lista?.length && (
          <BarraPergunta
            ws={ws}
            reuniaoId={null}
            placeholder="Pergunte sobre as suas reuniões"
            sugestoes={['O que eu prometi esta semana?', 'Quais decisões tomamos?', 'Resuma a minha semana']}
          />
        )}
      </div>
    </div>
  )
}

/** As próximas reuniões da agenda do Google: gravar com um toque, ou ligar a agenda. */
function Agenda({
  ws,
  gravando,
  grava,
}: {
  ws: string
  gravando: boolean
  grava: (e?: EventoAgenda) => Promise<void>
}) {
  const [a, setA] = useState<SituacaoAgenda | null>(null)
  const [ligando, setLigando] = useState(false)
  useEffect(() => {
    const carrega = () =>
      api
        .agenda(ws)
        .then(setA)
        .catch(() => {})
    void carrega()
    // a volta do Google chega com o resultado no endereço
    const q = new URLSearchParams(location.search)
    if (q.get('agenda') === 'ligada') avisa('Google Agenda ligado. O broto avisa na hora de cada reunião.')
    if (q.get('agenda') === 'erro') avisa(q.get('motivo') ?? 'A agenda não ligou.', { erro: true })
    if (q.has('agenda')) history.replaceState(null, '', location.pathname)
    const t = setInterval(carrega, 60_000)
    return () => clearInterval(t)
  }, [ws])
  if (!a?.disponivel) return null
  if (!a.conectada)
    return (
      <div className="agenda-ligar">
        <span className="agenda-ligar-icone" aria-hidden="true">
          <Icone nome="calendario" tamanho={18} />
        </span>
        <div>
          <strong>Siga a sua agenda</strong>
          <p>
            Na hora de cada reunião, o broto avisa e grava com um toque, já com o nome e quem foi convidado.
          </p>
        </div>
        <Botao
          disabled={ligando}
          onClick={async () => {
            setLigando(true)
            try {
              location.href = (await api.ligaAgenda(ws)).url
            } catch (e) {
              avisa((e as Error).message, { erro: true })
              setLigando(false)
            }
          }}
        >
          Ligar o Google Agenda
        </Botao>
      </div>
    )
  const agora = Date.now()
  const proximas = a.eventos.filter((e) => !e.diaInteiro && !e.recusado && e.fim > agora).slice(0, 4)
  return (
    <section className="agenda">
      <h2>Em seguida</h2>
      {a.erro ? (
        <p className="agenda-vazia">{a.erro}</p>
      ) : !proximas.length ? (
        <p className="agenda-vazia">Nada na agenda nas próximas 24 horas.</p>
      ) : (
        <ul>
          {proximas.map((e) => {
            const agoraMesmo = e.inicio - 5 * 60_000 <= agora
            return (
              <li key={e.id} className={`agenda-evento ${agoraMesmo ? 'agora' : ''}`}>
                <span className="agenda-data">
                  <span>{dia(e.inicio) === 'Hoje' ? 'Hoje' : dia(e.inicio).slice(0, 3)}</span>
                  <strong>{hora(e.inicio)}</strong>
                </span>
                <span className="agenda-titulo">
                  <strong>{e.titulo}</strong>
                  <span>
                    {agoraMesmo && e.inicio > agora
                      ? `começa em ${Math.max(1, Math.round((e.inicio - agora) / 60_000))} min`
                      : agoraMesmo
                        ? 'agora'
                        : minutos(e.fim - e.inicio)}
                    {e.link ? ` · ${hostDo(e.link)}` : ''}
                  </span>
                  {!e.reuniaoId && e.participantes.length > 1 && <AntesDaReuniao ws={ws} eventoId={e.id} />}
                </span>
                <Rostos pessoas={e.participantes} />
                {e.reuniaoId ? (
                  <Botao pequeno onClick={() => vai(`/w/${ws}/reunioes/${e.reuniaoId}`)}>
                    Abrir notas
                  </Botao>
                ) : (
                  !gravando && (
                    <Botao
                      pequeno
                      tipo={agoraMesmo ? 'principal' : 'secundario'}
                      icone="mic"
                      onClick={() => (e.link ? entraEGrava(e, grava) : void grava(e))}
                    >
                      {e.link ? 'Entrar e gravar' : 'Gravar'}
                    </Botao>
                  )
                )}
              </li>
            )
          })}
        </ul>
      )}
      <p className="agenda-conta">
        {a.email || 'Google Agenda'} ·{' '}
        <button
          type="button"
          className="link-botao"
          onClick={() =>
            api.desligaAgenda(ws).then(
              () => setA({ ...a, conectada: false, email: null, eventos: [] }),
              () => avisa('Não deu para desligar. Tente de novo.', { erro: true }),
            )
          }
        >
          Desligar
        </button>
      </p>
    </section>
  )
}

// ---- a página de uma reunião

const FONTE: Record<SituacaoFonte, string> = {
  ouvindo: 'ouvindo',
  religando: 'voltando',
  'sem-som': 'sem som',
  recusado: 'sem permissão',
  parou: 'parou',
  desligado: 'não disponível',
}

const ponte = () =>
  (
    window as {
      brotoApp?: { plataforma?: string; computador?: { abreAjustesDoSistema?: (id: string) => unknown } }
    }
  ).brotoApp
const noMac = () => noAppDoComputador() && ponte()?.plataforma === 'darwin'
const abreAjustesDoSom = () => void ponte()?.computador?.abreAjustesDoSistema?.('audio')

const religa = async () => {
  if (!(await religaSomDaChamada()))
    avisa('O som do computador não voltou. Confira as permissões e tente de novo.', { erro: true })
}

/** Por que os outros da chamada não entram, e o que fazer. */
function dicaDoSomDaChamada(s: SituacaoFonte): string {
  if (s === 'parou') return 'O som do computador parou: daqui em diante só a sua voz entra.'
  if (s === 'religando')
    return 'O som do computador está voltando (a saída de som mudou). A gravação segue; o intervalo fica em silêncio.'
  const comeco = `Chamada ${FONTE[s]}: só a sua voz entra.`
  if (noMac())
    return `${comeco} Ative o broto.chat em Ajustes do Sistema › Privacidade e Segurança › Gravação de Áudio do Sistema. A gravação volta a ouvir os outros sozinha assim que o Mac deixar.`
  if (noAppDoComputador())
    return `${comeco} Confira se o sistema deixa o broto.chat gravar o áudio do computador.`
  return `${comeco} Para ouvir os outros, grave escolhendo a aba da chamada com o áudio.`
}

/** A pílula da gravação, embaixo da página: o som, o tempo, a transcrição e o terminar. */
function PilulaGravando({
  g,
  transcricao,
  alternaTranscricao,
}: {
  g: GravacaoReuniao
  transcricao: boolean
  alternaTranscricao: () => void
}) {
  const semChamada = g.fontes.outros !== 'ouvindo'
  return (
    <div className="barra-inferior">
      {(semChamada || g.aviso) && (
        <p className={`pilula-dica ${g.aviso ? 'erro' : ''}`}>
          {g.aviso ?? dicaDoSomDaChamada(g.fontes.outros)}
          {!g.aviso && g.fontes.outros === 'parou' && (
            <button type="button" className="link-botao" onClick={() => void religa()}>
              Religar
            </button>
          )}
          {!g.aviso && g.fontes.outros === 'recusado' && noMac() && (
            <button type="button" className="link-botao" onClick={() => abreAjustesDoSom()}>
              Abrir os Ajustes
            </button>
          )}
        </p>
      )}
      <div className="pilula-gravando">
        <button
          type="button"
          className={`pilula-som ${transcricao ? 'sel' : ''}`}
          aria-pressed={transcricao}
          aria-label={transcricao ? 'Esconder a transcrição' : 'Ver a transcrição ao vivo'}
          title="Transcrição ao vivo"
          onClick={alternaTranscricao}
        >
          <Ondas nivel={Math.max(g.niveis.eu, g.niveis.outros)} />
          <span className="pilula-tempo">{relogio(g.decorrido)}</span>
        </button>
        {g.pendentes > 0 && <span className="pilula-pendentes">transcrevendo…</span>}
        <button
          type="button"
          className="pilula-terminar"
          disabled={g.terminando}
          onClick={() => void terminaReuniao()}
        >
          {g.terminando ? 'Terminando…' : 'Terminar'}
        </button>
      </div>
    </div>
  )
}

/** A transcrição num painel ao lado: você de um lado, a chamada do outro, como numa conversa. */
function PainelTranscricao({
  trechos,
  nome,
  aoVivo,
  foco,
  fecha,
}: {
  trechos: TrechoReuniao[]
  nome: string
  aoVivo: boolean
  /** a fala para mostrar (veio de uma linha das notas): rola até ela e destaca */
  foco?: string | null
  fecha: () => void
}) {
  const lista = useRef<HTMLDivElement>(null)
  const total = trechos.length
  useLayoutEffect(() => {
    if (!foco) return
    lista.current?.querySelector(`[data-trecho="${CSS.escape(foco)}"]`)?.scrollIntoView({ block: 'center' })
  }, [foco])
  // ao vivo, acompanha a última fala, a não ser que a pessoa tenha subido para reler
  useLayoutEffect(() => {
    const el = lista.current
    if (!el || !total) return
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 160) el.scrollTop = el.scrollHeight
  }, [total])
  return (
    <aside className="painel-transcricao" aria-label="Transcrição">
      <header>
        <strong>Transcrição</strong>
        {aoVivo && (
          <span className="ao-vivo">
            <span className="ponto-gravando" aria-hidden="true" /> ao vivo
          </span>
        )}
        <span className="espaco" />
        <BotaoIcone icone="x" rotulo="Fechar a transcrição" onClick={fecha} />
      </header>
      <div className="falas" ref={lista}>
        {!total ? (
          <p className="falas-vazio">
            {aoVivo ? 'Ouvindo… cada fala aparece aqui depois de uma pausa.' : 'Nada foi transcrito.'}
          </p>
        ) : (
          trechos.map((t, i) => {
            const antes = trechos[i - 1]
            const novo = !antes || antes.quem !== t.quem || t.inicioMs - antes.fimMs > 60_000
            return (
              <div
                key={t.id}
                data-trecho={t.id}
                className={`fala ${t.quem} ${novo || foco === t.id ? 'nova' : ''} ${foco === t.id ? 'em-foco' : ''}`}
              >
                {(novo || foco === t.id) && (
                  <span className="fala-quem">
                    {t.quem === 'eu' ? nome : 'Outros'} · {relogio(t.inicioMs)}
                  </span>
                )}
                <p>{t.texto}</p>
              </div>
            )
          })
        )}
      </div>
    </aside>
  )
}

/** As notas da pessoa: um bloco de notas sem moldura, que salva sozinho. */
function Notas({ ws, r, gravando }: { ws: string; r: Reuniao; gravando: boolean }) {
  const [texto, setTexto] = useState(r.notas)
  const salvo = useRef(r.notas)
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (texto === salvo.current) return
    const t = setTimeout(() => {
      salvo.current = texto
      api
        .mudaReuniao(ws, r.id, { notas: texto })
        .catch(() => avisa('As notas não salvaram. Tente de novo.', { erro: true }))
    }, 800)
    return () => clearTimeout(t)
  }, [texto, ws, r.id])
  // cresce com o texto, como uma folha
  const linhas = texto.split('\n').length
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !linhas) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [linhas])
  return (
    <textarea
      ref={ref}
      className="folha"
      value={texto}
      onChange={(e) => setTexto(e.target.value)}
      placeholder={
        gravando
          ? 'Escreva o que importa para você. A IA completa o resto com a transcrição.'
          : 'Suas notas desta reunião.'
      }
      aria-label="Suas notas"
    />
  )
}

/** **negrito** dentro de uma linha; o resto vai como texto. A chave é onde o pedaço começa. */
const comNegrito = (t: string) => {
  const pedacos: ReactNode[] = []
  let de = 0
  for (const p of t.split(/(\*\*[^*]+\*\*)/g)) {
    pedacos.push(
      p.startsWith('**') && p.endsWith('**') ? (
        <strong key={de}>{p.slice(2, -2)}</strong>
      ) : (
        p.replace(/[*_`]/g, '')
      ),
    )
    de += p.length
  }
  return pedacos
}

/**
 * As notas da IA: o que veio das suas notas em destaque, o que a IA completou mais suave, e, ao
 * passar o mouse (ou focar), a fala que sustenta cada linha.
 */
function NotasDaIa({
  r,
  trechos,
  nome,
  abreFonte,
  acao,
}: {
  r: Reuniao
  trechos: TrechoReuniao[]
  nome: string
  abreFonte: (t: TrechoReuniao) => void
  /** o próximo passo desta linha, como dado (marcar feito, virar tarefa); null quando não é */
  acao: (texto: string, parte: 'caixa' | 'depois') => ReactNode
}) {
  const blocos = blocosDasNotas(r.resumo ?? '', r.notas, trechos)
  return (
    <article className="notas-ia">
      {blocos.map((b) =>
        b.tipo === 'titulo' ? (
          <h3 key={b.linha}>{b.texto}</h3>
        ) : (
          <div
            key={b.linha}
            className={`linha-nota ${b.tipo} ${b.origem}`}
            style={{ paddingLeft: b.tipo === 'item' ? 18 + b.nivel * 18 : 0 }}
          >
            {b.tipo === 'item' &&
              ((b.tarefa !== null && acao(b.texto, 'caixa')) || (
                <span className="marcador" aria-hidden="true">
                  {b.tarefa === null ? (b.nivel ? '–' : '•') : b.tarefa ? '☑' : '☐'}
                </span>
              ))}
            <span>{comNegrito(b.texto)}</span>
            {b.fonte && (
              <button
                type="button"
                className={`ver-fonte ${b.citada ? 'citada' : ''}`}
                aria-label={`Ver na transcrição: ${relogio(b.fonte.inicioMs)}`}
                onClick={() => b.fonte && abreFonte(b.fonte)}
              >
                {b.citada ? relogio(b.fonte.inicioMs) : <Icone nome="conversa" tamanho={12} />}
              </button>
            )}
            {b.fonte && (
              <span className="fonte-da-linha" role="tooltip">
                <span className="fala-quem">
                  {b.fonte.quem === 'eu' ? nome : 'Outros'} · {relogio(b.fonte.inicioMs)}
                </span>
                “{b.fonte.texto}”
              </span>
            )}
            {b.tipo === 'item' && b.tarefa !== null && acao(b.texto, 'depois')}
          </div>
        ),
      )}
    </article>
  )
}

function PaginaReuniao({ id }: { id: string }) {
  const ws = useEstado((e) => e.ws) as string
  const nome = useEstado((e) => e.conta?.pessoa?.nome?.split(' ')[0] ?? 'Você')
  const conversas = useEstado((e) => e.painel?.conversas)
  const gravacao = useGravacaoReuniao()
  const [r, setR] = useState<Reuniao | null>(null)
  const [trechos, setTrechos] = useState<TrechoReuniao[]>([])
  const [falhou, setFalhou] = useState(false)
  const [vista, setVista] = useState<'ia' | 'minhas'>('ia')
  const [editando, setEditando] = useState<string | null>(null)
  const [apagando, setApagando] = useState(false)
  const [titulo, setTitulo] = useState('')
  const [transcricao, setTranscricao] = useState(false)
  const [refazendo, setRefazendo] = useState(false)
  const [acoes, setAcoes] = useState<AcaoDeReuniao[]>([])
  const [resumos, setResumos] = useState<ResumoDeReuniao[]>([])
  const [corrigindo, setCorrigindo] = useState(false)
  /** a fala que a pessoa quis ver a partir de uma linha das notas */
  const [foco, setFoco] = useState<string | null>(null)

  useEffect(() => {
    api
      .reuniao(ws, id)
      .then((d) => {
        setR(d.reuniao)
        setTitulo(d.reuniao.titulo)
        setTrechos(d.trechos)
        setAcoes(d.acoes ?? [])
        setResumos(d.resumos ?? [])
      })
      .catch(() => setFalhou(true))
    return ouveAvisos((a) => {
      if (a.tipo === 'reuniao' && a.reuniao.id === id) {
        if (a.removida) return vai(`/w/${ws}/reunioes`)
        setR(a.reuniao)
        // notas novas: os próximos passos e as versões vêm junto
        if (a.reuniao.estado === 'pronta')
          api.reuniao(ws, id).then(
            (d) => {
              setAcoes(d.acoes ?? [])
              setResumos(d.resumos ?? [])
            },
            () => {},
          )
        setTitulo((t) =>
          document.activeElement?.classList.contains('reuniao-titulo') ? t : a.reuniao.titulo,
        )
      }
      if (a.tipo === 'reuniao-transcricao' && a.reuniaoId === id) {
        setRefazendo(false)
        if (a.trechos) {
          setTrechos(a.trechos)
          avisa('Transcrição refeita. Para as notas usarem a nova, refaça as notas.')
        } else avisa(a.motivo ?? 'A transcrição antiga ficou.', { erro: true })
      }
      if (a.tipo === 'reuniao-trecho' && a.reuniaoId === id)
        setTrechos((ts) =>
          a.removido
            ? ts.filter((t) => t.id !== a.trecho.id)
            : ts.some((t) => t.id === a.trecho.id)
              ? ts
              : [...ts, a.trecho].sort((x, y) => x.inicioMs - y.inicioMs),
        )
    })
  }, [ws, id])

  if (falhou)
    return (
      <Falha
        titulo="Reunião não encontrada"
        texto="Ela pode ter sido apagada."
        aoTentar={() => vai(`/w/${ws}/reunioes`)}
      />
    )
  if (!r) return <Esqueleto linhas={6} />

  const aqui = gravacao?.reuniaoId === r.id ? gravacao : null
  const gravando = r.estado === 'gravando'
  const salvaTitulo = () => {
    const t = titulo.trim()
    if (!t || t === r.titulo) return setTitulo(r.titulo)
    api.mudaReuniao(ws, r.id, { titulo: t }).then(setR, () => avisa('O título não salvou.', { erro: true }))
  }
  const refaz = (modelo?: ModeloReuniao) =>
    api.resumeReuniao(ws, r.id, modelo).then(setR, (e) => avisa((e as Error).message, { erro: true }))
  const textoParaFora = `**${r.titulo}**\n\n${r.resumo ?? r.notas}`
  const destinos = [...(conversas ?? [])]
    .filter((c) => !c.arquivada)
    .sort((a, b) => (b.ultimaEm ?? 0) - (a.ultimaEm ?? 0))
    .slice(0, 10)
  const participantes = r.evento?.participantes ?? []
  const modelo = MODELOS_REUNIAO.find((m) => m.id === r.modelo) ?? MODELOS_REUNIAO[0]

  return (
    <div className={`pagina pagina-reuniao ${transcricao ? 'com-painel' : ''}`}>
      <div className="folha-coluna">
        <nav className="folha-topo">
          <button type="button" className="link-botao" onClick={() => vai(`/w/${ws}/reunioes`)}>
            ‹ Reuniões
          </button>
          <span className="espaco" />
          {!gravando && (r.resumo || r.notas) && (
            <Menu
              rotulo="Enviar as notas"
              icone="enviar"
              itens={[
                {
                  rotulo: 'Copiar as notas',
                  icone: 'copiar',
                  faz: () =>
                    void navigator.clipboard.writeText(`# ${r.titulo}\n\n${r.resumo ?? r.notas}`).then(
                      () => avisa('Notas copiadas.'),
                      () => avisa('Não deu para copiar.', { erro: true }),
                    ),
                },
                ...destinos.map((c, i) => ({
                  rotulo: c.tipo === 'canal' ? `Enviar para #${c.nome}` : `Enviar para ${c.nome}`,
                  icone: c.tipo === 'canal' ? 'hash' : 'conversa',
                  separa: i === 0,
                  faz: () =>
                    void api.envia(ws, c.id, textoParaFora).then(
                      () => avisa(`Notas enviadas para ${c.tipo === 'canal' ? '#' : ''}${c.nome}.`),
                      (e) => avisa((e as Error).message, { erro: true }),
                    ),
                })),
              ]}
            />
          )}
          {!aqui && (
            <Menu
              rotulo="Mais"
              itens={[
                ...(r.estado !== 'gravando'
                  ? [
                      {
                        rotulo: refazendo ? 'Refazendo a transcrição…' : 'Refazer a transcrição',
                        icone: 'reiniciar',
                        faz: () => {
                          if (refazendo) return
                          setRefazendo(true)
                          api.retranscreveReuniao(ws, r.id).then(
                            () => avisa('Refazendo a transcrição com o áudio guardado.'),
                            (e) => {
                              setRefazendo(false)
                              avisa((e as Error).message, { erro: true })
                            },
                          )
                        },
                      },
                    ]
                  : []),
                ...(r.estado !== 'gravando'
                  ? [{ rotulo: 'Corrigir um nome', icone: 'lapis', faz: () => setCorrigindo(true) }]
                  : []),
                {
                  rotulo: 'Apagar a reunião',
                  icone: 'lixo',
                  perigo: true,
                  separa: r.estado !== 'gravando',
                  faz: () => setApagando(true),
                },
              ]}
            />
          )}
        </nav>

        <input
          className="reuniao-titulo"
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          onBlur={salvaTitulo}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          aria-label="Título da reunião"
          maxLength={200}
        />
        <div className="reuniao-meta">
          <span className="meta-chip">
            <Icone nome="calendario" tamanho={13} />
            {dia(r.inicio)}, {hora(r.inicio)}
            {r.fim ? ` · ${minutos(r.fim - r.inicio)}` : ''}
          </span>
          {participantes.length > 0 && (
            <span className="meta-chip">
              <Rostos pessoas={participantes} max={4} />
              {participantes.length <= 2
                ? participantes.map(nomeDe).join(' e ')
                : `${nomeDe(participantes[0] as Pessoa)} e mais ${participantes.length - 1}`}
            </span>
          )}
          {r.evento?.link && (
            <a className="meta-chip" href={r.evento.link} target="_blank" rel="noopener noreferrer">
              <Icone nome="link" tamanho={13} />
              {hostDo(r.evento.link)}
            </a>
          )}
        </div>

        {gravando ? (
          <>
            {!aqui && (
              <div className="reuniao-parada">
                <span>Esta reunião ficou aberta, mas não está gravando aqui.</span>
                <Botao
                  pequeno
                  icone="mic"
                  disabled={Boolean(gravacao)}
                  onClick={() =>
                    continuaReuniao(ws, r).catch((e) => avisa((e as Error).message, { erro: true }))
                  }
                >
                  Continuar gravando
                </Botao>
                <Botao
                  pequeno
                  onClick={async () => {
                    // o que ficou guardado neste aparelho vai antes das notas
                    await reenviaGuardados().catch(() => 0)
                    api
                      .terminaReuniao(ws, r.id)
                      .then(setR, (e) => avisa((e as Error).message, { erro: true }))
                  }}
                >
                  Terminar e escrever as notas
                </Botao>
              </div>
            )}
            <Notas ws={ws} r={r} gravando />
          </>
        ) : (
          <>
            <div className="vista-notas">
              <Segmentado
                rotulo="Que notas ver"
                valor={vista}
                muda={setVista}
                opcoes={[
                  { valor: 'ia', texto: 'Notas da IA' },
                  { valor: 'minhas', texto: 'Minhas notas' },
                ]}
              />
              <span className="espaco" />
              {vista === 'ia' && r.estado !== 'resumindo' && editando === null && (
                <>
                  <Menu
                    rotulo="Modelo das notas"
                    gatilho={
                      <span className="modelo-gatilho">
                        {modelo?.nome} <Icone nome="baixo" tamanho={12} />
                      </span>
                    }
                    itens={MODELOS_REUNIAO.map((m) => ({
                      rotulo: m.id === r.modelo ? `${m.nome} ✓` : m.nome,
                      faz: () => void refaz(m.id),
                    }))}
                  />
                  {r.resumo && (
                    <BotaoIcone
                      icone="lapis"
                      rotulo="Editar as notas da IA"
                      onClick={() => setEditando(r.resumo ?? '')}
                    />
                  )}
                  <BotaoIcone
                    icone="reiniciar"
                    rotulo="Escrever de novo com as notas de agora"
                    onClick={() => void refaz()}
                  />
                </>
              )}
            </div>
            {vista === 'minhas' ? (
              <Notas ws={ws} r={r} gravando={false} />
            ) : r.estado === 'resumindo' ? (
              <div className="escrevendo" role="status">
                <span className="girando pequeno" aria-hidden="true" />
                Escrevendo as notas com o que você anotou e a transcrição…
              </div>
            ) : editando !== null ? (
              <div className="editando-notas">
                <textarea
                  className="folha moldura"
                  value={editando}
                  onChange={(e) => setEditando(e.target.value)}
                  aria-label="Notas da IA"
                />
                <div className="linha">
                  <Botao
                    tipo="principal"
                    pequeno
                    onClick={() =>
                      api.mudaReuniao(ws, r.id, { resumo: editando }).then((n) => {
                        setR(n)
                        setEditando(null)
                      })
                    }
                  >
                    Salvar
                  </Botao>
                  <Botao pequeno onClick={() => setEditando(null)}>
                    Cancelar
                  </Botao>
                </div>
              </div>
            ) : (
              <>
                {r.estado === 'falhou' && (
                  <div className="reuniao-parada">
                    <span>{r.erro ?? 'As notas da IA não saíram.'}</span>
                    <Botao pequeno onClick={() => void refaz()}>
                      Tentar de novo
                    </Botao>
                  </div>
                )}
                {r.resumo && (
                  <NotasDaIa
                    r={r}
                    trechos={trechos}
                    nome={nome}
                    abreFonte={(t) => {
                      setTranscricao(true)
                      setFoco(t.id)
                    }}
                    acao={(texto, parte) => {
                      const a = acoes.find((x) => texto.includes(x.texto))
                      return a ? (
                        <AcaoNaLinha
                          ws={ws}
                          a={a}
                          parte={parte}
                          aoMudar={(n) => setAcoes((l) => l.map((x) => (x.id === n.id ? n : x)))}
                        />
                      ) : null
                    }}
                  />
                )}
                <VersoesDasNotas
                  resumos={resumos}
                  r={r}
                  aoUsar={(v) =>
                    api
                      .mudaReuniao(ws, r.id, { resumo: v.texto })
                      .then(setR, (e) => avisa((e as Error).message, { erro: true }))
                  }
                />
                <MudarNotas
                  ws={ws}
                  r={r}
                  aoAplicar={(t) =>
                    api.mudaReuniao(ws, r.id, { resumo: t }).then(
                      (n) => {
                        setR(n)
                        avisa('Notas atualizadas.')
                      },
                      (e) => avisa((e as Error).message, { erro: true }),
                    )
                  }
                />
              </>
            )}
          </>
        )}

        {aqui ? (
          <PilulaGravando
            g={aqui}
            transcricao={transcricao}
            alternaTranscricao={() => setTranscricao((v) => !v)}
          />
        ) : (
          !gravando && (
            <BarraPergunta
              ws={ws}
              reuniaoId={r.id}
              placeholder="Pergunte sobre esta reunião"
              sugestoes={['Liste as tarefas', 'Escreva o e-mail de retorno', 'O que ficou em aberto?']}
              antes={
                <button
                  type="button"
                  className={`pilula-som ${transcricao ? 'sel' : ''}`}
                  aria-pressed={transcricao}
                  aria-label={transcricao ? 'Esconder a transcrição' : 'Ver a transcrição'}
                  title="Transcrição"
                  onClick={() => setTranscricao((v) => !v)}
                >
                  <Ondas nivel={0.5} />
                </button>
              }
            />
          )
        )}
      </div>
      {transcricao && (
        <PainelTranscricao
          trechos={trechos}
          nome={nome}
          aoVivo={gravando}
          foco={foco}
          fecha={() => {
            setTranscricao(false)
            setFoco(null)
          }}
        />
      )}
      {corrigindo && (
        <CorrigirNome
          ws={ws}
          r={r}
          fecha={() => setCorrigindo(false)}
          aoCorrigir={(d) => {
            setR(d.reuniao)
            setTrechos(d.trechos)
          }}
        />
      )}
      {apagando && (
        <Confirma
          titulo="Apagar a reunião?"
          texto="A transcrição, as suas notas e as da IA somem de vez."
          acao="Apagar"
          fecha={() => setApagando(false)}
          confirma={async () => {
            await api.apagaReuniao(ws, r.id)
            vai(`/w/${ws}/reunioes`)
          }}
        />
      )}
    </div>
  )
}

/** No resto do app, enquanto grava: uma pílula que leva de volta à reunião. */
export function LembreteReuniao({ rota }: { rota: string }) {
  const g = useGravacaoReuniao()
  if (!g || rota === `/reunioes/${g.reuniaoId}`) return null
  return (
    <button
      type="button"
      className="lembrete-reuniao"
      onClick={() => vai(`/w/${g.ws}/reunioes/${g.reuniaoId}`)}
      aria-label={`Gravando reunião, ${relogio(g.decorrido)}. Abrir`}
    >
      <Ondas nivel={Math.max(g.niveis.eu, g.niveis.outros)} />
      {relogio(g.decorrido)}
    </button>
  )
}

/**
 * Uma reunião da agenda vai começar: uma faixa no topo do app com o gravar a um toque. O toque é
 * da pessoa porque o navegador só libera o som da chamada com um gesto dela.
 */
export function AvisoReuniaoComecando() {
  const ws = useEstado((e) => e.ws)
  const gravacao = useGravacaoReuniao()
  const [evento, setEvento] = useState<EventoAgenda | null>(null)
  const { abrindo, grava } = useGravar(ws ?? '')
  useEffect(
    () =>
      ouveAvisos((a) => {
        if (a.tipo === 'reuniao-comecando') setEvento(a.evento)
      }),
    [],
  )
  // passou o começo em mais de 10 minutos: a faixa sai sozinha
  useEffect(() => {
    if (!evento) return
    const t = setTimeout(() => setEvento(null), Math.max(0, evento.inicio + 10 * 60_000 - Date.now()))
    return () => clearTimeout(t)
  }, [evento])
  if (!evento || !ws || gravacao) return null
  const fecha = () => setEvento(null)
  return (
    <div className="aviso-reuniao" role="alert">
      <span className="aviso-reuniao-icone" aria-hidden="true">
        <Icone nome="calendario" tamanho={16} />
      </span>
      <span className="aviso-reuniao-texto">
        <strong>{evento.titulo}</strong>
        <span>
          {evento.inicio > Date.now() ? `começa às ${hora(evento.inicio)}` : 'começou'}
          {evento.participantes.length > 1 ? ` · ${evento.participantes.length} pessoas` : ''}
        </span>
      </span>
      <span className="espaco" />
      {evento.link && (
        <Botao
          pequeno
          tipo="principal"
          icone="mic"
          disabled={abrindo}
          onClick={() => {
            fecha()
            entraEGrava(evento, grava)
          }}
        >
          Entrar e gravar
        </Botao>
      )}
      <Botao
        pequeno
        tipo={evento.link ? 'secundario' : 'principal'}
        icone={evento.link ? undefined : 'mic'}
        disabled={abrindo}
        onClick={() => {
          fecha()
          void grava(evento)
        }}
      >
        {evento.link ? 'Só gravar' : 'Gravar'}
      </Botao>
      <BotaoIcone icone="x" rotulo="Agora não" onClick={fecha} />
    </div>
  )
}
