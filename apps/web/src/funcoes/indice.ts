import { funcao as agente } from './agente/rota'
import { funcao as ajustes } from './ajustes/rota'
import { funcao as biblioteca } from './biblioteca/rota'
import { funcao as caixa } from './caixa/rota'
import { funcao as conversa } from './conversa/rota'
import { funcao as equipe } from './equipe/rota'
import type { Funcao } from './funcao'
import { funcao as novoAgente } from './novo-agente/rota'
import { funcao as reunioes } from './reunioes/rota'
import { funcao as trabalho } from './trabalho/rota'

export const FUNCOES: Funcao[] = [
  agente,
  ajustes,
  biblioteca,
  caixa,
  conversa,
  equipe,
  novoAgente,
  reunioes,
  trabalho,
]
