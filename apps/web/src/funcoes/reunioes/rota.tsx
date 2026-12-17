import { useIntervalo } from '../../ganchos/tempo'
import { AvisoReuniaoComecando, LembreteReuniao, Reunioes } from '../../telas/Reunioes'
import type { Funcao, RotaDaFuncao } from '../funcao'
import { reenviaGuardados } from './gravaReuniao'
import { useReuniaoNoApp } from './reuniaoNoApp'

const tela: RotaDaFuncao['tela'] = (p) => <Reunioes id={p.id} />

export const funcao: Funcao = {
  ids: ['reunioes', 'reuniao'],
  paginas: [{ nome: 'reunioes', prefixos: ['/reunioes'] }],
  rotas: [
    { padrao: '/reunioes', tela },
    { padrao: '/reunioes/:id', tela },
  ],
  faixas: [AvisoReuniaoComecando, LembreteReuniao],
  useNaCasca: () => {
    useReuniaoNoApp()
    useIntervalo(() => void reenviaGuardados().catch(() => 0), 120_000, true)
  },
}
