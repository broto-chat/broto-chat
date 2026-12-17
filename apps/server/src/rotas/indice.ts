import type { Area } from '../http/contexto'
import { rotas as cofre } from './cofre'
import { rotas as erros } from './erros'
import { rotas as preferencias } from './preferencias'
import { rotas as wiki } from './wiki'

export const AREAS: Area[] = [cofre, erros, preferencias, wiki]
