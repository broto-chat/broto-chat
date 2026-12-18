import {
  type Acao,
  type Acesso,
  type Agente,
  type CamadasAutonomia,
  categoriaDe,
  type Setor,
  type Workspace,
} from '@broto/tipos'
import type { Ferramenta } from './ferramentas/comum'
import { GRUPOS } from './ferramentas/indice'
import { FERRAMENTAS_DE_CODIGO } from './ferramentasDeCodigo'
import { FERRAMENTAS_GESTAO } from './ferramentasGestao'
import { FERRAMENTAS_ZELADORIA } from './ferramentasZeladoria'

export const FERRAMENTAS: Ferramenta[] = [
  ...GRUPOS.flat(),
  ...FERRAMENTAS_DE_CODIGO,
  ...FERRAMENTAS_GESTAO,
  ...FERRAMENTAS_ZELADORIA,
]

export const ferramenta = (nome: string) => FERRAMENTAS.find((f) => f.nome === nome)

export const pedeUmaPessoa = (nome: string) => FERRAMENTAS.some((f) => f.nome === nome && f.pedePessoa)

export function disponiveis(acessos: Record<string, Acesso>): Ferramenta[] {
  return FERRAMENTAS.filter((f) => {
    const a = acessos[f.grupo] ?? 'nenhum'
    return a === 'escrever' || (a === 'ler' && f.nivel === 'ler')
  })
}

export const acaoDe = (f: Ferramenta, args: Record<string, unknown>): Acao => ({
  ferramenta: f.nome,
  categoria: f.categoria ?? categoriaDe({ nome: f.nome, grupo: f.grupo, doApp: f.grupo.startsWith('app') }),
  risco: f.risco(args),
  nivel: f.nivel,
  ...(f.pedePessoa ? { pedePessoa: true } : {}),
})

export function sempreValido(lista: string[], kit: Ferramenta[]): string[] {
  const apps = new Map(kit.filter((f) => f.impressao).map((f) => [f.nome, f.impressao]))
  return lista.flatMap((e) => {
    const i = e.indexOf('@')
    if (i < 0) return apps.has(e) ? [] : [e]
    const nome = e.slice(0, i)
    return apps.get(nome) === e.slice(i + 1) ? [nome] : []
  })
}

export function camadasDe(
  agente: Agente,
  ws: Workspace,
  setor: Setor | null,
  kit: Ferramenta[] = [],
): CamadasAutonomia {
  return {
    workspace: ws.ajustes.autonomia,
    setor: setor ? { nome: setor.nome, politica: setor.autonomia } : null,
    agente: {
      nome: agente.nome,
      politica: agente.autonomia,
      sempreAprovado: sempreValido(agente.sempreAprovado, kit),
    },
  }
}
