/**
 * O áudio dos trechos de reunião em disco: cada trecho chega, é guardado e só então vira texto.
 * Se o motor de voz falhar, o arquivo continua lá e o trecho é tentado de novo depois. Uma pasta
 * por reunião, dentro da pasta de dados; apagar a reunião (ou o tempo de guarda acabar) apaga a pasta.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** Só letras, números, - e _: o id nunca sai da pasta das reuniões. */
const seguro = (id: string) => {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new Error('id inválido')
  return id
}

export const pastaDaReuniao = (dataDir: string, reuniaoId: string) =>
  join(dataDir, 'reunioes', seguro(reuniaoId))

export function guardaAudio(dataDir: string, reuniaoId: string, id: string, bytes: Uint8Array) {
  const pasta = pastaDaReuniao(dataDir, reuniaoId)
  mkdirSync(pasta, { recursive: true, mode: 0o700 })
  writeFileSync(join(pasta, `${seguro(id)}.audio`), bytes, { mode: 0o600 })
}

export function leAudio(dataDir: string, reuniaoId: string, id: string): Uint8Array | null {
  const arquivo = join(pastaDaReuniao(dataDir, reuniaoId), `${seguro(id)}.audio`)
  return existsSync(arquivo) ? new Uint8Array(readFileSync(arquivo)) : null
}

export function apagaAudios(dataDir: string, reuniaoId: string) {
  rmSync(pastaDaReuniao(dataDir, reuniaoId), { recursive: true, force: true })
}
