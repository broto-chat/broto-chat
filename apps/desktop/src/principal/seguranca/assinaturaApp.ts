import { execFile } from 'node:child_process'

export const TEAM_ID_BROTO = ''

export interface Saida {
  codigo: number
  texto: string
}
export type Executor = (cmd: string, args: string[]) => Promise<Saida>

export const executa: Executor = (cmd, args) =>
  new Promise((ok) =>
    execFile(cmd, args, { timeout: 120_000 }, (e, saida, erro) =>
      ok({ codigo: e ? (typeof e.code === 'number' ? e.code : 1) : 0, texto: `${saida}${erro}` }),
    ),
  )

export async function teamIdDe(app: string, exec: Executor = executa): Promise<string | null> {
  const r = await exec('codesign', ['-dv', '--verbose=2', app])
  if (r.codigo !== 0) return null
  const id = /^TeamIdentifier=(.+)$/m.exec(r.texto)?.[1]?.trim()
  return id && id !== 'not set' && /^[A-Z0-9]{10}$/.test(id) ? id : null
}

export const requisitoDoTime = (teamId: string) =>
  '=anchor apple generic' +
  ' and certificate 1[field.1.2.840.113635.100.6.2.6] exists' +
  ' and certificate leaf[field.1.2.840.113635.100.6.1.13] exists' +
  ` and certificate leaf[subject.OU] = "${teamId}"`

export class AssinaturaRecusada extends Error {}

export async function confereAssinatura(
  novo: string,
  atual: string,
  { exec = executa, teamFixo = TEAM_ID_BROTO }: { exec?: Executor; teamFixo?: string } = {},
): Promise<{ teamId: string | null }> {
  const verifica = await exec('codesign', ['--verify', '--deep', '--strict', novo])
  if (verifica.codigo !== 0) throw new AssinaturaRecusada('a assinatura do app baixado não confere')

  const teamAtual = await teamIdDe(atual, exec)
  const teamNovo = await teamIdDe(novo, exec)
  if (!teamNovo) {
    if (teamAtual)
      throw new AssinaturaRecusada('o app baixado não tem a assinatura da Apple que este app tem')
    return { teamId: null }
  }

  const esperado = teamAtual ?? teamFixo
  if (!esperado || teamNovo !== esperado)
    throw new AssinaturaRecusada('o app baixado foi assinado por outro desenvolvedor')
  const requisito = await exec('codesign', [
    '--verify',
    '--deep',
    '--strict',
    '-R',
    requisitoDoTime(esperado),
    novo,
  ])
  if (requisito.codigo !== 0)
    throw new AssinaturaRecusada('o app baixado não tem a assinatura da Apple do broto.chat')
  const gatekeeper = await exec('spctl', ['--assess', '--type', 'execute', novo])
  if (gatekeeper.codigo !== 0) throw new AssinaturaRecusada('o app baixado não foi notarizado pela Apple')
  return { teamId: teamNovo }
}
