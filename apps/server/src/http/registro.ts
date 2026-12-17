import { AREAS } from '../rotas/indice'
import type { Contexto } from './contexto'

export function registraRotas(ctx: Contexto) {
  for (const area of AREAS) area(ctx)
}
