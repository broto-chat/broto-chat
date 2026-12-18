import { aleatorio } from './sso'

export const hashTokenScim = (t: string) => new Bun.CryptoHasher('sha256').update(t).digest('hex')
export const novoTokenScim = () => `scim_${aleatorio(32)}`
