import type { ContaIa } from '@broto/tipos'
import type { VersaoClaudeCode } from '@broto/tipos/versoes'
import { type Provedores, pede } from './api'

export interface EntradaCodex {
  id: string
  url: string
  codigo: string
  estado: 'esperando' | 'pronta' | 'falhou' | 'expirou'
  erro?: string | null
}

export type ProvedoresComCodex = Provedores & { codex?: { instalado: boolean } }

export const codex = {
  entra: (ws: string, contaId?: string) =>
    pede<EntradaCodex>('POST', `/w/${ws}/contas-ia/codex/entrar`, contaId ? { contaId } : {}),
  entrada: (ws: string, id: string) => pede<EntradaCodex>('GET', `/w/${ws}/contas-ia/codex/entradas/${id}`),
  cancela: (ws: string, id: string) =>
    pede<{ ok: boolean }>('DELETE', `/w/${ws}/contas-ia/codex/entradas/${id}`),
  conclui: (ws: string, id: string, apelido?: string) =>
    pede<ContaIa>('POST', `/w/${ws}/contas-ia/codex/entradas/${id}/conclui`, apelido ? { apelido } : {}),
  criaPorChave: (ws: string, apelido: string, credencial: string) =>
    pede<ContaIa>('POST', `/w/${ws}/contas-ia`, { provedor: 'codex', apelido, credencial }),
  instala: (ws: string) =>
    pede<{ instalado: boolean; instalando: boolean; tamanhoMb: number }>('POST', `/w/${ws}/codex/instala`),
  versao: (ws: string) => pede<VersaoClaudeCode>('GET', `/w/${ws}/codex/versao`),
  atualiza: (ws: string) => pede<VersaoClaudeCode>('POST', `/w/${ws}/codex/atualiza`),
}
