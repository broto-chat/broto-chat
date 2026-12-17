import type { EstadoAtualizacao, EstadoComputador } from '@broto/tipos'
import { useCallback, useState } from 'react'
import { api, ErroApi } from '../../api'
import { useAoMontar } from '../../ganchos/ciclo'
import { useSincroniza } from '../../ganchos/sincroniza'
import { useIntervalo } from '../../ganchos/tempo'
import { vai } from '../../rota'
import { useEstado } from '../../store'
import { Botao, Interruptor, quando } from '../../ui/base'
import { Icone } from '../../ui/Icone'
import { ponteDoApp } from '../Computador'
import { Linha } from '../Conta'
import { TopoAjustes } from '../TopoAjustes'
import { faixaDe, notasCurtas, situacao } from './atualizacaoTexto'
import { InstalacaoGuiada } from './InstalacaoGuiada'
import { SaudeDoServidor } from './SaudeDoServidor'

/*
 * Versão nova (ADR 0058): o estado do servidor fica num só lugar da página, para a faixa do alto e
 * a seção Servidor mostrarem a mesma coisa. Quem não é dono do servidor recebe 403 e não vê nada.
 */
let cache: EstadoAtualizacao | null = null
let carregou = false
const ouvintes = new Set<() => void>()
const publica = (e: EstadoAtualizacao | null) => {
  cache = e
  carregou = true
  if (e?.atualizandoDesde) esperaVersaoNova(e.atual)
  for (const f of ouvintes) f()
}
const carrega = () =>
  api
    .atualizacao()
    .then(publica)
    .catch((e) => {
      if (e instanceof ErroApi && (e.status === 401 || e.status === 403)) publica(null)
    })

/** Depois do pedido: confere a versão do servidor a cada 3 s e recarrega a página quando mudar. */
let esperando = false
function esperaVersaoNova(atual: string) {
  if (esperando) return
  esperando = true
  const fim = Date.now() + 15 * 60_000
  const confere = () => {
    if (Date.now() > fim) {
      esperando = false
      void carrega()
      return
    }
    api
      .infoServidor()
      .then((i) => {
        if (i?.versao && i.versao !== atual) location.reload()
        else setTimeout(confere, 3000)
      })
      // o servidor reiniciando não responde por uns segundos: tenta de novo
      .catch(() => setTimeout(confere, 3000))
  }
  setTimeout(confere, 3000)
}

export function useAtualizacaoServidor() {
  const [, muda] = useState(0)
  useAoMontar(() => {
    const f = () => muda((n) => n + 1)
    ouvintes.add(f)
    if (!carregou) void carrega()
    return () => {
      ouvintes.delete(f)
    }
  })
  useIntervalo(carrega, 30 * 60_000)
  return {
    estado: cache,
    carregou,
    procura: () => api.procuraAtualizacao().then(publica),
    aplica: () => api.aplicaAtualizacao().then(publica),
    mudaAutomatica: (v: boolean) => api.mudaAtualizacao(v).then(publica),
  }
}

/** O app de computador: a versão pronta dele, pela ponte. */
function useAtualizacaoDoApp() {
  const pc = ponteDoApp()
  const [e, setE] = useState<EstadoComputador | null>(null)
  const recarrega = useCallback(() => {
    pc?.estado()
      .then(setE)
      .catch(() => {})
  }, [pc])
  useSincroniza(() => {
    if (!pc) return
    recarrega()
    return pc.ouve(recarrega)
  }, [pc, recarrega])
  return { pc, disponivel: e?.atualizacao.disponivel ?? null }
}

const CHAVE_DEPOIS = 'broto-atualizacao-depois'
const leDepois = () => {
  try {
    return localStorage.getItem(CHAVE_DEPOIS)
  } catch {
    return null
  }
}

