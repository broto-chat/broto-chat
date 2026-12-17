import type { Agente } from '@broto/tipos'
import { useEffect, useRef, useState } from 'react'
import { api } from '../../api'
import { useSincroniza } from '../../ganchos/sincroniza'
import { useEstado } from '../../store'
import { Broto } from '../../ui/Broto'
import { Botao } from '../../ui/base'
import { Escolha } from '../../ui/Escolha'
import { Icone } from '../../ui/Icone'
import { TelaAoVivo } from '../../ui/TelaAoVivo'
import { UsoDaTela } from '../../ui/UsoDaTela'
import { aprovo } from '../equipe/comum'
import { EstadoMaquina, maquinaDoAgente } from './comum'

export function ComputadorDoAgente({ agente }: { agente: Agente }) {
  const painel = useEstado((e) => e.painel)
  const conta = useEstado((e) => e.conta)
  const maquinaId = useEstado((e) => maquinaDoAgente(agente, e.painel?.workspace))
  const tela = useEstado((e) => (maquinaId ? e.telas[`${maquinaId}:${agente.id}`] : undefined))
  const [modo, setModo] = useState<'nada' | 'assistir' | 'assumir'>('assistir')
  const [aviso, setAviso] = useState('')
  const [grande, setGrande] = useState(false)
  if (!painel) return null
  const ws = painel.workspace.id
  const m = painel.maquinas.find((x) => x.id === maquinaId)
  const outraPessoa = tela?.assumidaPor && tela.assumidaPor !== conta?.pessoa?.id
  // assumir é fazer tudo o que o agente faz: quem cuida dele ou quem gerencia máquinas (ADR 0059)
  const eu = conta?.pessoa?.id ?? ''
  const possoAssumir = painel.permissoes.includes('maquinas.gerenciar') || aprovo(painel, eu, agente)
  const padrao = painel.maquinas.find((x) => x.id === painel.workspace.ajustes.maquinaPadraoId)
  const nomeDe = (id: string) => painel.membros.find((p) => p.id === id)?.nome ?? 'Alguém'

  return (
    <div className="computador-agente">
      <label className="campo-painel">
        <span>Máquina</span>
        <Escolha
          rotulo="Máquina"
          cheia
          desativado={painel.cargo === 'membro'}
          valor={agente.maquinaId ?? ''}
          opcoes={[
            {
              valor: '',
              rotulo: padrao ? `A do time: ${padrao.nome}` : 'A do time',
              sub: padrao ? 'Muda em Configurações › Máquinas' : 'Nenhuma ainda: só a pasta no servidor',
            },
            ...painel.maquinas.map((x) => ({
              valor: x.id,
              rotulo: x.nome,
              sub: x.estado === 'ligada' ? 'ligada' : 'desligada',
              marca: <span className={`ponto-estado ${x.estado === 'ligada' ? 'ligado' : ''}`} />,
            })),
          ]}
          muda={(v) => api.mudaAgente(ws, agente.id, { maquinaId: v || null })}
        />
      </label>
      {painel.maquinas.length === 0 && (
        <p className="discreto pequeno">
          Nenhuma máquina no time ainda. Ligue uma em Configurações › Máquinas: neste servidor, num contêiner
          ou num computador seu.
        </p>
      )}

      {m && (
        <>
          <div className="linha computador-topo">
            <EstadoMaquina m={m} />
            <span className="espaco" />
            {tela && tela.assistindo > 0 && (
              <span className="discreto pequeno">{tela.assistindo} assistindo</span>
            )}
          </div>
          {m.estado === 'ligada' && m.sistema?.tela ? (
            <>
              <UsoDaTela maquinaId={m.id} agenteId={agente.id} />
              {modo !== 'nada' && !(outraPessoa && modo === 'assumir') ? (
                <TelaAoVivo
                  key={modo}
                  maquinaId={m.id}
                  agenteId={agente.id}
                  assumir={modo === 'assumir'}
                  aoCair={(t) => setAviso(t)}
                />
              ) : (
                <button type="button" className="tela-parada" onClick={() => setModo('assistir')}>
                  <Icone nome="play" tamanho={18} /> Assistir a tela de {agente.nome}
                </button>
              )}
              {outraPessoa && tela?.assumidaPor && (
                <p className="papel-texto-atencao pequeno">
                  {nomeDe(tela.assumidaPor)} está usando a tela agora.
                </p>
              )}
              <div className="linha computador-acoes">
                {modo === 'assumir' ? (
                  <Botao pequeno tipo="principal" icone="desfazer" onClick={() => setModo('assistir')}>
                    Devolver para {agente.nome}
                  </Botao>
                ) : (
                  <Botao
                    pequeno
                    tipo="secundario"
                    icone="lapis"
                    disabled={Boolean(outraPessoa) || !possoAssumir}
                    title={possoAssumir ? undefined : `Só quem cuida de ${agente.nome} assume a tela`}
                    onClick={() => {
                      setAviso('')
                      setModo('assumir')
                    }}
                  >
                    Assumir
                  </Botao>
                )}
                {modo !== 'nada' && (
                  <>
                    <Botao pequeno tipo="fantasma" icone="externo" onClick={() => setGrande(true)}>
                      Ampliar
                    </Botao>
                    <Botao pequeno tipo="fantasma" onClick={() => setModo('nada')}>
                      Fechar
                    </Botao>
                  </>
                )}
              </div>
              {grande && modo !== 'nada' && (
                // biome-ignore lint/a11y/noStaticElementInteractions: clicar fora fecha; Esc também
                <div
                  className="fundo-modal"
                  onMouseDown={(e) => e.target === e.currentTarget && setGrande(false)}
                >
                  <div className="tela-grande">
                    <div className="linha tela-grande-topo">
                      <Broto
                        cor={agente.cor}
                        agenteId={agente.id}
                        estado={agente.estado}
                        expressao={agente.expressao}
                        tamanho={24}
                      />
                      <strong>Tela de {agente.nome}</strong>
                      <span className="discreto pequeno">
                        {modo === 'assumir' ? '· você está no controle' : '· assistindo'}
                      </span>
                      <span className="espaco" />
                      {modo === 'assumir' ? (
                        <Botao pequeno tipo="principal" icone="desfazer" onClick={() => setModo('assistir')}>
                          Devolver
                        </Botao>
                      ) : (
                        <Botao
                          pequeno
                          icone="lapis"
                          disabled={Boolean(outraPessoa) || !possoAssumir}
                          onClick={() => setModo('assumir')}
                        >
                          Assumir
                        </Botao>
                      )}
                      <button
                        type="button"
                        className="topo-botao"
                        aria-label="Fechar"
                        onClick={() => setGrande(false)}
                      >
                        <Icone nome="x" tamanho={16} />
                      </button>
                    </div>
                    <TelaAoVivo
                      key={`g${modo}`}
                      maquinaId={m.id}
                      agenteId={agente.id}
                      assumir={modo === 'assumir'}
                    />
                  </div>
                </div>
              )}
              <p className="discreto pequeno">
                {modo === 'assumir'
                  ? `Você está no controle. ${agente.nome} espera até você devolver.`
                  : 'Assistindo: o mouse e o teclado não chegam à máquina.'}
              </p>
              {aviso && <p className="erro-texto pequeno">{aviso}</p>}
            </>
          ) : m.estado === 'ligada' ? (
            <p className="discreto pequeno">
              Esta máquina não tem tela. Para os agentes usarem navegador, instale nela o Xtigervnc, o
              xdotool, o ImageMagick e o Chrome (o contêiner Docker já vem com tudo).
            </p>
          ) : (
            <p className="discreto pequeno">
              A máquina está desligada. Os comandos voltam a rodar nela quando ela ligar.
            </p>
          )}
        </>
      )}
    </div>
  )
}

