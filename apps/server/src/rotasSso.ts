import type { Banco } from '@broto/db'
import type { Workspace } from '@broto/tipos'
import { dominioDe } from './sso'

/** O nome do segredo do cliente OIDC no cofre de segredos do workspace. */
export const SEGREDO_SSO = 'sso:segredo'

/**
 * Workspaces que entram pelo SSO com este domínio de e-mail: só o que provou o domínio por DNS
 * (#688). Sem prova, o domínio não exige SSO nem aparece na descoberta.
 */
export function workspacesDoDominio(db: Banco, email: string): Workspace[] {
  const d = dominioDe(email)
  if (!d) return []
  const dono = db.donoDoDominioSso(d)
  if (!dono) return []
  return db
    .workspacesComSso()
    .filter((w) => w.id === dono && w.ajustes.sso.ativo && w.ajustes.sso.dominios.includes(d))
}
