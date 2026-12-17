import { leEstados, type ProvaTarefa } from '@broto/tipos'
import { api } from '../cliente/api'
import { Icone } from './Icone'

/** As provas de uma tarefa: a revisão olha a tela rodando antes do código. */
export function Provas({ ws, provas }: { ws: string; provas: ProvaTarefa[] }) {
  if (!provas.length)
    return <p className="discreto pequeno">Sem provas ainda. Peça ao agente um print da tela rodando.</p>
  return (
    <div className="provas">
      {provas.map((p) => (
        <figure key={p.id} className={`prova prova-${p.tipo}`}>
          {p.tipo === 'imagem' && p.entregaId && (
            <a href={api.urlEntrega(ws, p.entregaId)} target="_blank" rel="noreferrer">
              <img src={api.urlEntrega(ws, p.entregaId)} alt={p.titulo} loading="lazy" />
            </a>
          )}
          {p.tipo === 'video' && p.entregaId && (
            <video src={api.urlEntrega(ws, p.entregaId)} controls preload="metadata">
              <track kind="captions" />
            </video>
          )}
          {p.tipo === 'estados' && <Estados texto={p.texto ?? ''} />}
          {p.tipo === 'saida' && <pre>{p.texto}</pre>}
          <figcaption>
            {p.titulo}
            {p.funcao && <span className="discreto"> · {p.funcao}</span>}
          </figcaption>
        </figure>
      ))}
    </div>
  )
}

function Estados({ texto }: { texto: string }) {
  const { transicoes } = leEstados(texto)
  return (
    <ol className="prova-estados" aria-label="Diagrama de estados">
      {transicoes.map((t) => (
        <li key={`${t.de}>${t.para}:${t.acao}`}>
          <span className="prova-estado">{t.de}</span>
          <Icone nome="direita" tamanho={12} />
          <span className="prova-estado">{t.para}</span>
          {t.acao && <small className="discreto">{t.acao}</small>}
        </li>
      ))}
    </ol>
  )
}
