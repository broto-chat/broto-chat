import type { EventoAgenda, Reuniao, SituacaoAgenda, TrechoReuniao } from '@broto/tipos'
import { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { vai } from '../rota'
import { ouveAvisos, useEstado } from '../store'
import { avisa } from '../ui/Avisos'
import { Botao, BotaoIcone, Etiqueta, hora, Vazio } from '../ui/base'
import { Esqueleto, Falha } from '../ui/Estados'
import { relogio } from '../ui/gravador'
import {
  comecaReuniao,
  type GravacaoReuniao,
  noAppDoComputador,
  type SituacaoFonte,
  terminaReuniao,
  useGravacaoReuniao,
} from '../ui/gravaReuniao'
import { Confirma } from '../ui/Modal'
import { Texto } from '../ui/Texto'

/** Reuniões: grava a chamada, transcreve ao vivo e, no fim, resume com as suas notas. */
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
  return new Date(t).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
}

const minutos = (ms: number) => {
  const m = Math.max(1, Math.round(ms / 60_000))
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`
}

const ESTADO: Record<Reuniao['estado'], { papel: 'ao-vivo' | 'ia' | 'erro'; texto: string } | null> = {
  gravando: { papel: 'ao-vivo', texto: 'Gravando' },
  resumindo: { papel: 'ia', texto: 'Resumindo' },
  falhou: { papel: 'erro', texto: 'Sem resumo' },
  pronta: null,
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

/** Os próximos passos ("- [ ] …") viram caixas de marcar, que o markdown das mensagens não tem. */
const comCaixas = (t: string) =>
  t.replace(/^(\s*[-*]) \[ \] /gm, '$1 ☐ ').replace(/^(\s*[-*]) \[x\] /gim, '$1 ☑ ')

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
    <div className="pagina">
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
                {abrindo ? 'Abrindo…' : 'Gravar reunião'}
              </Botao>
            )}
          </div>
        </header>
        <Agenda ws={ws} gravando={Boolean(gravacao)} grava={grava} />
        <p className="reunioes-dica">
          {noAppDoComputador()
            ? 'O app ouve o seu microfone e o som da chamada (Meet, Zoom, Teams…), sem robô na reunião. Escreva as suas notas enquanto isso; no fim, a IA junta tudo num resumo.'
            : 'Ao gravar, escolha a aba da chamada e marque "Compartilhar áudio da aba". No app de computador, o som da chamada vem sozinho.'}
        </p>
        {falhou && !lista ? (
          <Falha aoTentar={() => location.reload()} />
        ) : !lista ? (
          <Esqueleto linhas={4} />
        ) : !lista.length ? (
          <Vazio
            titulo="Nenhuma reunião ainda"
            texto="Grave a próxima chamada: a transcrição aparece ao vivo e o resumo sai com as decisões e os próximos passos."
          />
        ) : (
          grupos.map(([d, rs]) => (
            <section key={d} className="reunioes-grupo">
              <h2>{d}</h2>
              <ul>
                {rs.map((r) => {
                  const e = ESTADO[r.estado]
                  return (
                    <li key={r.id}>
                      <button
                        type="button"
                        className="reuniao-item"
                        onClick={() => vai(`/w/${ws}/reunioes/${r.id}`)}
                      >
                        <span className="reuniao-item-topo">
                          <strong>{r.titulo}</strong>
                          {e && <Etiqueta papel={e.papel}>{e.texto}</Etiqueta>}
                        </span>
                        <span className="reuniao-item-meta">
                          {hora(r.inicio)}
                          {r.fim ? ` · ${minutos(r.fim - r.inicio)}` : ''}
                        </span>
                        {previa(r) && <span className="reuniao-item-previa">{previa(r)}</span>}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))
        )}
      </div>
    </div>
  )
}

/** Começa a gravar e abre a chamada noutra janela: o toque de "Entrar e gravar". */
const entraEGrava = (e: EventoAgenda, grava: (e: EventoAgenda) => Promise<void>) => {
  // a captura primeiro: abrir a janela gasta o gesto que o navegador exige para ouvir a chamada
  void grava(e)
  if (e.link) window.open(e.link, '_blank', 'noopener')
}

/** As reuniões de hoje na agenda do Google: gravar com um toque, ou ligar a agenda. */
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
        <div>
          <strong>Siga a sua agenda</strong>
          <p>
            Ligue o Google Agenda: na hora de cada reunião, o broto avisa e grava com um toque, já com o nome
            e os participantes.
          </p>
        </div>
        <Botao
          icone="calendario"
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
  const proximas = a.eventos.filter((e) => !e.diaInteiro && !e.recusado && e.fim > agora)
  return (
    <section className="agenda">
      <h2>Próximas reuniões</h2>
      {a.erro ? (
        <p className="reunioes-dica">{a.erro}</p>
      ) : !proximas.length ? (
        <p className="reunioes-dica">Nenhuma reunião pela frente nas próximas 24 horas.</p>
      ) : (
        <ul>
          {proximas.map((e) => {
            const agoraMesmo = e.inicio - 5 * 60_000 <= agora
            return (
              <li key={e.id} className={`agenda-evento ${agoraMesmo ? 'agora' : ''}`}>
                <span className="agenda-hora">{hora(e.inicio)}</span>
                <span className="agenda-titulo">
                  <strong>{e.titulo}</strong>
                  <span>
                    {e.participantes.length > 1 ? `${e.participantes.length} pessoas` : 'só você'}
                    {e.link ? ` · ${new URL(e.link).hostname.replace(/^www\./, '')}` : ''}
                  </span>
                </span>
                {e.reuniaoId ? (
                  <Botao pequeno onClick={() => vai(`/w/${ws}/reunioes/${e.reuniaoId}`)}>
                    Abrir
                  </Botao>
                ) : (
                  !gravando &&
                  (e.link ? (
                    <Botao
                      pequeno
                      tipo={agoraMesmo ? 'principal' : 'secundario'}
                      icone="mic"
                      onClick={() => entraEGrava(e, grava)}
                    >
                      Entrar e gravar
                    </Botao>
                  ) : (
                    <Botao
                      pequeno
                      tipo={agoraMesmo ? 'principal' : 'secundario'}
                      icone="mic"
                      onClick={() => grava(e)}
                    >
                      Gravar
                    </Botao>
                  ))
                )}
              </li>
            )
          })}
        </ul>
      )}
      <p className="agenda-conta">
        Ligada como {a.email || 'sua conta Google'} ·{' '}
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

const FONTE: Record<SituacaoFonte, string> = {
  ouvindo: 'ouvindo',
  'sem-som': 'sem som',
  recusado: 'sem permissão',
  parou: 'parou',
  desligado: 'não disponível',
}

/** O que está sendo gravado agora: tempo, os dois lados e o terminar. */
function BarraGravando({ g }: { g: GravacaoReuniao }) {
  const semChamada = g.fontes.outros !== 'ouvindo'
  return (
    <div className="reuniao-barra" role="status" aria-live="polite">
      <span className="ponto-gravando" aria-hidden="true" />
      <strong>{relogio(g.decorrido)}</strong>
      <span className={`reuniao-fonte ${g.fontes.eu === 'ouvindo' ? 'ok' : ''}`}>
        Você: {FONTE[g.fontes.eu]}
      </span>
      <span className={`reuniao-fonte ${semChamada ? '' : 'ok'}`}>Chamada: {FONTE[g.fontes.outros]}</span>
      {g.pendentes > 0 && <span className="reuniao-fonte">transcrevendo {g.pendentes}</span>}
      <span className="espaco" />
      <Botao
        tipo="principal"
        pequeno
        icone="ok"
        disabled={g.terminando}
        onClick={() => void terminaReuniao()}
      >
        {g.terminando ? 'Terminando…' : 'Terminar'}
      </Botao>
      {semChamada && (
        <p className="reuniao-barra-dica">
          {noAppDoComputador()
            ? 'Sem o som da chamada, só a sua voz entra. No Mac, libere "Gravação de tela e áudio do sistema" para o broto.chat em Ajustes do Sistema › Privacidade.'
            : 'Sem o som da chamada, só a sua voz entra. Para os outros entrarem, grave de novo escolhendo a aba da chamada com o áudio.'}
        </p>
      )}
      {g.aviso && <p className="reuniao-barra-dica erro">{g.aviso}</p>}
    </div>
  )
}

function Transcricao({ trechos, nome, aoVivo }: { trechos: TrechoReuniao[]; nome: string; aoVivo: boolean }) {
  const fim = useRef<HTMLDivElement>(null)
  // ao vivo, acompanha a última fala, a não ser que a pessoa tenha subido para reler
  const total = trechos.length
  useEffect(() => {
    if (!total) return
    const el = fim.current?.parentElement
    if (!aoVivo || !el) return
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 120) fim.current?.scrollIntoView({ block: 'end' })
  }, [total, aoVivo])
  if (!trechos.length)
    return (
      <p className="reuniao-vazio">
        {aoVivo ? 'Ouvindo… as falas aparecem aqui a cada pausa.' : 'Nada foi transcrito nesta reunião.'}
      </p>
    )
  return (
    <div className="reuniao-falas">
      {trechos.map((t, i) => {
        const antes = trechos[i - 1]
        const novoLado = !antes || antes.quem !== t.quem
        return (
          <div key={t.id} className={`reuniao-fala ${t.quem}`}>
            {novoLado && (
              <span className="reuniao-fala-quem">
                {t.quem === 'eu' ? nome : 'Outros'} <span>{relogio(t.inicioMs)}</span>
              </span>
            )}
            <p>{t.texto}</p>
          </div>
        )
      })}
      <div ref={fim} />
    </div>
  )
}

/** As notas da pessoa: salvam sozinhas, um pouco depois de parar de digitar. */
function Notas({ ws, r, gravando }: { ws: string; r: Reuniao; gravando: boolean }) {
  const [texto, setTexto] = useState(r.notas)
  const salvo = useRef(r.notas)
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
  return (
    <textarea
      className="reuniao-notas"
      value={texto}
      onChange={(e) => setTexto(e.target.value)}
      placeholder={
        gravando
          ? 'Anote o que importa para você: assuntos, nomes, números. O resumo parte daqui.'
          : 'Suas notas desta reunião.'
      }
      aria-label="Suas notas"
    />
  )
}

function PaginaReuniao({ id }: { id: string }) {
  const ws = useEstado((e) => e.ws) as string
  const nome = useEstado((e) => e.conta?.pessoa?.nome ?? 'Você')
  const gravacao = useGravacaoReuniao()
  const [r, setR] = useState<Reuniao | null>(null)
  const [trechos, setTrechos] = useState<TrechoReuniao[]>([])
  const [falhou, setFalhou] = useState(false)
  const [aba, setAba] = useState<'resumo' | 'transcricao' | 'notas'>('resumo')
  const [editando, setEditando] = useState<string | null>(null)
  const [apagando, setApagando] = useState(false)
  const [titulo, setTitulo] = useState('')

  useEffect(() => {
    api
      .reuniao(ws, id)
      .then((d) => {
        setR(d.reuniao)
        setTitulo(d.reuniao.titulo)
        setTrechos(d.trechos)
      })
      .catch(() => setFalhou(true))
    return ouveAvisos((a) => {
      if (a.tipo === 'reuniao' && a.reuniao.id === id) {
        if (a.removida) return vai(`/w/${ws}/reunioes`)
        setR(a.reuniao)
        setTitulo((t) =>
          document.activeElement?.classList.contains('reuniao-titulo') ? t : a.reuniao.titulo,
        )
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
  const refaz = () =>
    api.resumeReuniao(ws, r.id).then(setR, (e) => avisa((e as Error).message, { erro: true }))
  const copia = () =>
    navigator.clipboard.writeText(`# ${r.titulo}\n\n${r.resumo ?? ''}`).then(
      () => avisa('Resumo copiado.'),
      () => avisa('Não deu para copiar.', { erro: true }),
    )

  return (
    <div className="pagina">
      <div className="pagina-coluna media reuniao">
        <header className="pagina-topo">
          <div className="reuniao-cabeca">
            <button type="button" className="link-botao" onClick={() => vai(`/w/${ws}/reunioes`)}>
              ‹ Reuniões
            </button>
            <input
              className="reuniao-titulo"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              onBlur={salvaTitulo}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              aria-label="Título da reunião"
              maxLength={200}
            />
            <span className="reuniao-item-meta">
              {dia(r.inicio)}, {hora(r.inicio)}
              {r.fim ? ` · ${minutos(r.fim - r.inicio)}` : ''}
            </span>
          </div>
          <div className="topo-secao-acoes">
            {r.resumo && !gravando && <BotaoIcone icone="copiar" rotulo="Copiar o resumo" onClick={copia} />}
            {!aqui && <BotaoIcone icone="lixo" rotulo="Apagar a reunião" onClick={() => setApagando(true)} />}
          </div>
        </header>

        {aqui && <BarraGravando g={aqui} />}
        {gravando && !aqui && (
          <div className="reuniao-barra">
            <span>Esta reunião ficou aberta, mas não está gravando aqui.</span>
            <span className="espaco" />
            <Botao pequeno onClick={() => api.terminaReuniao(ws, r.id).then(setR)}>
              Terminar e resumir
            </Botao>
          </div>
        )}

        {gravando ? (
          <div className="reuniao-ao-vivo">
            <section>
              <h2>Suas notas</h2>
              <Notas ws={ws} r={r} gravando />
            </section>
            <section>
              <h2>Transcrição</h2>
              <div className="reuniao-transcricao">
                <Transcricao trechos={trechos} nome={nome} aoVivo />
              </div>
            </section>
          </div>
        ) : (
          <>
            <nav className="abas-pagina" aria-label="Reunião">
              {(
                [
                  ['resumo', 'Resumo'],
                  ['transcricao', 'Transcrição'],
                  ['notas', 'Suas notas'],
                ] as const
              ).map(([k, t]) => (
                <button
                  key={k}
                  type="button"
                  className={aba === k ? 'sel' : ''}
                  aria-current={aba === k ? 'page' : undefined}
                  onClick={() => setAba(k)}
                >
                  {t}
                </button>
              ))}
            </nav>
            {aba === 'resumo' &&
              (r.estado === 'resumindo' ? (
                <div className="reuniao-resumindo" role="status">
                  <span className="girando pequeno" aria-hidden="true" />
                  Escrevendo o resumo com as suas notas e a transcrição…
                </div>
              ) : editando !== null ? (
                <div className="reuniao-resumo-edicao">
                  <textarea
                    className="reuniao-notas"
                    value={editando}
                    onChange={(e) => setEditando(e.target.value)}
                    aria-label="Resumo"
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
                    <div className="reuniao-barra">
                      <span>{r.erro ?? 'O resumo não saiu.'}</span>
                      <span className="espaco" />
                      <Botao pequeno onClick={refaz}>
                        Tentar de novo
                      </Botao>
                    </div>
                  )}
                  {r.resumo && (
                    <article className="reuniao-resumo">
                      <Texto texto={comCaixas(r.resumo)} />
                    </article>
                  )}
                  {r.resumo && (
                    <div className="linha">
                      <Botao pequeno icone="lapis" onClick={() => setEditando(r.resumo ?? '')}>
                        Editar
                      </Botao>
                      <Botao pequeno icone="reiniciar" onClick={refaz}>
                        Refazer com as notas de agora
                      </Botao>
                    </div>
                  )}
                </>
              ))}
            {aba === 'transcricao' && (
              <div className="reuniao-transcricao">
                <Transcricao trechos={trechos} nome={nome} aoVivo={false} />
              </div>
            )}
            {aba === 'notas' && <Notas ws={ws} r={r} gravando={false} />}
          </>
        )}
        {apagando && (
          <Confirma
            titulo="Apagar a reunião?"
            texto="A transcrição, as suas notas e o resumo somem de vez."
            acao="Apagar"
            fecha={() => setApagando(false)}
            confirma={async () => {
              await api.apagaReuniao(ws, r.id)
              vai(`/w/${ws}/reunioes`)
            }}
          />
        )}
      </div>
    </div>
  )
}

/** No resto do app, enquanto grava: um lembrete que leva de volta à reunião. */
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
      <span className="ponto-gravando" aria-hidden="true" />
      Reunião {relogio(g.decorrido)}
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
      <span className="ponto-gravando" aria-hidden="true" />
      <span>
        <strong>{evento.titulo}</strong> {evento.inicio > Date.now() ? 'vai começar' : 'começou'}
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
