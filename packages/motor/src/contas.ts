import type { Agente, Id } from '@broto/tipos'
import { type CodigoErroConta, ErroDeConta } from './erroDeConta'
import type { Pedido, Provedor, Resposta } from './historico'

/**
 * Qual conta de IA atende uma chamada (ADR 0028, 0029). Quem decide é o servidor, que conhece a
 * ordem, os estados e as chaves; o motor só recebe a chave na hora e nunca a guarda.
 * - `conta`: use esta.
 * - `nenhuma`: o workspace não tem conta deste provedor; vale a chave antiga do cofre.
 * - `esgotadas`: há contas, mas todas estão no limite, sem crédito ou desconectadas.
 * - `fixa`: o agente tem conta fixa e ela não pode agora (fixar é não cair para outra).
 */
export type EscolhaDeConta =
  | {
      tipo: 'conta'
      id: Id
      apelido: string
      /** chave de API; vazia em conta de login */
      chave: string
      enderecoBase?: string | undefined
      /** conta de login do Claude Code: a pasta de configuração dela (CLAUDE_CONFIG_DIR) */
      pasta?: string | undefined
    }
  | { tipo: 'nenhuma' }
  | { tipo: 'esgotadas'; voltaEm?: number | undefined }
  | { tipo: 'fixa'; apelido: string; voltaEm?: number | undefined }

export interface OpcoesContas {
  /** a conta desta chamada, pulando as que já falharam nesta mesma chamada */
  contaPara: (agente: Agente, pular: ReadonlySet<Id>) => EscolhaDeConta
  /** a conta falhou por limite, crédito ou credencial: o servidor marca e para de oferecê-la */
  marcaConta?:
    | ((contaId: Id, codigo: CodigoErroConta, voltaEm?: number, erro?: ErroDeConta) => void)
    | undefined
  /** a conta respondeu: volta a valer se estava no limite */
  contaOk?: ((contaId: Id) => void) | undefined
}

/** Erros que trocam de conta: a próxima conta pode atender. O resto segue para quem chamou. */
const TROCA: ReadonlySet<CodigoErroConta> = new Set([
  'limite_esgotado',
  'credito_esgotado',
  'conta_desconectada',
  'login_expirado',
])

const NOME: Record<string, string> = {
  anthropic: 'Anthropic',
  openai: 'OpenAI',
  'claude-code': 'Claude',
  codex: 'Codex',
}

/**
 * O provedor de um agente com contas: cada chamada pede a conta ao servidor e, se a conta cai no
 * limite ou perde o acesso, marca e tenta a próxima da ordem, sem a pessoa fazer nada. Sem conta
 * nenhuma do provedor, usa `semConta` (a chave antiga do cofre).
 */
export function provedorComContas(
  agente: Agente,
  o: OpcoesContas,
  fabrica: (conta: {
    chave: string
    enderecoBase?: string | undefined
    pasta?: string | undefined
  }) => Provedor,
  semConta: () => Provedor,
  aoUsar?: (contaId: Id) => void,
): Provedor {
  const nome = NOME[agente.provedor] ?? agente.provedor
  return {
    async responde(p: Pedido): Promise<Resposta> {
      const pular = new Set<Id>()
      let ultimo: ErroDeConta | null = null
      for (;;) {
        const e = o.contaPara(agente, pular)
        if (e.tipo === 'nenhuma') {
          if (ultimo) throw ultimo
          return semConta().responde(p)
        }
        if (e.tipo === 'fixa')
          throw (
            ultimo ??
            new ErroDeConta(
              'limite_esgotado',
              `${nome}, conta ${e.apelido}`,
              'conta fixa indisponível',
              e.voltaEm,
            )
          )
        if (e.tipo === 'esgotadas')
          throw ultimo ?? new ErroDeConta('limite_esgotado', nome, 'todas as contas indisponíveis', e.voltaEm)
        try {
          const r = await fabrica(e).responde(p)
          o.contaOk?.(e.id)
          aoUsar?.(e.id)
          return r
        } catch (erro) {
          if (!(erro instanceof ErroDeConta) || !TROCA.has(erro.codigo)) throw erro
          o.marcaConta?.(e.id, erro.codigo, erro.voltaEm, erro)
          pular.add(e.id)
          ultimo = erro
        }
      }
    },
  }
}
