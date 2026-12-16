/**
 * Freio de carga da máquina. Catorze agentes dividindo um computador instalavam, montavam e
 * rodavam a suíte inteira ao mesmo tempo (até 51 comandos por minuto): o disco encheu e a máquina
 * caiu 44 vezes num dia (broto.chat, 16/12/2026). Comando pesado entra numa fila por máquina, com
 * poucas vagas; o resto roda como sempre.
 */

/** Instalar, montar, testar, clonar: o que pesa em disco e processador. Servidor de dev não entra. */
const PESADO =
  /\b(?:npm|pnpm|yarn|bun)\s+(?:i|install|ci|add)\b|\b(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?(?:test|build|typecheck|lint|verificar|tsc|app:\w+|prova|explorar)\b|\bbun\s+test\b|\bnpx\s+(?:tsc|jest|vitest|playwright|next\s+build)\b|\b(?:jest|vitest|playwright\s+test|tsc\b(?!\s+--version)|cargo\s+(?:build|test)|gradle\w*\s|xcodebuild|docker\s+build)|\bgit\s+clone\b|\bempacota\b/

export const ehPesado = (comando: string) => PESADO.test(comando)

/** Vagas por máquina para comandos pesados ao mesmo tempo. */
export const VAGAS_PESADAS = 2
/** Uma vaga presa (processo que caiu sem avisar) se solta sozinha depois disso. */
const VAGA_VENCE_MS = 45 * 60_000

interface Vaga {
  quem: string
  oQue: string
  desde: number
}

/** Quem está usando as vagas de cada máquina ("local" é o próprio servidor). */
export class FreioDeCarga {
  private readonly ocupadas = new Map<string, Map<string, Vaga>>()

  constructor(private readonly vagas = VAGAS_PESADAS) {}

  private daMaquina(chave: string, t = Date.now()) {
    let m = this.ocupadas.get(chave)
    if (!m) {
      m = new Map()
      this.ocupadas.set(chave, m)
    }
    for (const [id, v] of m) if (t - v.desde > VAGA_VENCE_MS) m.delete(id)
    return m
  }

  /** Ocupa uma vaga se houver; devolve false com a máquina cheia. */
  tenta(chave: string, id: string, quem: string, oQue: string) {
    const m = this.daMaquina(chave)
    if (m.has(id)) return true
    if (m.size >= this.vagas) return false
    m.set(id, { quem, oQue: oQue.slice(0, 60), desde: Date.now() })
    return true
  }

  /** A vaga reservada antes de o processo existir passa para o id dele. */
  troca(antigo: string, novo: string) {
    for (const m of this.ocupadas.values()) {
      const v = m.get(antigo)
      if (!v) continue
      m.delete(antigo)
      m.set(novo, v)
    }
  }

  libera(id: string) {
    for (const m of this.ocupadas.values()) m.delete(id)
  }

  /** Quem está nas vagas, para o agente saber por que espera. */
  quemUsa(chave: string) {
    return [...this.daMaquina(chave).values()].map((v) => `${v.quem} (${v.oQue})`)
  }

  /**
   * Espera uma vaga até `maxMs`. Devolve false se o tempo acabou ou a execução foi parada: o
   * comando não roda, e o agente lê quem estava usando a máquina.
   */
  async espera(
    chave: string,
    id: string,
    quem: string,
    oQue: string,
    o: { sinal?: AbortSignal | undefined; maxMs?: number; passoMs?: number } = {},
  ) {
    const fim = Date.now() + (o.maxMs ?? 10 * 60_000)
    while (!this.tenta(chave, id, quem, oQue)) {
      if (o.sinal?.aborted || Date.now() >= fim) return false
      await Bun.sleep(o.passoMs ?? 1000)
    }
    return true
  }
}

/** Um freio por servidor: os agentes dividem as mesmas máquinas. */
export const freio = new FreioDeCarga()

/** Abaixo disso, instalar ou montar enche o disco e derruba a máquina. */
export const DISCO_MINIMO_KB = 3 * 1024 * 1024

/**
 * Antes de um comando pesado, confere o disco na própria máquina (df funciona no Linux e no Mac):
 * com pouco espaço, para com a dica de como liberar, em vez de encher o disco no meio da montagem.
 */
export function comDiscoConferido(comando: string, minimoKb = DISCO_MINIMO_KB) {
  return (
    `livre=$(df -Pk . 2>/dev/null | awk 'NR==2{print $4}'); ` +
    `if [ -n "$livre" ] && [ "$livre" -lt ${minimoKb} ]; then ` +
    `echo "[broto] disco quase cheio: $((livre / 1024)) MB livres. Antes de instalar, montar ou testar, apague o que não usa: node_modules e build de cópias antigas, e as cópias que já viraram PR (remover_copia)." >&2; exit 75; fi\n` +
    comando
  )
}

/**
 * Pipeline com falha no meio volta com erro: sem isso, `bun install | tail` terminava com o código
 * do tail, e o agente lia "código 0" de uma instalação que nem rodou. Sh antigo sem pipefail segue
 * como antes.
 */
export const comPipefail = (comando: string) => `(set -o pipefail) 2>/dev/null && set -o pipefail\n${comando}`

/**
 * `git stash` é um só para todas as cópias do mesmo repositório: dois agentes guardando ao mesmo
 * tempo trocaram o trabalho um do outro. Guardar e tirar da gaveta comum fica barrado; listar,
 * mostrar e aplicar por SHA continuam, para recuperar.
 */
const STASH_COMUM =
  /\bgit\s+stash(?:\s+(?:push|save|pop|-u|--include-untracked|-k|--keep-index|-a|--all|-m)\b|\s*(?:$|[;&|)]))/m

export function stashBarrado(comando: string) {
  if (!STASH_COMUM.test(comando)) return null
  return (
    'git stash está barrado: a gaveta é a mesma para todas as cópias do repositório, e o trabalho de um agente ' +
    'já foi parar na cópia de outro. Para guardar mudanças de lado, faça um commit provisório no seu ramo ' +
    '(git add -A && git commit -m "wip"; depois git reset --soft HEAD~1). Para recuperar algo que já está na ' +
    'gaveta, use git stash list e git stash apply <sha>, conferindo que é seu.'
  )
}
