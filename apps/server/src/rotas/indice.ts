import type { Area } from '../http/contexto'
import { rotas as auditoria } from './auditoria'
import { rotas as claudeCode } from './claudeCode'
import { rotas as cofre } from './cofre'
import { rotas as entregas } from './entregas'
import { rotas as erros } from './erros'
import { rotas as notas } from './notas'
import { rotas as preferencias } from './preferencias'
import { rotas as push } from './push'
import { rotas as tarefas } from './tarefas'
import { rotas as uso } from './uso'
import { rotas as wiki } from './wiki'
import { rotas as zeladoria } from './zeladoria'

export const AREAS: Area[] = [
  auditoria,
  claudeCode,
  cofre,
  entregas,
  erros,
  notas,
  preferencias,
  push,
  tarefas,
  uso,
  wiki,
  zeladoria,
]
