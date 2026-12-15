import { type Agente, type Conexao, chaveApp } from '@broto/tipos'

/** A rotina que faz sentido logo depois de conectar cada app (ADR 0069). */
export interface RotinaDoApp {
  nome: string
  /** cron de 5 campos, no fuso do workspace */
  quando: string
  /** para a tela: quando, em palavras */
  quandoTexto: string
  instrucao: (app: string) => string
}

const SO_COM_NOVIDADE = 'Se não houver nada, não poste nada.'

const tarefas: RotinaDoApp = {
  nome: 'Tarefas atrasadas',
  quando: '0 9 * * 1-5',
  quandoTexto: 'dias úteis, 9h',
  instrucao: (app) =>
    `No ${app}, veja as tarefas atrasadas ou que vencem hoje. Liste cada uma com o responsável e o link. ${SO_COM_NOVIDADE}`,
}
const pagamentos: RotinaDoApp = {
  nome: 'Pagamentos que falharam',
  quando: '0 9 * * *',
  quandoTexto: 'todo dia, 9h',
  instrucao: (app) =>
    `No ${app}, veja os pagamentos que falharam ou foram contestados desde ontem: cliente, valor e motivo. ${SO_COM_NOVIDADE}`,
}
const leads: RotinaDoApp = {
  nome: 'Leads novos',
  quando: '0 9 * * 1-5',
  quandoTexto: 'dias úteis, 9h',
  instrucao: (app) =>
    `No ${app}, veja os leads e negócios que entraram desde o último dia útil e os que estão parados há mais de uma semana. Resuma em poucas linhas, com links. ${SO_COM_NOVIDADE}`,
}
const deploys: RotinaDoApp = {
  nome: 'Deploys que falharam',
  quando: '0 9 * * 1-5',
  quandoTexto: 'dias úteis, 9h',
  instrucao: (app) =>
    `No ${app}, veja os deploys que falharam desde o último dia útil: projeto, quando e o erro. ${SO_COM_NOVIDADE}`,
}

const ROTINAS: Record<string, RotinaDoApp> = {
  github: {
    nome: 'PRs esperando revisão',
    quando: '0 9 * * 1-5',
    quandoTexto: 'dias úteis, 9h',
    instrucao: () =>
      `No GitHub, liste os pull requests abertos esperando revisão há mais de um dia, com o autor, o repositório e o link. ${SO_COM_NOVIDADE}`,
  },
  sentry: {
    nome: 'Erros novos',
    quando: '0 9,15 * * 1-5',
    quandoTexto: 'dias úteis, 9h e 15h',
    instrucao: () =>
      `No Sentry, veja os erros novos ou que voltaram desde a última vez: quantas vezes, quantas pessoas e o link. ${SO_COM_NOVIDADE}`,
  },
  intercom: {
    nome: 'Clientes esperando resposta',
    quando: '0 9,14 * * 1-5',
    quandoTexto: 'dias úteis, 9h e 14h',
    instrucao: () =>
      `No Intercom, veja as conversas de clientes esperando resposta há mais de duas horas, da mais antiga para a mais nova. ${SO_COM_NOVIDADE}`,
  },
  linear: tarefas,
  asana: tarefas,
  clickup: tarefas,
  monday: tarefas,
  atlassian: tarefas,
  stripe: pagamentos,
  paypal: pagamentos,
  square: pagamentos,
  hubspot: leads,
  pipedrive: leads,
  attio: leads,
  close: leads,
  vercel: deploys,
  netlify: deploys,
}

export const rotinaDoApp = (app: string): RotinaDoApp | null => ROTINAS[app] ?? null

/** Quem pode fazer a rotina: os agentes com acesso ao app, o principal por último. */
export function quemFaz(
  agentes: Agente[],
  conexao: Pick<Conexao, 'id'>,
  principalId: string | null,
): Agente[] {
  return agentes
    .filter((a) => !a.arquivado && (a.acessos[chaveApp(conexao.id)] ?? 'nenhum') !== 'nenhum')
    .sort((a, b) => Number(a.id === principalId) - Number(b.id === principalId))
}
