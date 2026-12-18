import { existsSync } from 'node:fs'
import { join } from 'node:path'

export const pastaDoCodex = (dataDir: string) => join(dataDir, 'ferramentas', 'codex')

export const binDoCodexInstalado = (dataDir: string) =>
  join(pastaDoCodex(dataDir), process.platform === 'win32' ? 'codex.cmd' : join('bin', 'codex'))

export function binDoCodex(o: { CODEX_BIN: string; DATA_DIR: string }): string {
  if (o.CODEX_BIN !== 'codex' || Bun.which('codex')) return o.CODEX_BIN
  const instalado = binDoCodexInstalado(o.DATA_DIR)
  return existsSync(instalado) ? instalado : o.CODEX_BIN
}

export function codexInstalado(o: { CODEX_BIN: string; DATA_DIR: string }): boolean {
  const bin = binDoCodex(o)
  return bin.includes('/') || bin.includes('\\') ? existsSync(bin) : Boolean(Bun.which(bin))
}
