/**
 * Os ícones lisos: uma forma numa cor do agente, guardados como `icone:<forma>:<cor>`. A pessoa usa
 * no perfil; o workspace usa como símbolo enquanto não tem logo. O Broto fica só para pessoas:
 * vários workspaces com o mascote na tela não se distinguem.
 */
export const FORMAS_DE_ICONE = [
  'mascote',
  'folha',
  'circulo',
  'quadrado',
  'triangulo',
  'losango',
  'hexagono',
  'estrela',
  'coracao',
  'gota',
  'lua',
  'raio',
  'flor',
  'sol',
  'nuvem',
] as const
export type FormaDeIcone = (typeof FORMAS_DE_ICONE)[number]

/** As cores do agente que ficam bem nos dois temas (o creme some no tema claro). */
export const CORES_DE_ICONE = [
  'vert',
  'bleu',
  'turquoise',
  'violet',
  'rose',
  'rouge',
  'orange',
  'ambre',
  'ouro',
  'brun',
  'gris',
  'encre',
] as const
export type CorDeIcone = (typeof CORES_DE_ICONE)[number]

export interface IconeLiso {
  forma: FormaDeIcone
  cor: CorDeIcone
}

/** todas menos o Broto, que é a primeira da lista */
export const FORMAS_DE_WORKSPACE = FORMAS_DE_ICONE.slice(1) as [
  Exclude<FormaDeIcone, 'mascote'>,
  ...Exclude<FormaDeIcone, 'mascote'>[],
]

export const codigoDoIcone = (i: IconeLiso) => `icone:${i.forma}:${i.cor}`

/** Lê `icone:<forma>:<cor>`; qualquer outra coisa (foto, vazio, forma que não existe) dá null. */
export function leIcone(codigo: string | null | undefined): IconeLiso | null {
  const [tipo, forma = '', cor = ''] = codigo?.split(':') ?? []
  if (tipo !== 'icone') return null
  if (!(FORMAS_DE_ICONE as readonly string[]).includes(forma)) return null
  if (!(CORES_DE_ICONE as readonly string[]).includes(cor)) return null
  return { forma: forma as FormaDeIcone, cor: cor as CorDeIcone }
}

/** Um símbolo de workspace válido: um ícone que não é o Broto. */
export const simboloDeWorkspaceValido = (codigo: string) => {
  const i = leIcone(codigo)
  return !!i && i.forma !== 'mascote'
}

/** o item da lista na fração `n` (0 a 1); fora dela, o primeiro */
const escolhe = <T>(lista: readonly [T, ...T[]], n: number): T =>
  lista[Math.floor(n * lista.length) % lista.length] ?? lista[0]

/** O símbolo de um workspace novo: forma e cor ao acaso, nunca o Broto. */
export const simboloAleatorio = (sorteio: () => number = Math.random) =>
  codigoDoIcone({ forma: escolhe(FORMAS_DE_WORKSPACE, sorteio()), cor: escolhe(CORES_DE_ICONE, sorteio()) })

/** O símbolo de um workspace antigo, que nasceu sem: tirado do id, o mesmo em todo lugar. */
export function simboloDoId(id: string): IconeLiso {
  // FNV-1a: ids com o mesmo começo (gerados em sequência) ainda caem em símbolos diferentes
  let h = 0x811c9dc5
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0
  const forma = (h % FORMAS_DE_WORKSPACE.length) / FORMAS_DE_WORKSPACE.length
  const cor = (Math.floor(h / FORMAS_DE_WORKSPACE.length) % CORES_DE_ICONE.length) / CORES_DE_ICONE.length
  return { forma: escolhe(FORMAS_DE_WORKSPACE, forma), cor: escolhe(CORES_DE_ICONE, cor) }
}
