/**
 * A camada de vida: respirar, piscar e passear o olhar. Tudo funcao pura do
 * tempo, sem estado.
 *
 * As agendas sao sorteadas UMA vez, com semente fixa, e repetidas em ciclo. Ciclos
 * longos (piscadas a cada 60 s, sacadas a cada 47 s, numeros primos entre si com a
 * respiracao) para que ninguem perceba a repeticao.
 */
import { clamp, curvas, frac, sorteio, TAU } from './base'

/* ------------------------------------------------------------ respirar */

/** Respiracao: o corpo cresce na vertical e afina um pouco na horizontal. */
export function respira(t: number, periodo = 3.4, amplitude = 0.013) {
  const s = Math.sin((t / periodo) * TAU)
  return { sx: 1 - amplitude * 0.55 * s, sy: 1 + amplitude * s, y: -amplitude * 0.4 * s }
}

/* ------------------------------------------------------------ piscar */

const CICLO_PISCADA = 60
/** duracoes da piscada, em segundos: fechar rapido, segurar, abrir devagar */
const FECHA = 0.07
const SEGURA = 0.035
const ABRE = 0.12
/** abertura minima: um olho fechado ainda e uma linha */
export const FECHADO = 0.07

const PISCADAS: number[] = (() => {
  const r = sorteio(1907)
  const out: number[] = []
  // a primeira piscada vem depois das poses de vitrine (todas antes de 1,5 s)
  let t = 1.6
  while (t < CICLO_PISCADA - 1) {
    out.push(t)
    // 18% das vezes pisca duas vezes seguidas
    if (r() < 0.18) out.push(t + 0.27)
    t += 1.9 + r() * 2.7
  }
  return out
})()

function formaDaPiscada(dt: number): number {
  if (dt < 0) return 1
  if (dt < FECHA) return 1 - (1 - FECHADO) * curvas.entrada(dt / FECHA)
  if (dt < FECHA + SEGURA) return FECHADO
  const a = dt - FECHA - SEGURA
  if (a < ABRE) return FECHADO + (1 - FECHADO) * curvas.saida(a / ABRE)
  return 1
}

/** Abertura dos olhos pela piscada automatica: 1 aberto, `FECHADO` fechado. */
export function piscada(t: number): number {
  const local = frac(t / CICLO_PISCADA) * CICLO_PISCADA
  let menor = 1
  for (const p of PISCADAS) {
    const dt = local - p
    if (dt < -0.01) break
    if (dt < FECHA + SEGURA + ABRE) menor = Math.min(menor, formaDaPiscada(dt))
  }
  return menor
}

/**
 * Uma piscada feita sob encomenda (piscadinha, entrada de estado): fecha em `inicio`
 * e reabre no seu proprio ritmo.
 */
export const piscadaEm = (t: number, inicio: number) => formaDaPiscada(t - inicio)

/* ------------------------------------------------------------ sacadas */

/**
 * Olhar ocioso em sacadas: o olho para, segura, e PULA para o proximo ponto.
 *
 * O pulo e balistico, rapido e sem flutuar: olho que desliza devagar entre dois
 * pontos parece boiar. Por isso a transicao dura `SALTO` e usa uma saida forte.
 * Entre um ponto e outro, um tremor minimo para o olhar nunca ficar morto.
 */
const CICLO_SACADA = 47
const SALTO = 0.085

interface Fixacao {
  em: number
  guinada: number
  arfagem: number
}

const SACADAS: Fixacao[] = (() => {
  const r = sorteio(2311)
  const out: Fixacao[] = [{ em: 0, guinada: 0, arfagem: 0 }]
  let t = 0.6 + r() * 0.8
  while (t < CICLO_SACADA - 1.2) {
    // um terco das vezes volta para o centro: e para la que um rosto mais olha
    const centro = r() < 0.34
    out.push({
      em: t,
      guinada: centro ? 0 : (r() * 2 - 1) * 0.26,
      arfagem: centro ? 0 : (r() * 2 - 1) * 0.14
    })
    t += 0.7 + r() * 1.9
  }
  out.push({ em: CICLO_SACADA - 0.4, guinada: 0, arfagem: 0 })
  return out
})()

/** Para onde o olhar ocioso aponta no instante `t`, em radianos. */
export function sacada(t: number): { guinada: number; arfagem: number } {
  const local = frac(t / CICLO_SACADA) * CICLO_SACADA
  let i = 0
  while (i + 1 < SACADAS.length && SACADAS[i + 1]!.em <= local) i++
  const atual = SACADAS[i]!
  const anterior = SACADAS[(i - 1 + SACADAS.length) % SACADAS.length]!
  const p = curvas.saidaForte(clamp((local - atual.em) / SALTO))
  const tremor = Math.sin(t * 7.3) * 0.004 + Math.sin(t * 11.9) * 0.003
  return {
    guinada: anterior.guinada + (atual.guinada - anterior.guinada) * p + tremor,
    arfagem: anterior.arfagem + (atual.arfagem - anterior.arfagem) * p + tremor * 0.6
  }
}

/* ------------------------------------------------------------ olhar seguindo */

/** Constante de tempo da perseguicao do olhar, em segundos (~63% do caminho). */
export const PERSEGUE = 0.11
/** Salto de alvo, em radianos, a partir do qual o olho pula em vez de seguir. */
export const PULO = 0.55

/**
 * Um passo da perseguicao suave do olhar, independente da taxa de quadros. Um alvo
 * que se move devagar e seguido; um que teleporta (ponteiro que volta para a
 * janela) e alcancado num pulo, como faz um olho de verdade.
 */
export function persegue(
  atual: { guinada: number; arfagem: number },
  alvo: { guinada: number; arfagem: number },
  dt: number,
  constante = PERSEGUE
) {
  const salto = Math.hypot(alvo.guinada - atual.guinada, alvo.arfagem - atual.arfagem)
  const f = salto > PULO || constante <= 0 ? 1 : 1 - Math.exp(-Math.max(0, dt) / constante)
  return {
    guinada: atual.guinada + (alvo.guinada - atual.guinada) * f,
    arfagem: atual.arfagem + (alvo.arfagem - atual.arfagem) * f
  }
}
