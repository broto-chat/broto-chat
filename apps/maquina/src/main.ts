#!/usr/bin/env bun
import { spawn } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { redige } from '@broto/tipos'
import { restauraSeTravou } from './atualiza'
import { conectaMaquina } from './conecta'

/**
 * A máquina do broto.chat: liga este computador (ou VPS, ou contêiner) a um servidor do
 * broto.chat para os agentes trabalharem nele.
 *
 *   bunx @broto/maquina --servidor https://meu.broto.chat --token <token>
 *   bunx @broto/maquina ... --computador   (a tela e o mouse de verdade deste computador)
 *
 * Também lê BROTO_SERVIDOR, BROTO_TOKEN e BROTO_RAIZ do ambiente.
 */
const { values } = parseArgs({
  options: {
    servidor: { type: 'string' },
    token: { type: 'string' },
    raiz: { type: 'string' },
    computador: { type: 'boolean' },
  },
})
const servidor = values.servidor ?? process.env.BROTO_SERVIDOR
const token = values.token ?? process.env.BROTO_TOKEN
if (!servidor || !token) {
  console.error('uso: broto-maquina --servidor <endereço> --token <token>')
  process.exit(1)
}
const raiz = values.raiz ?? process.env.BROTO_RAIZ ?? join(homedir(), '.broto-maquina')
// no modo computador, o app que ligou esta máquina lê as linhas "@uso" para mostrar quem está usando
const reinicia = () => {
  // sob o systemd, sair basta (Restart=always); fora dele, sobe o novo e sai
  if (!process.env.INVOCATION_ID)
    spawn(process.argv[0] ?? 'bun', process.argv.slice(1), {
      detached: true,
      stdio: 'inherit',
    }).unref()
  process.exit(0)
}
if (
  process.argv[1]?.endsWith('maquina.js') &&
  restauraSeTravou(process.argv[1], (s) => console.log(`[broto-maquina] ${redige(s)}`))
)
  reinicia()
const m = conectaMaquina({
  servidor,
  token,
  raiz,
  computador: Boolean(values.computador),
  usa: (agente, acao) => console.log(`@uso ${JSON.stringify({ agente, acao, em: Date.now() })}`),
  // só o programa baixado do servidor (maquina.js) se atualiza; rodando do código-fonte, não
  atualiza: process.argv[1]?.endsWith('maquina.js')
    ? {
        arquivo: process.argv[1],
        reinicia: () => {
          m.para()
          reinicia()
        },
      }
    : undefined,
  log: (s) => console.log(`[broto-maquina] ${redige(s)}`),
})
const sai = () => {
  m.para()
  process.exit(0)
}
process.on('SIGINT', sai)
process.on('SIGTERM', sai)
