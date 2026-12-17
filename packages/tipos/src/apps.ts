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

export const CATALOGO_APPS: AppCatalogo[] = [
  {
    id: 'github',
    destaque: true,
    nome: 'GitHub',
    descricao: 'Issues, pull requests, código e Actions dos seus repositórios.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://api.githubcopilot.com/mcp/',
    autenticacao: 'token',
    ajudaToken:
      'Token pessoal do GitHub. Fine-grained: escolha a conta ou organização dona dos repositórios, os repositórios, e dê Contents, Issues, Pull requests e Actions (leitura e escrita). Clássico: escopo repo (e read:org para organização).',
    linkToken: 'https://github.com/settings/personal-access-tokens/new',
    docs: 'https://github.com/github/github-mcp-server',
    cor: '#8b949e',
  },
  {
    id: 'datadog',
    destaque: true,
    nome: 'Datadog',
    descricao: 'Logs, métricas, traces, monitores, incidentes e dashboards.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.datadoghq.com/v1/mcp?toolsets=all',
    autenticacao: 'oauth',
    ajudaOauth: 'Entra com a sua conta do Datadog. Escolha a região do seu Datadog nas opções avançadas.',
    modosToken: [
      {
        id: 'token',
        rotulo: 'Token de acesso',
        ajuda:
          'Token pessoal ou de conta de serviço do Datadog (Organization Settings › Access Tokens), com as permissões MCP Read e, se for preciso, MCP Write.',
      },
    ],
    enderecos: [
      { rotulo: 'US1 (app.datadoghq.com)', url: 'https://mcp.datadoghq.com/v1/mcp?toolsets=all' },
      { rotulo: 'US3', url: 'https://mcp.us3.datadoghq.com/v1/mcp?toolsets=all' },
      { rotulo: 'US5', url: 'https://mcp.us5.datadoghq.com/v1/mcp?toolsets=all' },
      { rotulo: 'EU1 (datadoghq.eu)', url: 'https://mcp.datadoghq.eu/v1/mcp?toolsets=all' },
      { rotulo: 'AP1', url: 'https://mcp.ap1.datadoghq.com/v1/mcp?toolsets=all' },
      { rotulo: 'AP2', url: 'https://mcp.ap2.datadoghq.com/v1/mcp?toolsets=all' },
      { rotulo: 'UK1', url: 'https://mcp.uk1.datadoghq.com/v1/mcp?toolsets=all' },
    ],
    docs: 'https://docs.datadoghq.com/mcp_server/setup/',
    cor: '#7c4dff',
  },
  {
    id: 'slack',
    destaque: true,
    nome: 'Slack',
    descricao: 'Buscar e ler canais e threads, mandar mensagens com o seu ok.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://mcp.slack.com/mcp',
    autenticacao: 'token',
    ajudaToken:
      'O Slack não aceita registro automático: crie um app em api.slack.com/apps, ligue o MCP e cole aqui o token de usuário (xoxp-).',
    docs: 'https://docs.slack.dev/ai/slack-mcp-server/',
    cor: '#e01e5a',
  },
  {
    id: 'notion',
    destaque: true,
    nome: 'Notion',
    descricao: 'Buscar, ler e criar páginas e bancos de dados.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://mcp.notion.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://developers.notion.com/docs/mcp',
    cor: '#d9d9d9',
  },
  {
    id: 'linear',
    destaque: true,
    nome: 'Linear',
    descricao: 'Issues, projetos e ciclos.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://mcp.linear.app/mcp',
    autenticacao: 'oauth',
    docs: 'https://linear.app/docs/mcp',
    cor: '#7c83f0',
  },
  {
    id: 'atlassian',
    destaque: true,
    nome: 'Jira e Confluence',
    descricao: 'Issues do Jira e páginas do Confluence (Atlassian Rovo).',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://mcp.atlassian.com/v2/mcp',
    autenticacao: 'oauth',
    ajudaOauth:
      'O admin da organização Atlassian precisa liberar o endereço deste servidor em admin.atlassian.com › Rovo MCP server › Domains. Sem isso, use um token.',
    modosToken: [
      {
        id: 'pessoal',
        rotulo: 'Token de API',
        email: true,
        ajuda:
          'Seu e-mail da Atlassian e um token de id.atlassian.com › Segurança › Tokens de API. O admin precisa ligar a entrada por token de API no Rovo MCP server.',
      },
      {
        id: 'servico',
        rotulo: 'Conta de serviço',
        ajuda:
          'A chave de API de uma conta de serviço (admin.atlassian.com › Contas de serviço). O admin precisa ligar a entrada por token de API no Rovo MCP server.',
      },
    ],
    docs: 'https://support.atlassian.com/atlassian-rovo-mcp-server/docs/getting-started-with-the-atlassian-remote-mcp-server/',
    cor: '#3b82f6',
  },
  {
    id: 'asana',
    nome: 'Asana',
    descricao: 'Tarefas e projetos.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://mcp.asana.com/v2/mcp',
    autenticacao: 'oauth',
    precisaCliente:
      'A Asana não faz registro automático: crie um app MCP em app.asana.com/0/my-apps e cole o client ID e o client secret.',
    docs: 'https://developers.asana.com/docs/using-asanas-mcp-server',
    cor: '#f06a6a',
  },
  {
    id: 'sentry',
    destaque: true,
    nome: 'Sentry',
    descricao: 'Erros, desempenho e o que quebrou depois do último deploy.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.sentry.dev/mcp',
    autenticacao: 'oauth',
    docs: 'https://docs.sentry.io/ai/mcp/',
    cor: '#a78bfa',
  },
  {
    id: 'context7',
    nome: 'Context7',
    descricao: 'Documentação atual de bibliotecas, para o agente não inventar API.',
    categoria: 'docs',
    transporte: 'http',
    url: 'https://mcp.context7.com/mcp',
    autenticacao: 'nenhuma',
    docs: 'https://github.com/upstash/context7',
    cor: '#34d399',
  },
  {
    id: 'stripe',
    nome: 'Stripe',
    descricao: 'Clientes, pagamentos, assinaturas e faturas.',
    categoria: 'pagamentos',
    transporte: 'http',
    url: 'https://mcp.stripe.com/',
    autenticacao: 'oauth',
    docs: 'https://docs.stripe.com/mcp',
    cor: '#635bff',
  },
  {
    id: 'paypal',
    nome: 'PayPal',
    descricao: 'Pagamentos, pedidos e faturas.',
    categoria: 'pagamentos',
    transporte: 'http',
    url: 'https://mcp.paypal.com/sse',
    autenticacao: 'oauth',
    docs: 'https://developer.paypal.com',
    cor: '#1d4ed8',
  },
  {
    id: 'square',
    nome: 'Square',
    descricao: 'Pagamentos, pedidos, estoque e clientes.',
    categoria: 'pagamentos',
    transporte: 'http',
    url: 'https://mcp.squareup.com/sse',
    autenticacao: 'oauth',
    docs: 'https://developer.squareup.com',
    cor: '#a1a1aa',
  },
  {
    id: 'clickup',
    nome: 'ClickUp',
    descricao: 'Tarefas, listas e projetos.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://mcp.clickup.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://clickup.com',
    cor: '#7b68ee',
  },
  {
    id: 'monday',
    nome: 'monday.com',
    descricao: 'Quadros, itens e fluxos do time.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://mcp.monday.com/sse',
    autenticacao: 'oauth',
    docs: 'https://monday.com',
    cor: '#ff3d57',
  },
  {
    id: 'miro',
    nome: 'Miro',
    descricao: 'Quadros: resumir e criar.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://mcp.miro.com/',
    autenticacao: 'oauth',
    docs: 'https://miro.com',
    cor: '#ffd02f',
  },
  {
    id: 'coda',
    nome: 'Coda',
    descricao: 'Documentos e tabelas do Coda.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://coda.io/apis/mcp',
    autenticacao: 'oauth',
    docs: 'https://coda.io',
    cor: '#f46a54',
  },
  {
    id: 'fireflies',
    nome: 'Fireflies',
    descricao: 'Transcrições e notas de reuniões.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://api.fireflies.ai/mcp',
    autenticacao: 'oauth',
    docs: 'https://fireflies.ai',
    cor: '#8b5cf6',
  },
  {
    id: 'typeform',
    nome: 'Typeform',
    descricao: 'Formulários e respostas.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://api.typeform.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://typeform.com',
    cor: '#a3a3a3',
  },
  {
    id: 'zapier',
    nome: 'Zapier',
    descricao: 'As ações que você liberou no Zapier.',
    categoria: 'trabalho',
    transporte: 'http',
    url: 'https://mcp.zapier.com/api/mcp/mcp',
    autenticacao: 'oauth',
    docs: 'https://zapier.com/mcp',
    cor: '#ff4f00',
  },
  {
    id: 'hubspot',
    nome: 'HubSpot',
    descricao: 'Contatos, negócios, empresas e marketing.',
    categoria: 'vendas',
    transporte: 'http',
    url: 'https://mcp.hubspot.com',
    autenticacao: 'oauth',
    docs: 'https://developers.hubspot.com',
    cor: '#ff7a59',
  },
  {
    id: 'pipedrive',
    nome: 'Pipedrive',
    descricao: 'Negócios, contatos e funil de vendas.',
    categoria: 'vendas',
    transporte: 'http',
    url: 'https://mcp.pipedrive.ai/mcp',
    autenticacao: 'oauth',
    docs: 'https://pipedrive.com',
    cor: '#22c55e',
  },
  {
    id: 'attio',
    nome: 'Attio',
    descricao: 'CRM: contatos e negócios.',
    categoria: 'vendas',
    transporte: 'http',
    url: 'https://mcp.attio.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://attio.com',
    cor: '#a1a1aa',
  },
  {
    id: 'close',
    nome: 'Close',
    descricao: 'Leads, contatos e funil.',
    categoria: 'vendas',
    transporte: 'http',
    url: 'https://mcp.close.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://close.com',
    cor: '#3b82f6',
  },
  {
    id: 'intercom',
    nome: 'Intercom',
    descricao: 'Conversas, tickets e dados de clientes.',
    categoria: 'vendas',
    transporte: 'http',
    url: 'https://mcp.intercom.com/sse',
    autenticacao: 'oauth',
    docs: 'https://developers.intercom.com',
    cor: '#3b82f6',
  },
  {
    id: 'vercel',
    nome: 'Vercel',
    descricao: 'Projetos, deploys e logs de build.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.vercel.com/',
    autenticacao: 'oauth',
    docs: 'https://vercel.com/docs/mcp',
    cor: '#e5e5e5',
  },
  {
    id: 'netlify',
    nome: 'Netlify',
    descricao: 'Criar e publicar projetos web.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://netlify-mcp.netlify.app/mcp',
    autenticacao: 'oauth',
    docs: 'https://docs.netlify.com',
    cor: '#32e6e2',
  },
  {
    id: 'supabase',
    nome: 'Supabase',
    descricao: 'Projetos, tabelas e consultas do Supabase.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.supabase.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://supabase.com/docs/guides/getting-started/mcp',
    cor: '#3ecf8e',
  },
  {
    id: 'neon',
    nome: 'Neon',
    descricao: 'Bancos Postgres e branches.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.neon.tech/mcp',
    autenticacao: 'oauth',
    docs: 'https://neon.com/docs',
    cor: '#34d399',
  },
  {
    id: 'prisma',
    nome: 'Prisma Postgres',
    descricao: 'Bancos e migrações do Prisma Postgres.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.prisma.io/mcp',
    autenticacao: 'oauth',
    docs: 'https://prisma.io',
    cor: '#5a67d8',
  },
  {
    id: 'render',
    nome: 'Render',
    descricao: 'Serviços e deploys no Render.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.render.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://render.com/docs',
    cor: '#a3a3a3',
  },
  {
    id: 'buildkite',
    nome: 'Buildkite',
    descricao: 'Pipelines e builds.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.buildkite.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://buildkite.com/docs',
    cor: '#14cc80',
  },
  {
    id: 'pagerduty',
    nome: 'PagerDuty',
    descricao: 'Incidentes e escalas de plantão.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.pagerduty.com/sse',
    autenticacao: 'oauth',
    docs: 'https://developer.pagerduty.com',
    cor: '#06ac38',
  },
  {
    id: 'honeycomb',
    nome: 'Honeycomb',
    descricao: 'Observabilidade e SLOs.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.honeycomb.io/mcp',
    autenticacao: 'oauth',
    docs: 'https://docs.honeycomb.io',
    cor: '#f59e0b',
  },
  {
    id: 'semgrep',
    nome: 'Semgrep',
    descricao: 'Varredura de segurança do código.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://semgrep.dev/api/mcp',
    autenticacao: 'oauth',
    docs: 'https://semgrep.dev/docs',
    cor: '#22c55e',
  },
  {
    id: 'postman',
    nome: 'Postman',
    descricao: 'Coleções e testes de API.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.postman.com/minimal',
    autenticacao: 'oauth',
    docs: 'https://learning.postman.com',
    cor: '#ff6c37',
  },
  {
    id: 'deepwiki',
    nome: 'DeepWiki',
    descricao: 'Documentação e diagramas de repositórios públicos.',
    categoria: 'código',
    transporte: 'http',
    url: 'https://mcp.deepwiki.com/mcp',
    autenticacao: 'nenhuma',
    docs: 'https://deepwiki.com',
    cor: '#60a5fa',
  },
  {
    id: 'amplitude',
    nome: 'Amplitude',
    descricao: 'Gráficos, dashboards e experimentos.',
    categoria: 'dados',
    transporte: 'http',
    url: 'https://mcp.amplitude.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://amplitude.com/docs',
    cor: '#3b82f6',
  },
  {
    id: 'posthog',
    nome: 'PostHog',
    descricao: 'Análises, erros e feature flags.',
    categoria: 'dados',
    transporte: 'http',
    url: 'https://mcp.posthog.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://posthog.com/docs/model-context-protocol',
    cor: '#f9bd2b',
  },
  {
    id: 'canva',
    nome: 'Canva',
    descricao: 'Designs e apresentações.',
    categoria: 'design',
    transporte: 'http',
    url: 'https://mcp.canva.com/mcp',
    autenticacao: 'oauth',
    docs: 'https://canva.com',
    cor: '#00c4cc',
  },
  {
    id: 'excalidraw',
    nome: 'Excalidraw',
    descricao: 'Diagramas à mão livre.',
    categoria: 'design',
    transporte: 'http',
    url: 'https://mcp.excalidraw.com',
    autenticacao: 'nenhuma',
    docs: 'https://excalidraw.com',
    cor: '#6965db',
  },
  {
    id: 'drawio',
    nome: 'draw.io',
    descricao: 'Diagramas.',
    categoria: 'design',
    transporte: 'http',
    url: 'https://mcp.draw.io/mcp',
    autenticacao: 'nenhuma',
    docs: 'https://draw.io',
    cor: '#f08705',
  },
  {
    id: 'microsoft-learn',
    nome: 'Microsoft Learn',
    descricao: 'Documentação da Microsoft.',
    categoria: 'docs',
    transporte: 'http',
    url: 'https://learn.microsoft.com/api/mcp',
    autenticacao: 'nenhuma',
    docs: 'https://learn.microsoft.com',
    cor: '#0ea5e9',
  },
  {
    id: 'huggingface',
    nome: 'Hugging Face',
    descricao: 'Modelos, datasets e espaços do Hub.',
    categoria: 'docs',
    transporte: 'http',
    url: 'https://hf.co/mcp',
    autenticacao: 'nenhuma',
    docs: 'https://huggingface.co/docs/hub/agents-mcp',
    cor: '#ffd21e',
  },
  {
    id: 'playwright',
    nome: 'Navegador (Playwright)',
    descricao: 'Um navegador na sua máquina que o agente controla: abre páginas, clica, preenche.',
    categoria: 'local',
    transporte: 'stdio',
    url: 'npx',
    args: ['-y', '@playwright/mcp@latest'],
    autenticacao: 'nenhuma',
    docs: 'https://github.com/microsoft/playwright-mcp',
    cor: '#2ead33',
  },
  {
    id: 'arquivos',
    nome: 'Pasta do computador',
    descricao: 'Dá acesso a uma pasta sua além do computador do agente.',
    categoria: 'local',
    transporte: 'stdio',
    url: 'npx',
    args: ['-y', '@modelcontextprotocol/server-filesystem', '~/Documentos'],
    autenticacao: 'nenhuma',
    docs: 'https://github.com/modelcontextprotocol/servers/tree/main/src/filesystem',
    cor: '#f2c94c',
  },
]

export const chaveApp = (conexaoId: Id) => `app:${conexaoId}`
