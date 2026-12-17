import type { Id } from './id'

export type Acesso = 'nenhum' | 'ler' | 'escrever'

export const GRUPOS_FERRAMENTAS: { id: string; nome: string; descricao: string; padrao: Acesso }[] = [
  {
    id: 'arquivos',
    nome: 'Arquivos do computador',
    descricao: 'Pasta própria do agente na sua máquina',
    padrao: 'escrever',
  },
  { id: 'comandos', nome: 'Terminal', descricao: 'Rodar comandos na pasta do agente', padrao: 'nenhum' },
  { id: 'web', nome: 'Internet', descricao: 'Abrir páginas e chamar APIs públicas', padrao: 'ler' },
  {
    id: 'tarefas',
    nome: 'Tarefas e rotinas',
    descricao: 'Criar tarefas e marcar retornos',
    padrao: 'escrever',
  },
  {
    id: 'memoria',
    nome: 'Memória',
    descricao: 'Lembrar preferências e fatos entre conversas',
    padrao: 'escrever',
  },
  {
    id: 'computador',
    nome: 'Computador e navegador',
    descricao: 'Ver a tela da máquina do agente, usar mouse, teclado e o navegador dela',
    padrao: 'escrever',
  },
  {
    id: 'cofre',
    nome: 'Cofre',
    descricao:
      'Ler: ver os nomes, pedir um login ou chave a você e digitar os que recebeu, sem ver os valores. Escrever: também usar as chaves nos comandos',
    padrao: 'ler',
  },
  {
    id: 'wiki',
    nome: 'Wiki do time',
    descricao: 'Ler e escrever as páginas que todo o time consulta',
    padrao: 'escrever',
  },
  {
    id: 'conversas',
    nome: 'Conversas',
    descricao: 'Escrever em canais e chamar outros agentes',
    padrao: 'escrever',
  },
  {
    id: 'gestao',
    nome: 'Gestão do time',
    descricao:
      'Ler: ver todos os agentes, ajustes e o histórico. Escrever: criar e mudar agentes, ajustes e rotinas, sempre com o limite de quem pediu',
    padrao: 'nenhum',
  },
]

const SO_POR_ESCOLHA = new Set(['gestao'])

export const ACESSOS_PADRAO: Record<string, Acesso> = Object.fromEntries(
  GRUPOS_FERRAMENTAS.filter((g) => !SO_POR_ESCOLHA.has(g.id)).map((g) => [g.id, g.padrao]),
)

export function acessoEfetivo(
  agente: { id: Id; acessos: Record<string, Acesso> },
  grupo: string,
  principalId: Id | null,
): Acesso {
  const definido = agente.acessos[grupo]
  if (definido) return definido
  if (grupo === 'gestao') return agente.id === principalId ? 'escrever' : 'nenhum'
  return GRUPOS_FERRAMENTAS.find((g) => g.id === grupo)?.padrao ?? 'nenhum'
}
