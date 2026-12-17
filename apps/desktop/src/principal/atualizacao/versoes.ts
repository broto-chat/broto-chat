const numeros = (v: string) =>
  v
    .replace(/^v/, '')
    .split('-')[0]
    ?.split('.')
    .map((n) => Number(n) || 0) ?? []

export function maisNova(a: string, b: string) {
  const x = numeros(a)
  const y = numeros(b)
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0)
  return false
}

const limpa = (v: string) => v.replace(/^v/, '')
const MAXIMO = 10

export function valeInstalar(versao: string, atual: string, recusadas: readonly string[]) {
  return maisNova(versao, atual) && !recusadas.map(limpa).includes(limpa(versao))
}

export function recusa(recusadas: readonly string[], versao: string) {
  const v = limpa(versao)
  return [...recusadas.map(limpa).filter((x) => x !== v), v].slice(-MAXIMO)
}

export function aceitaDeNovo(recusadas: readonly string[], versao: string) {
  const v = limpa(versao)
  return recusadas.map(limpa).filter((x) => x !== v)
}

export function recusasValendo(recusadas: readonly string[], atual: string) {
  return recusadas.map(limpa).filter((x) => maisNova(x, atual))
}

export function desfeitaDepoisDeTentar<T extends { de: string }>(desfeita: T | null, versao: string) {
  return desfeita && limpa(desfeita.de) === limpa(versao) ? null : desfeita
}
