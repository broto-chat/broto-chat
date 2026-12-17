import { expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apagaAudios, guardaAudio, leAudio } from './audiosDeReuniao'

test('guarda, lê e apaga o áudio de uma reunião; id que sairia da pasta é recusado', () => {
  const dir = mkdtempSync(join(tmpdir(), 'broto-audios-'))
  try {
    guardaAudio(dir, 'r1', 'a1', new Uint8Array([1, 2, 3]))
    expect([...(leAudio(dir, 'r1', 'a1') ?? [])]).toEqual([1, 2, 3])
    expect(leAudio(dir, 'r1', 'a2')).toBeNull()
    expect(() => guardaAudio(dir, '../fora', 'a1', new Uint8Array([1]))).toThrow()
    apagaAudios(dir, 'r1')
    expect(leAudio(dir, 'r1', 'a1')).toBeNull()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
