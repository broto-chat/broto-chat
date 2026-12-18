import { createHash, randomBytes } from 'node:crypto'
import type { Id } from '@broto/tipos'

/** Quanto vale um link de nova senha. */
export const VALIDADE_LINK_SENHA_MS = 30 * 60_000

const hash = (token: string) => createHash('sha256').update(token).digest('hex')

/**
 * Os links de "esqueci a senha" que estão valendo (#710). Só o hash do token fica guardado, na
 * memória do processo: um link por pessoa (o novo apaga o anterior), vence em 30 min e vale uma
 * vez. Reiniciar o servidor apaga todos, e a pessoa pede outro.
 */
export class PedidosDeSenha {
  private porHash = new Map<string, { pessoaId: Id; ate: number }>()
  private hashDe = new Map<Id, string>()

  constructor(
    private validadeMs = VALIDADE_LINK_SENHA_MS,
    private agora: () => number = Date.now,
    private max = 10_000,
  ) {}

  /** Um token novo para esta pessoa; o anterior deixa de valer. */
  cria(pessoaId: Id): string {
    this.esquece(pessoaId)
    this.poda()
    const token = randomBytes(32).toString('base64url')
    const h = hash(token)
    this.porHash.set(h, { pessoaId, ate: this.agora() + this.validadeMs })
    this.hashDe.set(pessoaId, h)
    return token
  }

  /** Gasta o token: devolve de quem é, uma vez só, ou null (inválido, vencido ou já usado). */
  gasta(token: string): Id | null {
    const h = hash(token)
    const p = this.porHash.get(h)
    if (!p) return null
    this.porHash.delete(h)
    if (this.hashDe.get(p.pessoaId) === h) this.hashDe.delete(p.pessoaId)
    return p.ate > this.agora() ? p.pessoaId : null
  }

  /** Apaga o link desta pessoa (ela trocou a senha por outro caminho). */
  esquece(pessoaId: Id) {
    const h = this.hashDe.get(pessoaId)
    if (h) this.porHash.delete(h)
    this.hashDe.delete(pessoaId)
  }

  get tamanho() {
    return this.porHash.size
  }

  private poda() {
    const agora = this.agora()
    for (const [h, p] of this.porHash)
      if (p.ate <= agora) {
        this.porHash.delete(h)
        if (this.hashDe.get(p.pessoaId) === h) this.hashDe.delete(p.pessoaId)
      }
    // muitos pedidos ao mesmo tempo: os mais antigos saem primeiro
    while (this.porHash.size >= this.max) {
      const [h, p] = this.porHash.entries().next().value as [string, { pessoaId: Id }]
      this.porHash.delete(h)
      if (this.hashDe.get(p.pessoaId) === h) this.hashDe.delete(p.pessoaId)
    }
  }
}
