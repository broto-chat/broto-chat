import { createHash, type Hash } from 'node:crypto'

const ESPACOS = new Set([0x20, 0x09, 0x0a, 0x0b, 0x0c, 0x0d])

const semEspacos = (linha: Buffer) => Buffer.from(linha.filter((b) => !ESPACOS.has(b)))

const comeca = (linha: Buffer, prefixo: string) =>
  linha.length >= prefixo.length && linha.subarray(0, prefixo.length).toString('latin1') === prefixo

const ehLetra = (b: number | undefined) =>
  b !== undefined && ((b >= 0x41 && b <= 0x5a) || (b >= 0x61 && b <= 0x7a))

function linhasDe(diff: Buffer): Buffer[] {
  const linhas: Buffer[] = []
  let inicio = 0
  for (let i = 0; i < diff.length; i++)
    if (diff[i] === 0x0a) {
      linhas.push(diff.subarray(inicio, i + 1))
      inicio = i + 1
    }
  if (inicio < diff.length) linhas.push(diff.subarray(inicio))
  return linhas
}

function cabecalhoDoTrecho(linha: string): { antes: number; depois: number } {
  const m = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))?/.exec(linha)
  if (!m) return { antes: 0, depois: 0 }
  return { antes: m[1] === undefined ? 1 : Number(m[1]), depois: m[2] === undefined ? 1 : Number(m[2]) }
}

export function patchId(diff: string | Buffer): string | null {
  const entrada = typeof diff === 'string' ? Buffer.from(diff) : diff
  const soma = new Uint8Array(20)
  let hash: Hash = createHash('sha1')
  const fecha = () => {
    const h = hash.digest()
    hash = createHash('sha1')
    let vai = 0
    for (let i = 0; i < 20; i++) {
      vai += (soma[i] ?? 0) + (h[i] ?? 0)
      soma[i] = vai & 0xff
      vai >>= 8
    }
  }
  let tamanho = 0
  let antes = -1
  let depois = -1
  let binario = false
  let objAntes = ''
  let objDepois = ''
  for (const linha of linhasDe(entrada)) {
    if (comeca(linha, '\\ ') && linha.length > 12) continue
    if (!tamanho && !comeca(linha, 'diff ')) continue
    if (antes === -1) {
      if (comeca(linha, 'GIT binary patch') || comeca(linha, 'Binary files')) {
        binario = true
        antes = 0
        hash.update(objAntes)
        hash.update(objDepois)
        fecha()
        continue
      }
      if (comeca(linha, 'index ')) {
        const texto = linha.toString('latin1')
        const ponto = texto.indexOf('..')
        if (ponto >= 0) {
          const espaco = texto.indexOf(' ', ponto)
          const fim = espaco >= 0 ? espaco : texto.length - 1
          objAntes = texto.slice(6, ponto)
          objDepois = texto.slice(ponto + 2, fim)
        }
        continue
      }
      if (comeca(linha, '--- ')) {
        antes = 1
        depois = 1
      } else if (!ehLetra(linha[0])) break
    }
    if (binario) {
      if (comeca(linha, 'diff ')) {
        binario = false
        antes = -1
      }
      continue
    }
    if (antes === 0 && depois === 0) {
      if (comeca(linha, '@@ -')) {
        const t = cabecalhoDoTrecho(linha.toString('latin1'))
        antes = t.antes
        depois = t.depois
        continue
      }
      if (!comeca(linha, 'diff ')) break
      fecha()
      antes = -1
      depois = -1
    }
    const primeiro = linha[0]
    if (primeiro === 0x2d || primeiro === 0x20) antes--
    if (primeiro === 0x2b || primeiro === 0x20) depois--
    const limpa = semEspacos(linha)
    tamanho += limpa.length
    hash.update(limpa)
  }
  if (!tamanho) return null
  fecha()
  return Buffer.from(soma).toString('hex')
}
