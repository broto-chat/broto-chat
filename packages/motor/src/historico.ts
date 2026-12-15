/**
 * O histórico de uma execução num formato neutro. Cada provedor traduz de e para o seu. É o
 * que fica salvo em `execucoes.historico`, para retomar depois de uma aprovação.
 */
export interface Chamada {
  id: string
  nome: string
  argumentos: Record<string, unknown>
}

export interface Resultado {
  chamadaId: string
  nome: string
  conteudo: string
  erro?: boolean
  /** uma foto da tela, em PNG base64 (só a mais recente segue no histórico) */
  imagem?: string
  /** o tipo da imagem quando não é PNG (uma foto anexada, ADR 0068) */
  imagemTipo?: string
  /** ferramentas liberadas por `buscar_ferramentas` (o Anthropic as recebe como tool_reference) */
  referencias?: string[]
}

/**
 * Fotos de tela pesam: no histórico fica só a mais recente; as outras viram uma nota. Vale para o
 * que vai ao modelo e para o que fica salvo.
 */
export function aliviaImagens(turnos: Turno[]): Turno[] {
  let viu = false
  for (let i = turnos.length - 1; i >= 0; i--) {
    const t = turnos[i]
    if (t?.papel !== 'ferramenta') continue
    for (const r of t.resultados) {
      if (!r.imagem) continue
      if (viu) {
        delete r.imagem
        delete r.imagemTipo
        r.conteudo = `${r.conteudo} (foto antiga da tela, omitida)`
      }
      viu = true
    }
  }
  return turnos
}

export type Turno =
  | { papel: 'usuario'; texto: string }
  | { papel: 'assistente'; texto: string; chamadas: Chamada[] }
  | { papel: 'ferramenta'; resultados: Resultado[] }

export interface DefinicaoFerramenta {
  nome: string
  descricao: string
  parametros: Record<string, unknown>
  /** fica fora do contexto até ser achada pela busca (só provedores com adiamento nativo) */
  adiada?: boolean
}

export interface Resposta {
  texto: string
  chamadas: Chamada[]
  uso: { entrada: number; saida: number }
}

export interface Pedido {
  sistema: string
  turnos: Turno[]
  ferramentas: DefinicaoFerramenta[]
  modelo: string
  esforco: 'baixo' | 'medio' | 'alto'
  /** pasta do agente, para provedores que rodam um programa local */
  pasta: string
  /** as ferramentas do broto por MCP, para provedores que rodam um programa próprio (Claude Code) */
  ponte?: {
    url: string
    token: string
    /** ferramentas do próprio programa que ficam desligadas: o broto faz por ele (ADR 0085) */
    semNativas?: string[]
  }
  sinal?: AbortSignal
}

export interface Provedor {
  responde(p: Pedido): Promise<Resposta>
}
