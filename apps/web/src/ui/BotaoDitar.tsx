import { LIMITE_DITADO_MS } from '@broto/tipos'
import { type RefObject, useRef, useState } from 'react'
import { api } from '../api'
import { avisa } from './Avisos'
import { BotaoIcone } from './base'
import { insereDitado, paraWav } from './ditado'
import { relogio, useGravador } from './gravador'

/** Por que a fala ainda não vira texto neste espaço; null quando dá para ditar. */
export async function motivoSemVoz(ws: string): Promise<string | null> {
  const v = await api.voz(ws).catch(() => null)
  // sem resposta, tenta assim mesmo: o erro de verdade vem do ditado
  if (!v || v.transcreve) return null
  const baixando = v.locais.find((x) => x.situacao.estado === 'baixando')?.situacao
  return baixando?.estado === 'baixando'
    ? `O modelo de voz ainda está baixando (${Math.floor((100 * baixando.feitos) / Math.max(1, baixando.total))}%).`
    : 'A voz ainda não vira texto aqui. Escolha um motor em Ajustes › IA e uso › Voz.'
}

/** O que foi dito numa gravação; vazio quando passa do limite do ditado. */
export async function ouve(ws: string, audio: Blob, duracaoMs: number): Promise<string> {
  return duracaoMs <= LIMITE_DITADO_MS ? api.dita(ws, await paraWav(audio)) : ''
}

type Campo = HTMLTextAreaElement | HTMLInputElement

export const SEM_SOM = 'O microfone não mandou som. Confira se ele está ligado e liberado.'

/**
 * Microfone de um campo simples: toca para ouvir, toca de novo para o texto entrar onde estava o
 * cursor. O campo da conversa tem o dele, com a mensagem de voz junto.
 */
export function BotaoDitar({
  ws,
  campo,
  texto,
  muda,
}: {
  ws: string
  campo: RefObject<Campo | null>
  texto: string
  muda: (t: string) => void
}) {
  const gravador = useGravador()
  const [transcrevendo, setTranscrevendo] = useState(false)
  const selecao = useRef<[number, number] | null>(null)
  const erro = (m: string) => avisa(m, { erro: true })

  const comeca = async () => {
    const motivo = await motivoSemVoz(ws)
    if (motivo) return erro(motivo)
    const el = campo.current
    selecao.current = el ? [el.selectionStart ?? texto.length, el.selectionEnd ?? texto.length] : null
    await gravador.comeca(LIMITE_DITADO_MS).catch((e) => erro((e as Error).message))
  }
  const termina = async () => {
    const g = await gravador.para()
    // gravando, nada de volta quer dizer que o microfone não mandou som
    if (!g) return erro(SEM_SOM)
    if (g.duracaoMs < 700) return erro('Áudio curto demais. Fale de novo.')
    setTranscrevendo(true)
    try {
      const dito = await ouve(ws, g.audio, g.duracaoMs)
      if (!dito.trim()) return erro('Não deu para entender. Fale de novo, mais perto do microfone.')
      const [inicio, fim] = selecao.current ?? [texto.length, texto.length]
      const r = insereDitado(texto, dito, inicio, fim)
      muda(r.texto)
      requestAnimationFrame(() => {
        campo.current?.focus()
        campo.current?.setSelectionRange(r.cursor, r.cursor)
      })
    } catch (e) {
      erro((e as Error).message)
    } finally {
      setTranscrevendo(false)
    }
  }

  if (transcrevendo)
    return (
      <span className="botao-icone" role="status" aria-label="Transcrevendo">
        <span className="girando pequeno" aria-hidden="true" />
      </span>
    )
  if (gravador.gravando)
    return (
      <>
        <button
          type="button"
          className="botao botao-secundario botao-p"
          aria-label={`Ouvindo ${relogio(gravador.decorrido)}. Terminar e transcrever`}
          title="Terminar e transcrever"
          onClick={termina}
        >
          <span className="ponto-gravando" aria-hidden="true" />
          {relogio(gravador.decorrido)}
        </button>
        <BotaoIcone icone="x" rotulo="Cancelar o ditado" onClick={gravador.cancela} />
      </>
    )
  return <BotaoIcone icone="mic" rotulo="Ditar" onClick={comeca} />
}
