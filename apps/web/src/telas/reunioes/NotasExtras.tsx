/**
 * O que as notas de uma reunião fazem além de mostrar o texto: os próximos passos como dado (feito,
 * virar tarefa), pedir uma mudança e ver a diferença antes de aplicar, corrigir um nome, as versões
 * em outros formatos e o resumo de antes da reunião.
 */
import {
  type AcaoDeReuniao,
  MODELOS_REUNIAO,
  type ResumoAntes,
  type ResumoDeReuniao,
  type Reuniao,
  type TrechoReuniao,
} from '@broto/tipos'
import { useState } from 'react'
import { api } from '../../cliente/api'
import { vai } from '../../cliente/rota'
import { useCarrega } from '../../ganchos/carga'
import { avisa } from '../../primitivas/Avisos'
import { Botao, Caixinha } from '../../primitivas/base'
import { Icone } from '../../primitivas/Icone'
import { Modal } from '../../primitivas/Modal'
import { diffLinhas } from '../../ui/diffLinhas'

/**
 * Um próximo passo dentro das notas: a caixinha marca feito (no texto também) e "Virar tarefa"
 * põe no quadro, onde os agentes veem.
 */
export function AcaoNaLinha({
  ws,
  a,
  aoMudar,
  parte,
}: {
  ws: string
  a: AcaoDeReuniao
  aoMudar: (a: AcaoDeReuniao) => void
  /** a caixinha vai antes do texto; virar tarefa, depois */
  parte: 'caixa' | 'depois'
}) {
  if (parte === 'depois') return <VirarTarefa ws={ws} a={a} aoMudar={aoMudar} />
  return (
    <Caixinha
      marcada={a.feita}
      rotulo={a.feita ? `Desmarcar: ${a.texto}` : `Marcar feito: ${a.texto}`}
      muda={(feita) =>
        api.marcaAcaoReuniao(ws, a.id, feita).then(
          () => aoMudar({ ...a, feita }),
          (x) => avisa((x as Error).message, { erro: true }),
        )
      }
    />
  )
}

function VirarTarefa({
  ws,
  a,
  aoMudar,
}: {
  ws: string
  a: AcaoDeReuniao
  aoMudar: (a: AcaoDeReuniao) => void
}) {
  const [virando, setVirando] = useState(false)
  return a.tarefaId ? (
    <button type="button" className="link-botao virar-tarefa" onClick={() => vai(`/w/${ws}/trabalho`)}>
      Ver a tarefa
    </button>
  ) : (
    <button
      type="button"
      className="link-botao virar-tarefa"
      disabled={virando}
      onClick={() => {
        setVirando(true)
        api.acaoViraTarefa(ws, a.id).then(
          (t) => {
            aoMudar({ ...a, tarefaId: t.id })
            avisa(`Virou a tarefa #${t.numero}: os agentes já veem no quadro.`)
          },
          (x) => {
            setVirando(false)
            avisa((x as Error).message, { erro: true })
          },
        )
      }}
    >
      Virar tarefa
    </button>
  )
}

function LinhaDaAcao({
  ws,
  a,
  aoMudar,
  daReuniao,
}: {
  ws: string
  a: AcaoDeReuniao
  aoMudar: (a: AcaoDeReuniao) => void
  daReuniao?: string
}) {
  return (
    <li className={a.feita ? 'feita' : ''}>
      <div className="acao-linha">
        <Caixinha
          marcada={a.feita}
          rotulo={a.feita ? `Desmarcar: ${a.texto}` : `Marcar feito: ${a.texto}`}
          muda={(feita) =>
            api.marcaAcaoReuniao(ws, a.id, feita).then(
              () => aoMudar({ ...a, feita }),
              (x) => avisa((x as Error).message, { erro: true }),
            )
          }
        />
        <span>
          {a.dono && <strong>{a.dono}: </strong>}
          {a.texto}
          {a.prazo && <span className="discreto"> · {a.prazo}</span>}
          {daReuniao && <span className="discreto"> · {daReuniao}</span>}
        </span>
      </div>
      <VirarTarefa ws={ws} a={a} aoMudar={aoMudar} />
    </li>
  )
}

