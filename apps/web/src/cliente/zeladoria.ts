import type { PainelZeladoria } from '@broto/tipos'
import { pede } from './api'

export const zeladoria = {
  painel: (ws: string) => pede<PainelZeladoria>('GET', `/w/${ws}/zeladoria`),
  liga: (ws: string, ligada: boolean) => pede<PainelZeladoria>('PUT', `/w/${ws}/zeladoria`, { ligada }),
}
