/**
 * Se o computador do agente está no ar, a partir do que o servidor sabe dele: a conexão aberta,
 * a última vez que ele deu sinal de vida e como a última conexão caiu.
 */
export type SituacaoMaquina = 'ligada' | 'dormindo' | 'fora'

/** Conexão aberta e calada por mais que isto: o computador dormiu e a conexão ficou pendurada. */
export const SILENCIO_MS = 90_000
/** Caiu sem aviso há menos que isto: provavelmente dormindo e volta ao acordar. Depois, fora. */
export const DORMINDO_ATE_MS = 30 * 60_000

export interface SinaisDaMaquina {
  /** há uma conexão aberta com o servidor agora */
  conectada: boolean
  /** a última vez que a máquina deu sinal de vida (mensagem, resposta ou pong) */
  vistaEm: number | null
  /** a última conexão caiu sem fechar (rede, sono, energia), não por desligar de propósito */
  saiuSemAviso: boolean
}

export function situacaoDaMaquina(s: SinaisDaMaquina, agora: number): SituacaoMaquina {
  const calada = s.vistaEm === null ? Number.POSITIVE_INFINITY : agora - s.vistaEm
  if (s.conectada) return calada > SILENCIO_MS ? 'dormindo' : 'ligada'
  if (s.saiuSemAviso && calada <= DORMINDO_ATE_MS) return 'dormindo'
  return 'fora'
}

/**
 * Fechamento da conexão que não foi de propósito. 1006 é a conexão que morreu sem fechar; 1011 é
 * erro do outro lado. Os demais são a máquina ou o servidor fechando (desligar, trocar de conexão,
 * reconectar ao acordar).
 */
export function caiuSemAviso(codigo: number | undefined): boolean {
  return codigo === 1006 || codigo === 1011 || codigo === undefined
}

const tempo = (ms: number) => {
  const s = Math.max(1, Math.round(ms / 1000))
  if (s < 60) return s === 1 ? '1 segundo' : `${s} segundos`
  const m = Math.round(s / 60)
  return m === 1 ? '1 minuto' : `${m} minutos`
}

function quando(em: number, agora: number, fuso: string): string {
  const hora = new Intl.DateTimeFormat('pt-BR', {
    timeZone: fuso,
    hour: '2-digit',
    minute: '2-digit',
  }).format(em)
  const dia = (t: number) =>
    new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, day: '2-digit', month: '2-digit' }).format(t)
  return dia(em) === dia(agora) ? hora : `${dia(em)} às ${hora}`
}

/** O motivo, para a conversa, de um trabalho que precisava do computador e não pôde esperar mais. */
export function motivoMaquinaFora(d: {
  situacao: SituacaoMaquina
  vistaEm: number | null
  esperouMs: number
  agora: number
  fuso: string
}): string {
  const tentei = `Tentei por ${tempo(d.esperouMs)}.`
  if (d.vistaEm === null) return `O computador do agente ainda não ligou nenhuma vez. ${tentei}`
  const desde = quando(d.vistaEm, d.agora, d.fuso)
  if (d.situacao === 'dormindo')
    return `O computador do agente parece estar dormindo desde ${desde}. Esperei ${tempo(d.esperouMs)} e ele não acordou.`
  return `O computador do agente está fora do ar desde ${desde}. ${tentei}`
}