/** Os próximos passos em aberto de todas as reuniões da pessoa, no alto da lista. */
export function AcoesAbertas({ ws }: { ws: string }) {
  const [acoes, setAcoes] = useState<(AcaoDeReuniao & { titulo: string })[] | null>(null)
  useCarrega(() => api.acoesReunioes(ws).then(setAcoes, () => setAcoes(null)), [ws])
  const abertas = (acoes ?? []).filter((a) => !a.feita)
  if (!abertas.length) return null
  return (
    <section className="acoes-reuniao acoes-abertas" aria-label="Próximos passos em aberto">
      <h2>Em aberto das reuniões</h2>
      <ul>
        {abertas.slice(0, 8).map((a) => (
          <LinhaDaAcao
            key={a.id}
            ws={ws}
            a={a}
            daReuniao={a.titulo}
            aoMudar={(n) => setAcoes((l) => (l ?? []).map((x) => (x.id === n.id ? { ...x, ...n } : x)))}
          />
        ))}
      </ul>
    </section>
  )
}

const PEDIDOS = [
  {
    rotulo: 'Encurtar',
    pedido:
      'Deixe as notas mais curtas, sem perder nenhuma decisão, responsável, prazo nem pergunta em aberto.',
  },
  {
    rotulo: 'Mais detalhes',
    pedido: 'Deixe as notas mais completas, com o contexto que a transcrição dá, sem inventar.',
  },
]

/**
 * Pedir uma mudança nas notas: a IA propõe, a pessoa vê o que sai e o que entra e decide. Nada
 * muda antes de aplicar.
 */
