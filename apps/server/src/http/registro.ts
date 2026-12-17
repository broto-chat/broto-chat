import { AREAS } from '../rotas/indice'
import type { Contexto } from './contexto'

type Devolvido<A> = A extends (ctx: Contexto) => infer R ? (R extends object ? R : never) : never

type Juntos<U> = (U extends unknown ? (x: U) => void : never) extends (x: infer I) => void ? I : never

export type Fundo = Juntos<Devolvido<(typeof AREAS)[number]>>

export function registraRotas(ctx: Contexto): Fundo {
  const fundo = {}
  for (const area of AREAS) Object.assign(fundo, area(ctx))
  return fundo as Fundo
}
