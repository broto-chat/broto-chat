#!/usr/bin/env bun
// Confere se o app acompanha o repositório do mascote (enrick-dev/broto-chat-mascot):
//  1. os ids de cor, chapéu e expressão são os do mascote;
//  2. o apps/web/public/broto-pet.js é o que o mascote gera hoje (build reproduzível, mesmo hash);
//  3. o motor copiado em packages/mascote (o Broto do app de celular) é igual ao do mascote.
// Uso: bun scripts/confere-mascote.ts [pasta do mascote] [--sem-build]
//   sem pasta, usa MASCOT_DIR ou clona o repositório (precisa de rede e de pnpm).
// Não entra no ci:local: depende de rede e de outro repositório. Roda na rotina semanal e sob demanda.
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CHAPEUS_BROTO, CORES_BROTO, EXPRESSOES_BROTO } from '../packages/tipos/src/aparencia'
import { gestosDoMapa } from '../packages/tipos/src/brotoVivo'
import { CORES_AGENTE_NOTCH } from '../packages/tipos/src/notch'
import { difMotor } from './traz-mascote'

export interface IdsMascote {
  cores: string[]
  chapeus: string[]
  expressoes: string[]
  gestos: string[]
}

/** Lê os ids do mascote: cores e expressões do guia (tokens.json), chapéus e cores de chapéu do motor. */
export function lerIdsMascote(pasta: string): IdsMascote {
  const tokens = JSON.parse(readFileSync(join(pasta, 'public/broto/tokens.json'), 'utf8')) as {
    cores: { id: string }[]
    expressoes: { id: string }[]
  }
  const acess = readFileSync(join(pasta, 'src/motor/acessorios.ts'), 'utf8')
  const lista = (re: RegExp) =>
    [...(re.exec(acess)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1] as string)
  const reacoes = readFileSync(join(pasta, 'src/motor/reacoes.ts'), 'utf8')
  const catalogo = reacoes.slice(reacoes.indexOf('export const REACOES'))
  return {
    cores: tokens.cores.map((c) => c.id),
    expressoes: tokens.expressoes.map((e) => e.id),
    chapeus: lista(/type AcessorioId =([^\n]+)/),
    gestos: [...catalogo.matchAll(/^ {4}id: '([^']+)'/gm)].map((m) => m[1] as string),
  }
}

const dif = (nome: string, app: readonly string[], mascote: readonly string[]): string[] => {
  const falta = mascote.filter((x) => !app.includes(x))
  const sobra = app.filter((x) => !mascote.includes(x))
  return [
    ...(falta.length ? [`${nome}: faltam no app: ${falta.join(', ')}`] : []),
    ...(sobra.length ? [`${nome}: no app e não no mascote: ${sobra.join(', ')}`] : []),
  ]
}

function difSubconjunto(nome: string, app: readonly string[], mascote: readonly string[]): string[] {
  const sobra = app.filter((x) => !mascote.includes(x))
  return sobra.length ? [`${nome}: no app e não no mascote: ${sobra.join(', ')}`] : []
}

/** Diferenças entre os ids do app e os do mascote (lista vazia = iguais). Chapéus: o app oferece só nenhum, natal e bruxa (regra do Enrick, #917); basta serem ids do mascote. */
export function comparaIds(m: IdsMascote): string[] {
  return [
    ...dif('cores (CORES_BROTO)', CORES_BROTO, m.cores),
    ...dif('cores do notch (CORES_AGENTE_NOTCH)', CORES_AGENTE_NOTCH, m.cores),
    ...difSubconjunto('chapéus (CHAPEUS_BROTO)', CHAPEUS_BROTO, m.chapeus),
    ...dif('expressões (EXPRESSOES_BROTO)', EXPRESSOES_BROTO, m.expressoes),
    ...difSubconjunto('gestos do Broto vivo (GESTOS_VIVO)', gestosDoMapa(), m.gestos),
  ]
}

const sha = (f: string) => createHash('sha256').update(readFileSync(f)).digest('hex')

function pastaDoMascote(arg?: string): string {
  const dada = arg ?? process.env.MASCOT_DIR
  if (dada) return dada
  const tmp = mkdtempSync(join(tmpdir(), 'mascot-'))
  const r = Bun.spawnSync([
    'git',
    'clone',
    '--depth',
    '1',
    'https://github.com/enrick-dev/broto-chat-mascot',
    tmp,
  ])
  if (r.exitCode !== 0) throw new Error('não consegui clonar o mascote (sem rede?)')
  return tmp
}

if (import.meta.main) {
  const args = process.argv.slice(2).filter((a) => !a.startsWith('--'))
  const semBuild = process.argv.includes('--sem-build')
  const pasta = pastaDoMascote(args[0])
  const erros = comparaIds(lerIdsMascote(pasta))
  for (const d of difMotor(pasta))
    erros.push(`motor do celular: ${d} (rode bun scripts/traz-mascote.ts ${pasta})`)
  if (!semBuild) {
    const sh = (cmd: string[]) =>
      Bun.spawnSync(cmd, { cwd: pasta, stdout: 'inherit', stderr: 'inherit' }).exitCode
    if (!existsSync(join(pasta, 'node_modules')) && sh(['pnpm', 'install', '--frozen-lockfile']) !== 0)
      throw new Error('pnpm install falhou no mascote')
    if (sh(['pnpm', 'exec', 'vite', 'build', '-c', 'vite.embed.config.ts']) !== 0)
      throw new Error('build do mascote falhou')
    const gerado = join(pasta, 'dist/broto/broto-pet.js')
    if (sha(gerado) !== sha('apps/web/public/broto-pet.js'))
      erros.push('broto-pet.js desatualizado: copie dist/broto/broto-pet.js do mascote para apps/web/public/')
  }
  if (erros.length) {
    console.error(`Mascote fora de sincronia:\n- ${erros.join('\n- ')}`)
    process.exit(1)
  }
  console.log('Mascote em sincronia: ids, broto-pet.js e motor iguais ao do repositório do mascote.')
}
