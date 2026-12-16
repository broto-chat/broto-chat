/**
 * Hora e data para gente ler, sempre no fuso do workspace. O servidor roda em UTC: sem o fuso,
 * "volto às 20:02" saía três horas à frente em São Paulo, e o agente repetia o horário errado.
 */

const FUSO_PADRAO = 'America/Sao_Paulo'

function formata(ms: number, fuso: string, o: Intl.DateTimeFormatOptions) {
  try {
    return new Intl.DateTimeFormat('pt-BR', { ...o, timeZone: fuso || FUSO_PADRAO }).format(new Date(ms))
  } catch {
    return new Intl.DateTimeFormat('pt-BR', { ...o, timeZone: FUSO_PADRAO }).format(new Date(ms))
  }
}

/** "17:02" */
export const horaNoFuso = (ms: number, fuso: string) =>
  formata(ms, fuso, { hour: '2-digit', minute: '2-digit' })

/** "16/12/2026, 17:02" */
export const dataHoraNoFuso = (ms: number, fuso: string) =>
  formata(ms, fuso, { dateStyle: 'short', timeStyle: 'short' })

/** "16/12/2026" */
export const dataNoFuso = (ms: number, fuso: string) => formata(ms, fuso, { dateStyle: 'short' })

/** "terça-feira, 16 de dezembro de 2026 às 17:02" */
export const agoraPorExtenso = (ms: number, fuso: string) =>
  formata(ms, fuso, { dateStyle: 'full', timeStyle: 'short' })

/**
 * "17:02", ou "amanhã às 09:00", ou "18/12 às 09:00": o dia só aparece quando não é hoje, no
 * fuso. Para dizer quando algo volta ou vence sem deixar dúvida de que dia é.
 */
export function quandoNoFuso(ms: number, fuso: string, agora = Date.now()) {
  const dia = (t: number) => formata(t, fuso, { year: 'numeric', month: '2-digit', day: '2-digit' })
  const hora = horaNoFuso(ms, fuso)
  if (dia(ms) === dia(agora)) return hora
  if (dia(ms) === dia(agora + 24 * 3_600_000)) return `amanhã às ${hora}`
  return `${formata(ms, fuso, { day: '2-digit', month: '2-digit' })} às ${hora}`
}
