import type { ContaIa } from '@broto/tipos'
import { Etiqueta, quando } from '../../../primitivas/base'

export function mascaraEmail(email: string | null | undefined): string {
  if (!email) return ''
  const [nome = '', dominio] = email.split('@')
  if (!dominio) return ''
  return `${nome.slice(0, 2)}•••@${dominio}`
}

export function detalheDaConta(c: ContaIa): string {
  const tipo =
    c.provedor === 'claude-code'
      ? 'Conta Claude'
      : c.provedor === 'codex'
        ? c.ultimos4
          ? 'Codex com chave da OpenAI'
          : 'Codex com o ChatGPT'
        : c.provedor === 'anthropic'
          ? 'Chave da Anthropic'
          : c.provedor === 'openai'
            ? c.enderecoBase
              ? 'Compatível com OpenAI'
              : 'Chave da OpenAI'
            : 'Modelo local'
  const onde = c.enderecoBase ? c.enderecoBase.replace(/^https?:\/\//, '').replace(/\/.*$/, '') : ''
  return [tipo, c.plano, mascaraEmail(c.email), onde, c.modelo].filter(Boolean).join(' · ')
}

export function SeloConta({ conta }: { conta: ContaIa }) {
  if (conta.estado === 'limite')
    return (
      <Etiqueta papel="atencao" icone="aviso">
        Sem limite agora{conta.limiteAte ? `, volta ${quando(conta.limiteAte)}` : ''}
      </Etiqueta>
    )
  if (conta.estado === 'invalida')
    return (
      <Etiqueta papel="erro" icone="aviso">
        Acesso recusado
      </Etiqueta>
    )
  if (conta.estado === 'desativada') return <Etiqueta papel="neutro">Pausada</Etiqueta>
  return null
}
