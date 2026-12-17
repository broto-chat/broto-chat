import type { Conexao, FerramentaApp } from './apps'
import { CATALOGO_APPS } from './catalogoApps'

/**
 * App oficial: do catálogo e ligado no endereço do próprio fornecedor (GitHub, Atlassian…),
 * ou o GitHub pelo app do broto. Só nele a marcação de leitura do servidor vale sem a pessoa marcar.
 */
export function appOficial(c: Pick<Conexao, 'app' | 'url' | 'transporte' | 'autenticacao'>): boolean {
  if (c.autenticacao === 'github-app') return true
  if (c.transporte !== 'http' || c.app === 'mcp') return false
  const cat = CATALOGO_APPS.find((x) => x.id === c.app)
  if (!cat || cat.transporte !== 'http') return false
  try {
    const a = new URL(c.url)
    // o endereço padrão ou um dos regionais do próprio fornecedor (ex.: Datadog EU)
    const origens = [cat.url, ...(cat.enderecos ?? []).map((e) => e.url)].map((u) => new URL(u).origin)
    return a.protocol === 'https:' && origens.includes(a.origin)
  } catch {
    return false
  }
}

/**
 * Vale como leitura: a pessoa marcou, ou o app é oficial e o servidor diz que só lê e não apaga.
 * Desmarcar (leituraDaPessoa false) sempre vence; se a definição mudou (alterada), nada vale como leitura até a pessoa rever.
 */
export function valeLeitura(c: Conexao, t: FerramentaApp): boolean {
  if (t.leituraDaPessoa === false || !t.impressao) return false
  if (t.leituraDaPessoa && !t.alterada) return true
  return appOficial(c) && t.soLeitura && !t.destrutiva && !t.alterada
}
