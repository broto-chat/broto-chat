export interface AnexoDaHabilidade {
  caminho: string
  conteudo: string
}

export const LIMITES_ANEXOS = { arquivos: 30, bytes: 100_000, total: 400_000, caminho: 200 }

const EXTENSOES_DE_TEXTO = new Set([
  'md',
  'txt',
  'sh',
  'bash',
  'py',
  'js',
  'mjs',
  'cjs',
  'ts',
  'json',
  'yaml',
  'yml',
  'toml',
  'sql',
  'rb',
  'go',
  'rs',
  'html',
  'css',
  'csv',
  'xml',
  'tpl',
  'j2',
])

export function anexoAceito(caminho: string): boolean {
  if (!caminho || caminho.length > LIMITES_ANEXOS.caminho) return false
  if (caminho.startsWith('/') || caminho.includes('\\')) return false
  const partes = caminho.split('/')
  if (partes.some((p) => !p || p === '.' || p === '..' || p.startsWith('.'))) return false
  const nome = (partes[partes.length - 1] ?? '').toLowerCase()
  if (nome === 'skill.md') return false
  const ponto = nome.lastIndexOf('.')
  return ponto > 0 && EXTENSOES_DE_TEXTO.has(nome.slice(ponto + 1))
}

export function filtraAnexos(lista: AnexoDaHabilidade[]): {
  aceitos: AnexoDaHabilidade[]
  fora: { caminho: string; motivo: string }[]
} {
  const aceitos: AnexoDaHabilidade[] = []
  const fora: { caminho: string; motivo: string }[] = []
  const vistos = new Set<string>()
  const bytes = new TextEncoder()
  let total = 0
  for (const a of [...lista].sort((x, y) => x.caminho.localeCompare(y.caminho))) {
    const tamanho = bytes.encode(a.conteudo).length
    const motivo = !anexoAceito(a.caminho)
      ? 'só arquivos de texto, num caminho dentro da pasta da habilidade'
      : vistos.has(a.caminho)
        ? 'repetido'
        : a.conteudo.includes('\u0000')
          ? 'não é texto'
          : tamanho > LIMITES_ANEXOS.bytes
            ? `passa de ${LIMITES_ANEXOS.bytes / 1000} KB`
            : aceitos.length >= LIMITES_ANEXOS.arquivos
              ? `a habilidade já tem ${LIMITES_ANEXOS.arquivos} arquivos`
              : total + tamanho > LIMITES_ANEXOS.total
                ? `os arquivos somados passam de ${LIMITES_ANEXOS.total / 1000} KB`
                : ''
    if (motivo) {
      fora.push({ caminho: a.caminho, motivo })
      continue
    }
    vistos.add(a.caminho)
    total += tamanho
    aceitos.push(a)
  }
  return { aceitos, fora }
}

export const pastaDaHabilidade = (nome: string) => `.habilidades/${nome}`
