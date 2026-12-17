import { MODELO_FALA_LOCAL, type SituacaoVoz, tamanhoDoModeloVoz, VOZES_DA_FALA } from '@broto/tipos'
import { useCallback, useState } from 'react'
import { api } from '../../../cliente/api'
import { fala } from '../../../cliente/fala'
import { useEstado } from '../../../cliente/store'
import { useCarrega } from '../../../ganchos/carga'
import { usePreferencia } from '../../../ganchos/preferencia'
import { useIntervalo } from '../../../ganchos/tempo'
import { avisa } from '../../../primitivas/Avisos'
import { Botao, Etiqueta, Segmentado } from '../../../primitivas/base'
import { Escolha } from '../../../primitivas/Escolha'
import { Icone } from '../../../primitivas/Icone'

export const VELOCIDADES = ['0.75', '1', '1.25', '1.5', '2'] as const
export type Velocidade = (typeof VELOCIDADES)[number]

export function usePreferenciaDeFala() {
  const [voz, setVoz] = usePreferencia('fala-voz', 0)
  const [velocidade, setVelocidade] = usePreferencia<Velocidade>('fala-velocidade', '1')
  return { voz, setVoz, velocidade, setVelocidade }
}

const megas = (bytes: number) => `${Math.round(bytes / 1_000_000)} MB`

export function VozFalada() {
  const ws = useEstado((e) => e.ws) as string
  const pode = useEstado((e) => e.painel?.permissoes.includes('chaves.ia')) ?? false
  const [situacao, setSituacao] = useState<SituacaoVoz | null>(null)
  const [tocando, setTocando] = useState(false)
  const pref = usePreferenciaDeFala()
  const carrega = useCallback(
    () =>
      api
        .voz(ws)
        .then(setSituacao)
        .catch(() => {}),
    [ws],
  )
  useCarrega(carrega, [carrega])
  const estado = situacao?.fala ?? { estado: 'ausente' as const }
  useIntervalo(carrega, estado.estado === 'baixando' ? 1000 : null)
  if (!situacao?.localDisponivel) return null

  const tenta = async (f: () => Promise<SituacaoVoz>) => {
    try {
      setSituacao(await f())
    } catch (e) {
      avisa((e as Error).message, { erro: true })
    }
  }
  const ouve = async () => {
    setTocando(true)
    try {
      const audio = await fala.audio(ws, {
        texto: 'Oi! É assim que eu leio as respostas em voz alta.',
        voz: pref.voz,
        velocidade: Number(pref.velocidade),
        rapido: true,
      })
      const el = new Audio(URL.createObjectURL(audio))
      el.onended = () => setTocando(false)
      await el.play()
    } catch (e) {
      setTocando(false)
      avisa((e as Error).message, { erro: true })
    }
  }

  return (
    <section className="grupo-apps">
      <h3>Voz falada</h3>
      <p className="discreto pequeno">
        Os agentes leem as respostas em voz alta na conversa por voz. Roda neste servidor, de graça.{' '}
        {MODELO_FALA_LOCAL.nome}, {megas(tamanhoDoModeloVoz(MODELO_FALA_LOCAL))}.
      </p>
      <div className="pilha">
        {estado.estado === 'pronto' ? (
          <p>
            <Etiqueta papel="pronto" icone="ok">
              Pronta para falar
            </Etiqueta>
          </p>
        ) : estado.estado === 'baixando' ? (
          <p className="discreto pequeno" role="status">
            <span className="girando pequeno" aria-hidden="true" /> Baixando{' '}
            {estado.total ? Math.floor((estado.feitos / estado.total) * 100) : 0}%
          </p>
        ) : (
          <>
            {estado.estado === 'erro' && <p className="erro-texto pequeno">{estado.motivo}</p>}
            {pode ? (
              <Botao tipo="principal" pequeno icone="download" onClick={() => tenta(() => fala.baixa(ws))}>
                {estado.estado === 'erro' ? 'Tentar de novo' : 'Baixar a voz falada'}
              </Botao>
            ) : (
              <p className="discreto pequeno">Peça a quem cuida das chaves de IA para baixar a voz falada.</p>
            )}
          </>
        )}
        {estado.estado === 'pronto' && (
          <>
            <Escolha
              rotulo="Voz"
              valor={String(pref.voz)}
              opcoes={Array.from({ length: VOZES_DA_FALA }, (_, i) => ({
                valor: String(i),
                rotulo: `Voz ${i + 1}`,
              }))}
              muda={(v) => pref.setVoz(Number(v))}
            />
            <Segmentado
              rotulo="Velocidade"
              valor={pref.velocidade}
              opcoes={VELOCIDADES.map((v) => ({ valor: v, texto: `${v.replace('.', ',')}×` }))}
              muda={pref.setVelocidade}
            />
            <span className="linha">
              <Botao pequeno disabled={tocando} onClick={ouve}>
                <Icone nome="som" tamanho={14} /> {tocando ? 'Falando…' : 'Ouvir'}
              </Botao>
              {pode && (
                <Botao pequeno tipo="fantasma" onClick={() => tenta(() => fala.apaga(ws))}>
                  Apagar
                </Botao>
              )}
            </span>
          </>
        )}
      </div>
    </section>
  )
}
