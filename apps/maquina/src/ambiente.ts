/**
 * O ambiente dos comandos do agente na máquina (ADR 0082): a pasta dele como HOME, com o que ele
 * instala para si (npm -g, pip --user, bun) no PATH, e o que a máquina já tem, contado ao servidor
 * para o agente saber o que pode usar sem tentar às cegas.
 */
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { ambienteSeguro } from '@broto/tipos'

export function ambienteDoAgente(o: {
  pasta: string
  /** o computador da pessoa: o HOME e o PATH continuam os dela */
  computador: boolean
  display: number | null
  extra?: Record<string, string> | undefined
}): Record<string, string> {
  const base = ambienteSeguro(process.env) as Record<string, string>
  const proprio: Record<string, string> = {}
  if (!o.computador) {
    const globais = join(o.pasta, '.npm-global')
    proprio.HOME = o.pasta
    // npm i -g sem root: os pacotes globais de cada agente ficam na pasta dele
    proprio.NPM_CONFIG_PREFIX = globais
    proprio.PATH = [
      join(globais, 'bin'),
      join(o.pasta, '.local', 'bin'),
      join(o.pasta, '.bun', 'bin'),
      // o que o time instalou uma vez só, na pasta compartilhada deste computador
      join(o.pasta, 'compartilhada', '.ferramentas', 'bin'),
      base.PATH,
    ]
      .filter(Boolean)
      .join(':')
    // pnpm e yarn pelo corepack sem a pergunta de download, que travaria o comando
    proprio.COREPACK_ENABLE_DOWNLOAD_PROMPT = '0'
  }
  return {
    ...base,
    ...proprio,
    ...(o.display !== null ? { DISPLAY: `:${o.display}` } : {}),
    ...(o.extra ?? {}),
  }
}

const versao = (cmd: string, args: string[], padrao: RegExp) => {
  try {
    const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 3000 })
    if (r.status !== 0) return null
    return padrao.exec(`${r.stdout}${r.stderr}`)?.[1] ?? ''
  } catch {
    return null
  }
}

/** O que esta máquina já tem para o agente, como "node 22.11", "pnpm", "sudo apt". */
export function programasInstalados(): string[] {
  if (process.platform === 'win32') return []
  const achados: string[] = []
  const tem = (n: string) => Boolean(Bun.which(n))
  const node = tem('node') ? versao('node', ['--version'], /v?(\d+\.\d+)/) : null
  if (node !== null) achados.push(node ? `node ${node}` : 'node')
  for (const n of ['npm', 'pnpm', 'yarn', 'bun']) if (tem(n)) achados.push(n)
  const py = tem('python3') ? versao('python3', ['--version'], /(\d+\.\d+)/) : null
  if (py !== null) achados.push(py ? `python3 ${py}` : 'python3')
  if (tem('pip3') || tem('pip')) achados.push('pip')
  for (const n of ['git', 'gcc', 'make', 'docker', 'go', 'cargo', 'java', 'brew']) if (tem(n)) achados.push(n)
  // o agente instala pacotes do sistema: como root direto, ou com sudo sem senha
  if (tem('apt-get')) {
    if (process.getuid?.() === 0) achados.push('apt (root)')
    else if (tem('sudo') && spawnSync('sudo', ['-n', 'true'], { timeout: 3000 }).status === 0)
      achados.push('sudo apt')
  }
  return achados
}