/** A tela do agente em miniatura, no topo do painel: atualiza sozinha enquanto ele trabalha. */
/** Uma foto que é quase toda de uma cor (tela ainda desenhando, apagada): não entra. */
async function temConteudo(img: HTMLImageElement) {
  const c = document.createElement('canvas')
  c.width = 16
  c.height = 10
  const g = c.getContext('2d')
  if (!g) return true
  g.drawImage(img, 0, 0, 16, 10)
  const px = g.getImageData(0, 0, 16, 10).data
  let min = 255
  let max = 0
  for (let i = 0; i < px.length; i += 4) {
    const l = ((px[i] ?? 0) + (px[i + 1] ?? 0) + (px[i + 2] ?? 0)) / 3
    if (l < min) min = l
    if (l > max) max = l
  }
  return max - min > 6
}

/**
 * A miniatura da tela do agente. Por baixo, sempre, a área de trabalho em repouso; por cima, a
 * última foto boa. A foto nova só troca a velha depois de carregada (nunca pisca), um pedido por
 * vez (nunca empilha), e só enquanto a miniatura aparece na tela e a aba está à vista. A miniatura
 * nunca liga a tela do agente: desligada, fica o repouso.
 */
export function MiniaturaTela({ agente, abre }: { agente: Agente; abre: () => void }) {
  const ws = useEstado((e) => e.ws) as string
  const m = useEstado((e) =>
    e.painel?.maquinas.find((x) => x.id === maquinaDoAgente(agente, e.painel?.workspace)),
  )
  const [foto, setFoto] = useState<string | null>(null)
  const [visivel, setVisivel] = useState(true)
  const caixa = useRef<HTMLButtonElement>(null)
  const trabalhando =
    agente.estado === 'trabalhando' || agente.estado === 'pensando' || agente.estado === 'esperando'
  const ligada = Boolean(m && m.estado === 'ligada' && m.sistema?.tela)
  const maquinaId = m?.id

  useEffect(() => {
    const el = caixa.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const o = new IntersectionObserver(([x]) => setVisivel(Boolean(x?.isIntersecting)))
    o.observe(el)
    return () => o.disconnect()
  }, [])

  useSincroniza(() => {
    if (!ligada || !maquinaId || !visivel) return
    let vivo = true
    let ocupado = false
    let atual: string | null = null
    const pega = async () => {
      if (ocupado || document.visibilityState !== 'visible') return
      ocupado = true
      try {
        const r = await fetch(api.urlMiniaturaTela(ws, maquinaId, agente.id), { credentials: 'same-origin' })
        if (!vivo || r.status !== 200) return
        const url = URL.createObjectURL(await r.blob())
        const img = new Image()
        img.src = url
        await img.decode()
        if (!vivo || !(await temConteudo(img))) {
          URL.revokeObjectURL(url)
          return
        }
        const velho = atual
        atual = url
        setFoto(url)
        if (velho) requestAnimationFrame(() => URL.revokeObjectURL(velho))
      } catch {
        // foto que não veio: fica a anterior
      } finally {
        ocupado = false
      }
    }
    pega()
    const t = setInterval(pega, trabalhando ? 2500 : 15_000)
    const volta = () => document.visibilityState === 'visible' && pega()
    document.addEventListener('visibilitychange', volta)
    return () => {
      vivo = false
      clearInterval(t)
      document.removeEventListener('visibilitychange', volta)
      if (atual) URL.revokeObjectURL(atual)
    }
  }, [ligada, maquinaId, visivel, trabalhando, ws, agente.id])

  if (!ligada) return null
  return (
    <button
      ref={caixa}
      type="button"
      className="miniatura-tela"
      onClick={abre}
      aria-label={`Abrir a tela de ${agente.nome}`}
    >
      <span className="miniatura-repouso" aria-hidden="true">
        <span className="repouso-barra" />
        <span className="repouso-doca">
          <span />
          <span />
          <span />
        </span>
      </span>
      {foto && <img src={foto} alt="" className="miniatura-foto" />}
      <span className="miniatura-rotulo">
        {trabalhando && <span className="ponto-vivo" />} Tela de {agente.nome}
      </span>
    </button>
  )
}
