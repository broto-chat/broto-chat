import { usePreferencia } from './preferencia'

export const VELOCIDADES = ['0.75', '1', '1.25', '1.5', '2'] as const
export type Velocidade = (typeof VELOCIDADES)[number]

export function usePreferenciaDeFala() {
  const [voz, setVoz] = usePreferencia('fala-voz', 0)
  const [velocidade, setVelocidade] = usePreferencia<Velocidade>('fala-velocidade', '1')
  return { voz, setVoz, velocidade, setVelocidade }
}
