import type { Aviso } from '@broto/tipos'

/** O pedaço do EventSource que o tempo real usa: o navegador e a demonstração cumprem. */
export interface Fonte {
  readyState: number
  onerror: ((e: Event) => void) | null
  addEventListener(tipo: string, f: (e: MessageEvent) => void): void
  close(): void
}

/** Por que a web precisa reler o que está na tela: o motivo do servidor ou a fonte reaberta à mão. */
export type MotivoRecarga = 'fora-da-janela' | 'desconhecido' | 'outro-servidor' | 'reaberta'

export interface DepsTempoReal {
  abre: (url: string) => Fonte
  aviso: (a: Aviso) => void
  conexao: (c: 'ligada' | 'caiu') => void
  recarga: (motivo: MotivoRecarga) => void
  espera?: (f: () => void, ms: number) => ReturnType<typeof setTimeout>
  cancela?: (t: ReturnType<typeof setTimeout>) => void
}

const FECHADA = 2
const MOTIVOS = new Set<MotivoRecarga>(['fora-da-janela', 'desconhecido', 'outro-servidor'])

/** Espera antes de reabrir a fonte que o navegador desistiu: 1 s, 2 s, 4 s… até 30 s. */
export const esperaReabrir = (tentativa: number) => Math.min(30_000, 1000 * 2 ** Math.max(0, tentativa))

/**
 * O tempo real de um workspace. Numa queda comum o navegador reconecta sozinho com o
 * Last-Event-ID e o servidor reenvia o que faltou, então nada é relido. Quando o servidor manda
 * `recarregue`, ou quando o navegador desiste (fecha a fonte, como num 502 durante a atualização) e
 * ela é reaberta à mão sem o último id, a tela relê o que mostra.
 */
export class TempoReal {
  private fonte: Fonte | null = null
  private relogio: ReturnType<typeof setTimeout> | undefined
  private tentativa = 0
  private jaAbriu = false
  private reaberta = false
  private fechado = false

  constructor(
    private readonly url: string,
    private readonly deps: DepsTempoReal,
  ) {}

  liga() {
    this.fechado = false
    this.conecta()
  }

  fecha() {
    this.fechado = true
    if (this.relogio !== undefined) (this.deps.cancela ?? clearTimeout)(this.relogio)
    this.relogio = undefined
    this.fonte?.close()
    this.fonte = null
  }

  private conecta() {
    const f = this.deps.abre(this.url)
    this.fonte = f
    f.addEventListener('aviso', (ev) => {
      if (this.fonte !== f) return
      let a: Aviso
      try {
        a = JSON.parse(ev.data) as Aviso
      } catch {
        return
      }
      this.deps.aviso(a)
    })
    f.addEventListener('pronto', () => {
      if (this.fonte !== f) return
      this.tentativa = 0
      this.deps.conexao('ligada')
      // primeira vez nesta fonte depois de reabrir à mão: o servidor não sabe de onde parei
      if (this.reaberta) {
        this.reaberta = false
        this.deps.recarga('reaberta')
      }
      this.jaAbriu = true
    })
    f.addEventListener('recarregue', (ev) => {
      if (this.fonte !== f) return
      let motivo: MotivoRecarga = 'desconhecido'
      try {
        const m = (JSON.parse(ev.data) as { motivo?: unknown }).motivo
        if (MOTIVOS.has(m as MotivoRecarga)) motivo = m as MotivoRecarga
      } catch {}
      // a fonte reaberta já ia reler: uma recarga só
      this.reaberta = false
      this.deps.recarga(motivo)
    })
    f.onerror = () => {
      if (this.fonte !== f || this.fechado) return
      this.deps.conexao('caiu')
      // ainda tentando: o navegador reconecta sozinho e manda o Last-Event-ID
      if (f.readyState !== FECHADA) return
      f.close()
      this.fonte = null
      if (this.jaAbriu) this.reaberta = true
      const ms = esperaReabrir(this.tentativa++)
      this.relogio = (this.deps.espera ?? setTimeout)(() => {
        this.relogio = undefined
        if (!this.fechado) this.conecta()
      }, ms)
    }
  }
}
