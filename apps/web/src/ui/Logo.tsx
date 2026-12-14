import {
  siAnthropic,
  siAsana,
  siAtlassian,
  siBuildkite,
  siClaude,
  siClickup,
  siCoda,
  siDiagramsdotnet,
  siExcalidraw,
  siGithub,
  siHubspot,
  siHuggingface,
  siIntercom,
  siLinear,
  siLmstudio,
  siMiro,
  siNeon,
  siNetlify,
  siNotion,
  siOllama,
  siOpenrouter,
  siPagerduty,
  siPaypal,
  siPosthog,
  siPostman,
  siPrisma,
  siRender,
  siSentry,
  siSquare,
  siStripe,
  siSupabase,
  siTypeform,
  siVercel,
  siZapier,
} from 'simple-icons'

type Marca = { path: string; hex: string }

/**
 * Logos de apps e provedores de IA (desenhos do simple-icons, CC0). A chave é o id do app no
 * catálogo ou o provedor; sem logo, quem chama mostra a inicial sobre a cor.
 */
const MARCAS: Record<string, Marca> = {
  github: siGithub,
  notion: siNotion,
  linear: siLinear,
  atlassian: siAtlassian,
  asana: siAsana,
  sentry: siSentry,
  stripe: siStripe,
  paypal: siPaypal,
  square: siSquare,
  clickup: siClickup,
  miro: siMiro,
  coda: siCoda,
  typeform: siTypeform,
  zapier: siZapier,
  hubspot: siHubspot,
  intercom: siIntercom,
  vercel: siVercel,
  netlify: siNetlify,
  supabase: siSupabase,
  neon: siNeon,
  prisma: siPrisma,
  render: siRender,
  buildkite: siBuildkite,
  pagerduty: siPagerduty,
  postman: siPostman,
  posthog: siPosthog,
  excalidraw: siExcalidraw,
  drawio: siDiagramsdotnet,
  huggingface: siHuggingface,
  // provedores de IA
  'claude-code': siClaude,
  claude: siClaude,
  anthropic: siAnthropic,
  ollama: siOllama,
  lmstudio: siLmstudio,
  openrouter: siOpenrouter,
}

export const temLogo = (id: string) => id in MARCAS

/** Cor escura demais some no tema escuro: aí o logo usa a cor do texto. */
function escura(hex: string) {
  const n = Number.parseInt(hex, 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 60
}

/** O desenho do logo, na cor da marca (ou do texto, se a marca for escura). */
export function Logo({ id, tamanho = 18 }: { id: string; tamanho?: number }) {
  const m = MARCAS[id]
  if (!m) return null
  return (
    <svg
      role="img"
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={tamanho}
      height={tamanho}
      fill={escura(m.hex) ? 'currentColor' : `#${m.hex}`}
    >
      <path d={m.path} />
    </svg>
  )
}
