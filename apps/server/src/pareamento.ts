import { hash } from './auth'

/** Parear o celular por QR (#481): bilhete de uso único que vale 2 minutos e fica só na memória. */
export const VALIDADE_PAREAMENTO_MS = 2 * 60_000
export const DURACAO_SESSAO_CELULAR_MS = 30 * 24 * 3600_000
const MAXIMO_POR_PESSOA = 5

export class BilhetesDePareamento {
  /** hash do bilhete → de quem é e até quando vale (nunca guarda o valor) */
  private m = new Map<string, { pessoaId: string; ate: number }>()

  emite(pessoaId: string): string {
    this.limpa()
    // um novo QR cancela os antigos da pessoa; só o último vale
    const meus = [...this.m].filter(([, v]) => v.pessoaId === pessoaId)
    for (const [h] of meus.slice(0, Math.max(0, meus.length - (MAXIMO_POR_PESSOA - 1)))) this.m.delete(h)
    const t = `pc_${Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')}`
    this.m.set(hash(t), { pessoaId, ate: Date.now() + VALIDADE_PAREAMENTO_MS })
    return t
  }

  /** Gasta o bilhete: vale uma vez só e dentro da validade. Devolve a pessoa dona ou null. */
  gasta(t: string): string | null {
    const h = hash(t)
    const v = this.m.get(h)
    this.m.delete(h)
    return v && v.ate > Date.now() ? v.pessoaId : null
  }

  /** Só olha o bilhete (#1049): não gasta. Devolve a dona e quantos segundos ainda valem, ou null. */
  espia(t: string): { pessoaId: string; restaS: number } | null {
    const v = this.m.get(hash(t))
    if (!v || v.ate <= Date.now()) return null
    return { pessoaId: v.pessoaId, restaS: Math.ceil((v.ate - Date.now()) / 1000) }
  }

  /** Cancela os bilhetes de uma pessoa (ela mudou a senha, por exemplo). */
  cancelaDe(pessoaId: string) {
    for (const [h, v] of this.m) if (v.pessoaId === pessoaId) this.m.delete(h)
  }

  private limpa() {
    const agora = Date.now()
    for (const [h, v] of this.m) if (v.ate <= agora) this.m.delete(h)
  }
}

/** O endereço que o QR abre no celular: o público (a tailnet com HTTPS, quando o Tailscale está ativo). */
export function enderecoDoPareamento(publicUrl: string, bilhete: string): string {
  const base = publicUrl.replace(/\/+$/, '')
  // no fragmento: não vai para log de servidor nem de proxy
  return `${base}/parear#bilhete=${encodeURIComponent(bilhete)}`
}
