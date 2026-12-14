import type { EstadoAtualizacao } from '@broto/tipos'

/** O que a faixa de versão nova mostra: do app de computador, do servidor, ou nada. */
export type Faixa =
  | { de: 'app'; versao: string }
  | { de: 'servidor'; versao: string; botao: boolean; atualizando: boolean }
  | null

/**
 * A faixa no alto da página (ADR 0058). O app de computador vem primeiro: no modo "aqui" ele
 * carrega o servidor junto. A versão que a pessoa deixou para depois não volta até sair outra.
 */
export function faixaDe(
  app: { disponivel: string | null } | null,
  servidor: EstadoAtualizacao | null,
  depois: string | null,
): Faixa {
  if (app?.disponivel && app.disponivel !== depois) return { de: 'app', versao: app.disponivel }
  if (!servidor || servidor.modo === 'nenhum') return null
  if (servidor.atualizandoDesde && servidor.nova)
    return { de: 'servidor', versao: servidor.nova.versao, botao: false, atualizando: true }
  if (!servidor.nova || servidor.nova.versao === depois) return null
  return { de: 'servidor', versao: servidor.nova.versao, botao: servidor.podeAplicar, atualizando: false }
}

/** A linha de estado da seção Servidor, em uma frase. */
export function situacao(e: EstadoAtualizacao): string {
  if (e.atualizandoDesde)
    return `Atualizando para a ${e.nova?.versao ?? 'versão nova'}. A página volta sozinha.`
  if (e.resultado && !e.resultado.ok)
    return `A atualização não deu certo${e.resultado.erro ? `: ${e.resultado.erro}` : ''}. A versão anterior continua no ar.`
  if (e.nova) return `A versão ${e.nova.versao} está pronta.`
  if (e.erro) return `Não deu para procurar agora (${e.erro}).`
  if (e.resultado?.ok && e.resultado.versao === e.atual) return `Atualizado para a ${e.atual}.`
  return 'Em dia.'
}

/** Notas da release sem o que só polui numa tela pequena: títulos de markdown, linhas vazias. */
export function notasCurtas(notas: string, max = 8): string[] {
  return notas
    .split('\n')
    .map((l) =>
      l
        .replace(/^#+\s*/, '')
        .replace(/^[-*]\s+/, '')
        .trim(),
    )
    .filter((l) => l && !/^\W*full changelog/i.test(l))
    .slice(0, max)
}
