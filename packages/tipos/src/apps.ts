import type { Id } from './id'

export interface Conexao {
  id: Id
  workspaceId: Id
  app: string
  nome: string
  slug: string
  transporte: 'http' | 'stdio'
  url: string
  args: string[]
  autenticacao: 'nenhuma' | 'token' | 'oauth' | 'github-app'
  estado: 'nova' | 'ligada' | 'precisa-entrar' | 'erro' | 'desligada'
  erro: string | null
  ferramentas: FerramentaApp[]
  cabecalhos: string[]
  criadoEm: number
  atualizadoEm: number
}

export interface UsoDeConexao {
  id: Id
  conexaoId: Id
  ferramenta: string
  titulo: string
  agenteId: Id
  execucaoId: Id
  conversaId: Id | null
  nivel: 'ler' | 'escrever'
  ok: boolean
  erro: string | null
  duracaoMs: number
  em: number
}

export interface ResumoDeUsos {
  ultimo: number | null
  usos: number
  falhas: number
}

export interface FerramentaApp {
  nome: string
  titulo: string
  descricao: string
  parametros: Record<string, unknown>
  soLeitura: boolean
  destrutiva: boolean
  impressao?: string
  leituraDaPessoa?: boolean
  alterada?: boolean
}

export type CategoriaApp =
  | 'trabalho'
  | 'código'
  | 'dados'
  | 'vendas'
  | 'pagamentos'
  | 'design'
  | 'docs'
  | 'local'

export const CATEGORIAS_APP: { id: CategoriaApp; nome: string }[] = [
  { id: 'trabalho', nome: 'Trabalho' },
  { id: 'código', nome: 'Código' },
  { id: 'dados', nome: 'Dados' },
  { id: 'vendas', nome: 'Vendas e suporte' },
  { id: 'pagamentos', nome: 'Pagamentos' },
  { id: 'design', nome: 'Design' },
  { id: 'docs', nome: 'Documentação' },
  { id: 'local', nome: 'No seu computador' },
]

export interface GuiaDeApp {
  indice: string
  uso: string
}

export const LIMITE_INDICE_DE_APP = 100
export const LIMITE_USO_DE_APP = 500

export interface AppCatalogo {
  id: string
  nome: string
  descricao: string
  categoria: CategoriaApp
  destaque?: boolean
  transporte: Conexao['transporte']
  url: string
  args?: string[]
  autenticacao: Conexao['autenticacao']
  ajudaToken?: string
  precisaCliente?: string
  ajudaOauth?: string
  modosToken?: { id: string; rotulo: string; email?: boolean; ajuda: string }[]
  guia: GuiaDeApp
  docs: string
  cor: string
  linkToken?: string
  enderecos?: { rotulo: string; url: string }[]
}

export interface CabecalhoConexao {
  nome: string
  valor: string
}

export const CABECALHOS_PROIBIDOS = [
  'host',
  'content-length',
  'content-type',
  'accept',
  'connection',
  'transfer-encoding',
  'upgrade',
  'te',
  'trailer',
  'keep-alive',
  'proxy-authorization',
  'mcp-session-id',
  'mcp-protocol-version',
  'last-event-id',
] as const

export function cabecalhoInvalido(c: CabecalhoConexao): string | null {
  const nome = c.nome.trim()
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,100}$/.test(nome))
    return `Nome de cabeçalho inválido: ${nome || '(vazio)'}`
  if ((CABECALHOS_PROIBIDOS as readonly string[]).includes(nome.toLowerCase()))
    return `O cabeçalho ${nome} é do próprio protocolo e não pode ser trocado.`
  if (!c.valor) return `Falta o valor do cabeçalho ${nome}.`
  if (c.valor.length > 4000) return `O valor do cabeçalho ${nome} passa de 4000 caracteres.`
  if (/[\r\n\0]/.test(c.valor)) return `O valor do cabeçalho ${nome} não pode ter quebra de linha.`
  return null
}

export const chaveApp = (conexaoId: Id) => `app:${conexaoId}`
export * from './catalogoApps'