/** A faixa no alto: versão nova do app ou do servidor, com o botão e o "depois". */
export function FaixaAtualizacao() {
  const ws = useEstado((e) => e.ws)
  const servidor = useAtualizacaoServidor()
  const app = useAtualizacaoDoApp()
  const [depois, setDepois] = useState(leDepois)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const f = faixaDe(app.pc ? { disponivel: app.disponivel } : null, servidor.estado, depois)
  if (!f) return null
  const adia = () => {
    try {
      localStorage.setItem(CHAVE_DEPOIS, f.versao)
    } catch {}
    setDepois(f.versao)
  }
  const atualiza = async () => {
    setOcupado(true)
    setErro('')
    try {
      if (f.de === 'app') {
        const r = await app.pc?.atualizaAgora()
        if (r && !r.ok) setErro(r.erro ?? 'Não deu para atualizar.')
      } else await servidor.aplica()
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }
  const quem = f.de === 'app' ? 'O app do broto.chat' : 'O servidor do broto.chat'
  return (
    <div className="faixa-atualizacao" role="status">
      <Icone nome="download" tamanho={16} />
      <div className="faixa-atualizacao-texto">
        {f.de === 'servidor' && f.atualizando ? (
          <>
            <strong>Atualizando para a {f.versao}.</strong> A página volta sozinha em um minuto ou dois.
          </>
        ) : (
          <>
            <strong>
              {quem} tem a versão {f.versao}.
            </strong>{' '}
            {erro ||
              (f.de === 'app' || f.botao
                ? 'Leva um minuto. Se a nova não ligar, a anterior volta sozinha.'
                : 'Veja em Configurações › Servidor como atualizar.')}
          </>
        )}
      </div>
      {!(f.de === 'servidor' && f.atualizando) && (
        <div className="faixa-atualizacao-acoes">
          {f.de === 'app' || f.botao ? (
            <Botao pequeno tipo="principal" onClick={atualiza} disabled={ocupado}>
              {ocupado ? 'Atualizando…' : 'Atualizar agora'}
            </Botao>
          ) : (
            <Botao pequeno onClick={() => ws && vai(`/w/${ws}/ajustes/servidor`)}>
              Ver como
            </Botao>
          )}
          <button type="button" className="link-botao" onClick={adia}>
            Depois
          </button>
        </div>
      )}
    </div>
  )
}

/** Configurações › Servidor: versão, a nova (com as notas), o botão e a madrugada. */
export function ServidorSecao() {
  const { estado: e, carregou, procura, aplica, mudaAutomatica } = useAtualizacaoServidor()
  const [ocupado, setOcupado] = useState<'' | 'procura' | 'aplica'>('')
  const [erro, setErro] = useState('')
  const [copiado, setCopiado] = useState(false)
  const faz = (qual: 'procura' | 'aplica', f: () => Promise<unknown>) => async () => {
    setOcupado(qual)
    setErro('')
    try {
      await f()
    } catch (x) {
      setErro((x as Error).message)
    } finally {
      setOcupado('')
    }
  }
  const topo = <TopoAjustes titulo="Servidor" texto="A versão deste servidor e as atualizações." />
  if (!carregou) return topo
  if (!e)
    return (
      <>
        {topo}
        <p className="discreto">Só quem é dono deste servidor vê e atualiza.</p>
      </>
    )
  const notas = e.nova ? notasCurtas(e.nova.notas) : []
  return (
    <>
      {topo}
      <SaudeDoServidor />
      <section className="grupo-ajustes" id="versao-do-servidor">
        <h3>Versão</h3>
        <div className="lista-ajustes">
          <Linha
            titulo={`broto.chat ${e.atual}`}
            texto={e.procurouEm ? `${situacao(e)} Procurou ${quando(e.procurouEm)}.` : situacao(e)}
          >
            <span className="linha">
              {e.nova && e.podeAplicar && !e.atualizandoDesde && (
                <Botao pequeno tipo="principal" onClick={faz('aplica', aplica)} disabled={!!ocupado}>
                  {ocupado === 'aplica'
                    ? 'Pedindo…'
                    : e.resultado && !e.resultado.ok
                      ? 'Tentar de novo'
                      : 'Atualizar agora'}
                </Botao>
              )}
              {!e.atualizandoDesde && e.modo !== 'nenhum' && (
                <Botao pequeno onClick={faz('procura', procura)} disabled={!!ocupado}>
                  {ocupado === 'procura' ? 'Procurando…' : 'Procurar agora'}
                </Botao>
              )}
            </span>
          </Linha>
          {erro && <p className="erro-texto">{erro}</p>}
          {e.modo === 'nenhum' && (
            <p className="discreto">
              Este servidor não foi instalado pelo instalador da VPS nem pelo Docker: atualize do mesmo jeito
              que instalou.
            </p>
          )}
          {e.nova && notas.length > 0 && (
            <details className="notas-versao">
              <summary>O que muda na {e.nova.versao}</summary>
              <ul>
                {notas.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
              <a href={e.nova.endereco} target="_blank" rel="noreferrer noopener">
                Ver tudo no GitHub
              </a>
            </details>
          )}
          {e.comando && (
            <Linha
              titulo="Como atualizar"
              texto={
                e.modo === 'docker'
                  ? 'Na pasta do broto.chat, no servidor:'
                  : 'Rode uma vez no servidor. Depois disso o botão Atualizar passa a funcionar aqui.'
              }
            >
              <div className="comando-maquina">
                <code>{e.comando}</code>
                <button
                  type="button"
                  className="link-botao"
                  onClick={() =>
                    navigator.clipboard?.writeText(e.comando ?? '').then(() => {
                      setCopiado(true)
                      setTimeout(() => setCopiado(false), 1400)
                    })
                  }
                >
                  {copiado ? 'Copiado' : 'Copiar'}
                </button>
              </div>
            </Linha>
          )}
          {e.podeAplicar && (
            <Linha
              titulo="Atualizar sozinho de madrugada"
              texto="Entre 4h e 5h no relógio do servidor, só quando nenhum agente está trabalhando. Se a nova não ligar, a anterior volta."
            >
              <Interruptor
                rotulo="Atualizar sozinho"
                ligado={e.automatica}
                muda={(v) => void mudaAutomatica(v)}
              />
            </Linha>
          )}
        </div>
      </section>
      <InstalacaoGuiada />
    </>
  )
}
