import { describe, expect, test } from 'bun:test'
import type { ChildProcessWithoutNullStreams } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { leLinhaSom, SomDoSistema } from './somDoSistema'

describe('leLinhaSom', () => {
  test('estado e áudio', () => {
    expect(leLinhaSom('{"tipo":"estado","estado":"religando","fone":true,"motivo":"a saída mudou"}')).toEqual(
      {
        tipo: 'estado',
        estado: 'religando',
        fone: true,
        motivo: 'a saída mudou',
      },
    )
    const pcm = Buffer.from([1, 0, 2, 0])
    const a = leLinhaSom(`{"tipo":"audio","ms":120,"pcm":"${pcm.toString('base64')}"}`)
    expect(a?.tipo === 'audio' && [a.ms, [...a.pcm]]).toEqual([120, [1, 0, 2, 0]])
  })

  test('o que não se entende vira null', () => {
    expect(leLinhaSom('lixo')).toBeNull()
    expect(leLinhaSom('{"tipo":"estado","estado":"apagado"}')).toBeNull()
    // PCM de 16 bits não tem número ímpar de bytes
    expect(leLinhaSom(`{"tipo":"audio","ms":0,"pcm":"${Buffer.from([1]).toString('base64')}"}`)).toBeNull()
  })
})

function procFalso() {
  const stdout = new PassThrough()
  const p = new EventEmitter() as unknown as ChildProcessWithoutNullStreams & {
    escrito: string[]
    saida: PassThrough
  }
  const stdin = new PassThrough()
  const escrito: string[] = []
  stdin.on('data', (d) => escrito.push(String(d)))
  Object.assign(p, { stdin, stdout, saida: stdout, stderr: new PassThrough(), escrito, kill: () => true })
  return p
}

test('liga, repassa linhas partidas, e avisa quando o ajudante sai no meio', async () => {
  const p = procFalso()
  const estados: string[] = []
  const audios: number[] = []
  const som = new SomDoSistema({
    liga: () => p,
    aoEstado: (e) => estados.push(e.estado),
    aoAudio: (ms) => audios.push(ms),
  })
  expect(som.comeca()).toBe(true)
  await Bun.sleep(1)
  expect(p.escrito.join('')).toContain('"comeca"')
  p.saida.write('{"tipo":"estado","estado":"ouv')
  p.saida.write('indo","fone":false}\n{"tipo":"audio","ms":40,"pcm":"AAA="}\n')
  await Bun.sleep(1)
  expect(estados).toEqual(['ouvindo'])
  expect(audios).toEqual([40])
  p.emit('exit', 0)
  expect(estados).toEqual(['ouvindo', 'indisponivel'])
  expect(som.ligado).toBe(false)
})

test('sem ajudante, não liga', () => {
  const som = new SomDoSistema({ liga: () => null, aoEstado: () => {}, aoAudio: () => {} })
  expect(som.comeca()).toBe(false)
})
