import { useRef, useState } from 'react'
import { useSoltaMicrofoneAoSair } from '../ganchos/microfone'
import { marcaMicrofone } from './microfoneEmUso'

/** Até 10 minutos por mensagem de voz (ADR 0077); passou, a gravação para sozinha. */
export const LIMITE_VOZ_MS = 10 * 60_000

/** O tipo de áudio que este navegador grava: Opus em WebM (Chrome, Firefox) ou MP4 (Safari). */
export function tipoDeGravacao(suporta: (t: string) => boolean): string {
  for (const t of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'])
    if (suporta(t)) return t
  return ''
}

/** m:ss de uma duração em milissegundos. */
export const relogio = (ms: number) => {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Grava do microfone; `para` devolve o áudio e quanto durou. */
export function useGravador() {
  const [gravando, setGravando] = useState(false)
  const [decorrido, setDecorrido] = useState(0)
  const rec = useRef<{
    mr: MediaRecorder
    pedacos: Blob[]
    inicio: number
    stream: MediaStream
    solta: () => void
  } | null>(null)
  const relogioRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const limpa = () => {
    if (relogioRef.current) clearInterval(relogioRef.current)
    relogioRef.current = null
    for (const t of rec.current?.stream.getTracks() ?? []) t.stop()
    rec.current?.solta()
    rec.current = null
    setGravando(false)
    setDecorrido(0)
  }
  // ao sair da tela, solta o microfone (só os refs: nada de estado depois de desmontar)
  useSoltaMicrofoneAoSair(() => {
    if (relogioRef.current) clearInterval(relogioRef.current)
    for (const t of rec.current?.stream.getTracks() ?? []) t.stop()
    rec.current?.solta()
  })

  /** começa a gravar; passou do limite, a gravação para sozinha e `para` devolve o que gravou */
  const comeca = async (limiteMs = LIMITE_VOZ_MS) => {
    if (rec.current) return
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia)
      throw new Error('Este navegador não grava áudio.')
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => {
      throw new Error('Sem acesso ao microfone. Libere nas permissões do navegador.')
    })
    const tipo = tipoDeGravacao((t) => MediaRecorder.isTypeSupported(t))
    const mr = new MediaRecorder(stream, tipo ? { mimeType: tipo } : undefined)
    const pedacos: Blob[] = []
    mr.ondataavailable = (e) => e.data.size && pedacos.push(e.data)
    mr.start(250)
    rec.current = { mr, pedacos, inicio: Date.now(), stream, solta: marcaMicrofone() }
    setGravando(true)
    relogioRef.current = setInterval(() => {
      const d = Date.now() - (rec.current?.inicio ?? Date.now())
      setDecorrido(d)
      if (d >= limiteMs && rec.current?.mr.state === 'recording') rec.current.mr.stop()
    }, 200)
  }

  const para = (): Promise<{ audio: Blob; duracaoMs: number } | null> =>
    new Promise((ok) => {
      const r = rec.current
      if (!r) return ok(null)
      const fim = () => {
        const duracaoMs = Date.now() - r.inicio
        const audio = new Blob(r.pedacos, { type: r.mr.mimeType || 'audio/webm' })
        limpa()
        ok(audio.size ? { audio, duracaoMs } : null)
      }
      if (r.mr.state === 'inactive') fim()
      else {
        r.mr.onstop = fim
        r.mr.stop()
      }
    })

  const cancela = () => {
    const r = rec.current
    if (r && r.mr.state !== 'inactive') {
      r.mr.onstop = null
      r.mr.stop()
    }
    limpa()
  }

  return { gravando, decorrido, comeca, para, cancela }
}
