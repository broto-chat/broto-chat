import {
  type Cartao,
  type CartaoGravado,
  EXPIRA_CARTAO_MS,
  type Id,
  type ResultadoAcaoCartao,
} from '@broto/tipos'
import { BaseBanco } from '../base'
import { type Linha, n, novoId, ou, s } from '../linhas'

export class Cartoes extends BaseBanco {
  protected paraCartao(l: Linha): CartaoGravado {
    const vencido = n(l.expira_em) <= Date.now()
    const estado = s(l.estado) as CartaoGravado['estado']
    return {
      id: s(l.id),
      workspaceId: s(l.workspace_id),
      conversaId: s(l.conversa_id),
      mensagemId: ou(l.mensagem_id),
      pessoaId: s(l.pessoa_id),
      estado: estado === 'aberto' && vencido ? 'expirado' : estado,
      cartao: JSON.parse(s(l.conteudo)) as Cartao,
      criadoEm: n(l.criado_em),
      expiraEm: n(l.expira_em),
    }
  }

  criaCartao(d: {
    workspaceId: Id
    conversaId: Id
    mensagemId?: Id | null
    pessoaId: Id
    cartao: Cartao
  }): CartaoGravado {
    const id = novoId()
    const agora = Date.now()
    this.roda(
      'INSERT INTO cartoes (id, workspace_id, conversa_id, mensagem_id, pessoa_id, estado, conteudo, criado_em, expira_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      id,
      d.workspaceId,
      d.conversaId,
      d.mensagemId ?? null,
      d.pessoaId,
      'aberto',
      JSON.stringify(d.cartao),
      agora,
      agora + EXPIRA_CARTAO_MS,
    )
    return this.cartao(id) as CartaoGravado
  }

  cartao(id: Id): CartaoGravado | null {
    const l = this.um('SELECT * FROM cartoes WHERE id = ?', id)
    return l ? this.paraCartao(l) : null
  }

  ligaCartaoMensagem(id: Id, mensagemId: Id) {
    this.roda('UPDATE cartoes SET mensagem_id = ? WHERE id = ?', mensagemId, id)
  }

  executaAcaoCartao(
    cartaoId: Id,
    acaoId: string,
    pessoaId: Id,
    calcula: (c: CartaoGravado) => ResultadoAcaoCartao | null,
    resolve: boolean,
  ):
    | { ok: true; resultado: ResultadoAcaoCartao; repetida: boolean }
    | { ok: false; motivo: 'sem_cartao' | 'sem_acao' | 'fechado' } {
    return this.sql.transaction(() => {
      const c = this.cartao(cartaoId)
      if (!c) return { ok: false as const, motivo: 'sem_cartao' as const }
      const antes = this.um(
        'SELECT resultado FROM cartao_acoes WHERE cartao_id = ? AND acao_id = ?',
        cartaoId,
        acaoId,
      )
      if (antes)
        return {
          ok: true as const,
          resultado: JSON.parse(s(antes.resultado)) as ResultadoAcaoCartao,
          repetida: true,
        }
      if (c.estado !== 'aberto') return { ok: false as const, motivo: 'fechado' as const }
      const r = calcula(c)
      if (!r) return { ok: false as const, motivo: 'sem_acao' as const }
      this.roda(
        'INSERT INTO cartao_acoes (cartao_id, acao_id, pessoa_id, resultado, criado_em) VALUES (?, ?, ?, ?, ?)',
        cartaoId,
        acaoId,
        pessoaId,
        JSON.stringify(r),
        Date.now(),
      )
      if (resolve) this.roda("UPDATE cartoes SET estado = 'resolvido' WHERE id = ?", cartaoId)
      return { ok: true as const, resultado: r, repetida: false }
    })()
  }
}
