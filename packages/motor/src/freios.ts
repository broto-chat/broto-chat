/** Freios de autonomia (#534): teto de trabalhos por agente e alerta repetido que vira resumo. */

export interface PoliticaFreios {
  /** trabalhos iniciados por agente na janela (0 desliga) */
  tetoTrabalhos: number
  /** janela do teto, em ms */
  janelaTetoMs: number
  /** alertas da mesma origem dentro desta janela viram resumo (0 desliga) */
  janelaAlertaMs: number
}

export const FREIOS_PADRAO: PoliticaFreios = {
  tetoTrabalhos: 30,
  janelaTetoMs: 10 * 60_000,
  janelaAlertaMs: 60_000,
}

/** Teto de origens de alerta guardadas: títulos vêm do webhook público e não podem crescer sem fim. */
export const MAX_ALERTAS = 1000

/** Memória curta, por processo, do que cada agente iniciou e dos alertas já vistos. */
export class Freios {
  private readonly inicios = new Map<string, number[]>()
  private readonly alertas = new Map<string, { desde: number; suprimidos: number }>()
  private readonly avisosTeto = new Map<string, number>()

  constructor(private readonly p: PoliticaFreios = FREIOS_PADRAO) {}

  /** Quantos trabalhos o agente iniciou dentro da janela. */
  iniciados(agenteId: string, t: number): number {
    const vivos = (this.inicios.get(agenteId) ?? []).filter((x) => t - x < this.p.janelaTetoMs)
    this.inicios.set(agenteId, vivos)
    return vivos.length
  }

  /** Pede para iniciar um trabalho. Falso: bateu o teto (não conta). Verdadeiro: conta como iniciado. */
  podeIniciar(agenteId: string, t: number): boolean {
    if (this.p.tetoTrabalhos <= 0) return true
    if (this.iniciados(agenteId, t) >= this.p.tetoTrabalhos) return false
    this.inicios.get(agenteId)?.push(t)
    return true
  }

  /** Verdadeiro uma vez por janela e agente: quem avisa a pessoa do teto não repete o aviso. */
  deveAvisarTeto(agenteId: string, t: number): boolean {
    const antes = this.avisosTeto.get(agenteId)
    if (antes !== undefined && t - antes < this.p.janelaTetoMs) return false
    this.avisosTeto.set(agenteId, t)
    return true
  }

  /**
   * Alerta da mesma origem dentro da janela: devolve o total já resumido (>=1) e não deve virar
   * trabalho. Primeiro alerta (ou fora da janela): devolve 0 e abre a janela.
   */
  resumeAlerta(agenteId: string, origem: string, t: number): number {
    if (this.p.janelaAlertaMs <= 0) return 0
    const k = `${agenteId}|${origem}`
    const a = this.alertas.get(k)
    if (a && t - a.desde < this.p.janelaAlertaMs) {
      a.suprimidos++
      return a.suprimidos
    }
    this.alertas.delete(k)
    this.alertas.set(k, { desde: t, suprimidos: 0 })
    this.poda(t)
    return 0
  }

  /** Tira janelas vencidas e, se ainda passar do teto, as mais antigas (ordem de inserção). */
  private poda(t: number): void {
    if (this.alertas.size <= MAX_ALERTAS) return
    for (const [k, a] of this.alertas) {
      if (t - a.desde >= this.p.janelaAlertaMs) this.alertas.delete(k)
    }
    for (const k of this.alertas.keys()) {
      if (this.alertas.size <= MAX_ALERTAS) break
      this.alertas.delete(k)
    }
  }

  /** Quantas origens de alerta estão guardadas (para teste e métricas). */
  get alertasGuardados(): number {
    return this.alertas.size
  }
}
