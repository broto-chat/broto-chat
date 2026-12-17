import { STATE_BY_ID } from './motor/acoes'
import type { Motor, Olhar, Quadro } from './motor/motor'

export function amostraDoMotor(motor: Motor, olhar: Olhar | null, t: number): Quadro {
  const segue = STATE_BY_ID.get(motor.state)?.baseFace || motor.reacaoEm(t)?.segue
  motor.mira(segue ? olhar : null, t)
  return motor.amostra(t)
}
