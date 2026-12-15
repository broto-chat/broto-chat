import { MARCAS_SVG, type Marca } from './marcas'

const si = MARCAS_SVG

/**
 * Logos de apps e provedores de IA (desenhos do simple-icons, CC0). A chave é o id do app no
 * catálogo ou o provedor; sem logo, quem chama mostra a inicial sobre a cor.
 */
const MARCAS: Record<string, Marca> = {
  github: si.github,
  notion: si.notion,
  linear: si.linear,
  atlassian: si.atlassian,
  asana: si.asana,
  sentry: si.sentry,
  stripe: si.stripe,
  paypal: si.paypal,
  square: si.square,
  clickup: si.clickup,
  miro: si.miro,
  coda: si.coda,
  typeform: si.typeform,
  zapier: si.zapier,
  hubspot: si.hubspot,
  intercom: si.intercom,
  vercel: si.vercel,
  netlify: si.netlify,
  supabase: si.supabase,
  neon: si.neon,
  prisma: si.prisma,
  render: si.render,
  buildkite: si.buildkite,
  pagerduty: si.pagerduty,
  postman: si.postman,
  posthog: si.posthog,
  excalidraw: si.excalidraw,
  drawio: si.diagramsdotnet,
  huggingface: si.huggingface,
  // provedores de IA
  'claude-code': si.claude,
  claude: si.claude,
  anthropic: si.anthropic,
  ollama: si.ollama,
  lmstudio: si.lmstudio,
  openrouter: si.openrouter,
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