export function MudarNotas({
  ws,
  r,
  aoAplicar,
}: {
  ws: string
  r: Reuniao
  aoAplicar: (texto: string) => void
}) {
  const [pedindo, setPedindo] = useState<string | null>(null)
  const [livre, setLivre] = useState('')
  const [proposta, setProposta] = useState<string | null>(null)
  if (!r.resumo) return null
  const pede = (p: string) => {
    if (!p.trim() || pedindo) return
    setPedindo(p)
    api
      .propostaNotas(ws, r.id, p)
      .then(
        (x) => setProposta(x.texto),
        (e) => avisa((e as Error).message, { erro: true }),
      )
      .finally(() => setPedindo(null))
  }
  return (
    <div className="mudar-notas">
      {PEDIDOS.map((p) => (
        <Botao key={p.rotulo} pequeno disabled={Boolean(pedindo)} onClick={() => pede(p.pedido)}>
          {p.rotulo}
        </Botao>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          pede(livre)
        }}
      >
        <input
          value={livre}
          onChange={(e) => setLivre(e.target.value)}
          placeholder="Ou peça outra mudança"
          aria-label="Pedir outra mudança nas notas"
          maxLength={500}
        />
      </form>
      {pedindo && (
        <span className="discreto pequeno" role="status">
          <span className="girando pequeno" aria-hidden="true" /> Preparando a proposta…
        </span>
      )}
      {proposta !== null && (
        <Modal
          titulo="A mudança proposta"
          texto="Em vermelho o que sai, em verde o que entra. Nada muda antes de aplicar."
          largura="largo"
          fecha={() => setProposta(null)}
          rodape={
            <>
              <Botao tipo="fantasma" onClick={() => setProposta(null)}>
                Descartar
              </Botao>
              <Botao
                tipo="principal"
                onClick={() => {
                  aoAplicar(proposta)
                  setProposta(null)
                  setLivre('')
                }}
              >
                Aplicar
              </Botao>
            </>
          }
        >
          <pre className="diff-notas">
            {diffLinhas(r.resumo, proposta).map((l, i) => (
              // a ordem das linhas é o próprio diff: não muda entre renders
              <span key={`${i}-${l.tipo}`} className={`diff-${l.tipo}`}>
                {l.tipo === 'saiu' ? '− ' : l.tipo === 'entrou' ? '+ ' : '  '}
                {l.texto || ' '}
                {'\n'}
              </span>
            ))}
          </pre>
        </Modal>
      )}
    </div>
  )
}

/** Um nome que a transcrição errou: troca em tudo e o motor de voz aprende. */
export function CorrigirNome({
  ws,
  r,
  fecha,
  aoCorrigir,
}: {
  ws: string
  r: Reuniao
  fecha: () => void
  aoCorrigir: (d: { reuniao: Reuniao; trechos: TrechoReuniao[]; trocas: number }) => void
}) {
  const [de, setDe] = useState('')
  const [para, setPara] = useState('')
  const [indo, setIndo] = useState(false)
  const corrige = () => {
    if (!de.trim() || !para.trim() || indo) return
    setIndo(true)
    api.corrigeNomeReuniao(ws, r.id, de, para).then(
      (d) => {
        aoCorrigir(d)
        avisa(
          d.trocas
            ? `Trocado em ${d.trocas} ${d.trocas === 1 ? 'fala' : 'falas'}. Nas próximas, o motor já escreve "${para.trim()}".`
            : `"${de.trim()}" não apareceu nas falas; nas próximas, o motor já escreve "${para.trim()}".`,
        )
        fecha()
      },
      (e) => {
        setIndo(false)
        avisa((e as Error).message, { erro: true })
      },
    )
  }
  return (
    <Modal
      titulo="Corrigir um nome"
      texto="Troca na transcrição e nas notas, e o nome certo entra no dicionário: nas próximas reuniões, o motor de voz já escreve assim."
      fecha={fecha}
      rodape={
        <Botao tipo="principal" disabled={!de.trim() || !para.trim() || indo} onClick={corrige}>
          {indo ? 'Trocando…' : 'Trocar'}
        </Botao>
      }
    >
      <form
        className="corrigir-nome"
        onSubmit={(e) => {
          e.preventDefault()
          corrige()
        }}
      >
        <label>
          Como saiu
          <input value={de} onChange={(e) => setDe(e.target.value)} maxLength={80} placeholder="Lodi" />
        </label>
        <label>
          O certo
          <input value={para} onChange={(e) => setPara(e.target.value)} maxLength={80} placeholder="Rodi" />
        </label>
      </form>
    </Modal>
  )
}

/** As versões das notas em outros formatos: trocar de formato não perde a anterior. */
export function VersoesDasNotas({
  resumos,
  r,
  aoUsar,
}: {
  resumos: ResumoDeReuniao[]
  r: Reuniao
  aoUsar: (v: ResumoDeReuniao) => void
}) {
  const outras = resumos.filter((v) => v.texto !== r.resumo)
  if (!outras.length) return null
  return (
    <p className="versoes-notas discreto pequeno">
      Outras versões:{' '}
      {outras.map((v, i) => (
        <span key={v.id}>
          {i > 0 && ' · '}
          <button type="button" className="link-botao" onClick={() => aoUsar(v)}>
            {MODELOS_REUNIAO.find((m) => m.id === v.modelo)?.nome ?? v.modelo}
          </button>
        </span>
      ))}
    </p>
  )
}

/** O resumo de 20 segundos antes de uma reunião da agenda, das reuniões anteriores. */
export function AntesDaReuniao({ ws, eventoId }: { ws: string; eventoId: string }) {
  const [aberto, setAberto] = useState(false)
  const [r, setR] = useState<ResumoAntes | null | undefined>(undefined)
  const abre = () => {
    setAberto((x) => !x)
    if (r === undefined) api.resumoAntes(ws, eventoId).then(setR, () => setR(null))
  }
  return (
    <div className="antes-reuniao">
      <button type="button" className="link-botao" onClick={abre} aria-expanded={aberto}>
        <Icone nome="estrela" tamanho={13} /> Antes da reunião
      </button>
      {aberto &&
        (r === undefined ? (
          <p className="discreto pequeno" role="status">
            <span className="girando pequeno" aria-hidden="true" /> Lendo as reuniões anteriores…
          </p>
        ) : r === null ? (
          <p className="discreto pequeno">Nenhuma reunião anterior com estas pessoas ou com este nome.</p>
        ) : (
          <div className="antes-reuniao-texto">
            <p>{r.abertura}</p>
            {r.pontos.length > 0 && (
              <ul>
                {r.pontos.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            )}
            <p className="discreto pequeno">
              De {r.de.length === 1 ? 'uma reunião anterior' : `${r.de.length} reuniões anteriores`}. Ao
              gravar, isto entra no começo das suas notas.
            </p>
          </div>
        ))}
    </div>
  )
}
