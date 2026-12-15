import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { VERSAO_PROTOCOLO } from '@broto/tipos'

export interface OpcoesAtualiza {
  servidor: string
  /** o arquivo do programa que está rodando (o maquina.js baixado); sem ele, não há o que trocar */
  arquivo: string
  /** troca o processo pelo programa novo */
  reinicia: () => void
  log?: (msg: string) => void
  busca?: typeof fetch
}

/** só https ou http em loopback: em http aberto o programa poderia ser trocado no caminho */
export function destinoSeguro(servidor: string): boolean {
  try {
    const u = new URL(servidor)
    if (u.protocol === 'https:') return true
    if (u.protocol !== 'http:') return false
    return ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname) || u.hostname.endsWith('.localhost')
  } catch {
    return false
  }
}

const sha = (t: string | Uint8Array) => createHash('sha256').update(t).digest('hex')

/**
 * Confere se o servidor tem um programa diferente do que roda aqui e, se tiver, baixa, confere o
 * hash anunciado, troca o arquivo de uma vez e reinicia (#466). Nunca derruba a máquina: qualquer
 * falha deixa o programa de antes. Devolve o que fez.
 */
export async function atualizaPrograma(
  op: OpcoesAtualiza,
): Promise<'igual' | 'atualizou' | 'ignorou' | 'falhou'> {
  const log = op.log ?? (() => {})
  const busca = op.busca ?? fetch
  const base = op.servidor.replace(/\/$/, '')
  if (!destinoSeguro(base)) return 'ignorou'
  try {
    if (!existsSync(op.arquivo)) return 'ignorou'
    confirmaInicio(op.arquivo)
    const meu = sha(readFileSync(op.arquivo))
    const r = await busca(`${base}/api/maquina/programa.json`, {
      signal: AbortSignal.timeout(10_000),
      redirect: 'error',
    })
    if (!r.ok) return 'ignorou'
    const m = (await r.json()) as { protocolo?: number; sha256?: string }
    if (typeof m.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(m.sha256)) return 'ignorou'
    if (m.sha256 === meu) return 'igual'
    // nunca volta para um protocolo mais velho que o desta máquina
    if (typeof m.protocolo !== 'number' || m.protocolo < VERSAO_PROTOCOLO) return 'ignorou'
    // já tentou esse mesmo e continua diferente: não entra em laço de reinícios
    const marca = `${op.arquivo}.tentado`
    if (existsSync(marca) && readFileSync(marca, 'utf8').trim() === m.sha256) return 'ignorou'
    const p = await busca(`${base}/api/maquina/programa.js`, {
      signal: AbortSignal.timeout(60_000),
      redirect: 'error',
    })
    if (!p.ok) return 'falhou'
    const novo = new Uint8Array(await p.arrayBuffer())
    if (sha(novo) !== m.sha256) {
      log('programa novo não bate com o hash anunciado; mantendo o atual')
      return 'falhou'
    }
    writeFileSync(marca, m.sha256)
    // guarda o de antes por cópia e troca com um único rename: uma queda no meio nunca deixa a
    // máquina sem o arquivo do programa
    copyFileSync(op.arquivo, `${op.arquivo}.anterior`)
    writeFileSync(`${op.arquivo}.novo`, novo)
    writeFileSync(`${op.arquivo}.prova`, 'trocado')
    renameSync(`${op.arquivo}.novo`, op.arquivo)
    log(`programa atualizado (${m.sha256.slice(0, 8)}); reiniciando`)
    op.reinicia()
    return 'atualizou'
  } catch (e) {
    log(`não deu para atualizar: ${(e as Error).message}`)
    return 'falhou'
  }
}

/**
 * O programa novo está em prova até a máquina conseguir ligar no servidor. Se ele travar antes
 * disso e o serviço o subir de novo (systemd com Restart=always), a segunda subida em prova
 * devolve o .anterior no lugar, para não ficar em laço. Chame antes de ligar. Devolve true se
 * restaurou (quem chamou deve reiniciar).
 */
export function restauraSeTravou(arquivo: string, log: (msg: string) => void = () => {}): boolean {
  const prova = `${arquivo}.prova`
  try {
    if (!existsSync(prova)) return false
    if (readFileSync(prova, 'utf8').trim() === 'trocado') {
      writeFileSync(prova, 'iniciado')
      return false
    }
    const anterior = `${arquivo}.anterior`
    if (!existsSync(anterior)) {
      rmSync(prova, { force: true })
      return false
    }
    // o .tentado fica: o programa que travou não é baixado de novo
    copyFileSync(anterior, `${arquivo}.novo`)
    renameSync(`${arquivo}.novo`, arquivo)
    rmSync(prova, { force: true })
    log('o programa novo não ligou; voltei para o anterior')
    return true
  } catch (e) {
    log(`não deu para restaurar: ${(e as Error).message}`)
    return false
  }
}

/** o programa em prova ligou no servidor: deixa de ser provisório */
export function confirmaInicio(arquivo: string): void {
  try {
    rmSync(`${arquivo}.prova`, { force: true })
  } catch {}
}
