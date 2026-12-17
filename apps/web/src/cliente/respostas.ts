import type { Delegacao, Efeito, EventoEntrada, Execucao } from '@broto/tipos'

export type CapacidadeLocal = 'bom_com_ferramentas' | 'so_conversa' | 'nao_testado'

export interface ModeloLocal {
  id: string
  capacidade?: CapacidadeLocal
  aviso?: string
}

export interface RuntimeEncontrado {
  nome: string
  base: string
  modelos: ModeloLocal[]
}

export interface ResultadoModelosLocais {
  runtimes: RuntimeEncontrado[]
}

export interface DetalheDaExecucao {
  execucao: Execucao
  eventos: EventoEntrada[]
  efeitos: Efeito[]
  delegacoes: Delegacao[]
  origem: Delegacao | null
}

export interface ConviteAberto {
  token: string
  email: string
  workspace: string
}
