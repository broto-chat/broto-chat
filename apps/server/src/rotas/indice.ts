import type { Area } from '../http/contexto'
import { rotas as erros } from './erros'
import { rotas as preferencias } from './preferencias'

export const AREAS: Area[] = [erros, preferencias]
