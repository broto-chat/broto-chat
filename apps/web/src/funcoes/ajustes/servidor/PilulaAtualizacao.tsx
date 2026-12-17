import type { EstadoComputador } from '@broto/tipos'
import { useCallback, useState } from 'react'
import { vai } from '../../../cliente/rota'
import { useEstado } from '../../../cliente/store'
import { useMudancasDoComputador } from '../../../ganchos/ponte'
import { Icone } from '../../../primitivas/Icone'
import { ponteDoApp } from '../Computador'
import { useAtualizacaoServidor } from './Atualizacao'
import { faixaDe, porcentoDe } from './atualizacaoTexto'

const CHAVE_DEPOIS = 'broto-atualizacao-depois'
const leDepois = () => {
  try {
    return localStorage.getItem(CHAVE_DEPOIS)
  } catch {
    return null
  }
}

function useAtualizacaoDoApp() {
  const pc = ponteDoApp()
  const [e, setE] = useState<EstadoComputador | null>(null)
  const recarrega = useCallback(() => {
    pc?.estado()
      .then(setE)
      .catch(() => {})
  }, [pc])
  useMudancasDoComputador(pc, recarrega)
  return {
    pc,
    disponivel: e?.atualizacao.disponivel ?? null,
    baixando: e?.atualizacao.baixando ?? null,
  }
}

export function Porcentagem({ valor }: { valor: number }) {
  const texto = `${valor}%`
  return (
    <span className="porcentagem">
      <span className="so-leitor">{texto}</span>
      {[...texto].map((c, i) => (
        <span key={`${i}-${c}`} className="porcentagem-digito" aria-hidden="true">
          {c}
        </span>
      ))}
    </span>
  )
}

export function PilulaAtualizacao() {
  const ws = useEstado((e) => e.ws)
  const servidor = useAtualizacaoServidor()
  const app = useAtualizacaoDoApp()
  const [depois, setDepois] = useState(leDepois)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const f = faixaDe(app.pc ? { disponivel: app.disponivel } : null, servidor.estado, depois)
  const baixando = f?.de === 'app' ? app.baixando : null
  if (!f && !baixando) return null
  const versao = baixando?.versao ?? f?.versao ?? ''
  const adia = () => {
    try {
      localStorage.setItem(CHAVE_DEPOIS, versao)
    } catch {}
    setDepois(versao)
  }
  const atualiza = async () => {
    setOcupado(true)
    setErro('')
    try {
      if (f?.de === 'app') {
        const r = await app.pc?.atualizaAgora()
        if (r && !r.ok) setErro(r.erro ?? 'Não deu para atualizar.')
      } else await servidor.aplica()
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }
  const pct = porcentoDe(baixando)
  const atualizandoServidor = f?.de === 'servidor' && f.atualizando
  const ocupada = Boolean(baixando) || atualizandoServidor || ocupado
  const texto = erro
    ? erro
    : baixando
      ? `Baixando a ${versao}`
      : atualizandoServidor
        ? 'Atualizando o servidor'
        : ocupado
          ? 'Preparando a atualização'
          : f?.de === 'app'
            ? `Versão ${versao} do app`
            : `Versão ${versao} do servidor`
  const comoBotao = f?.de === 'app' || (f?.de === 'servidor' && f.botao)
  return (
    <section
      className={`pilula-atualizacao${erro ? ' com-erro' : ''}${ocupada ? ' ocupada' : ''}`}
      aria-label="Atualização"
    >
      <span className="pilula-atualizacao-texto" key={texto} role="status">
        {texto}
      </span>
      {ocupada ? (
        <span className="pilula-atualizacao-botao" aria-hidden={pct === null}>
          <span className="girando pequeno" aria-hidden="true" />
          {pct !== null && <Porcentagem valor={pct} />}
        </span>
      ) : comoBotao ? (
        <button type="button" className="pilula-atualizacao-botao" onClick={atualiza}>
          <Icone nome={erro ? 'reiniciar' : 'download'} tamanho={14} />
          {erro ? 'Tentar de novo' : 'Atualizar'}
        </button>
      ) : (
        <button
          type="button"
          className="pilula-atualizacao-botao"
          onClick={() => ws && vai(`/w/${ws}/ajustes/servidor`)}
        >
          Ver como
        </button>
      )}
      {!ocupada && (
        <button
          type="button"
          className="pilula-atualizacao-depois"
          aria-label="Depois"
          title="Depois"
          onClick={adia}
        >
          <Icone nome="x" tamanho={12} />
        </button>
      )}
      {pct !== null && (
        <span className="pilula-atualizacao-barra" aria-hidden="true">
          <span style={{ width: `${pct}%` }} />
        </span>
      )}
    </section>
  )
}
