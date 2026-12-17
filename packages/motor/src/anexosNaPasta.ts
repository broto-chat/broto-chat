import type { Banco } from '@broto/db'
import { TabelaAnexos } from '@broto/db/anexosDaHabilidade'
import { type Habilidade, pastaDaHabilidade } from '@broto/tipos'

const MAX_NO_TEXTO = 20_000

export async function anexosNaPasta(
  db: Banco,
  h: Pick<Habilidade, 'id' | 'nome'>,
  escrever: (caminho: string, dados: Buffer) => Promise<void>,
): Promise<string> {
  const anexos = new TabelaAnexos(db).lista(h.id)
  if (!anexos.length) return ''
  const pasta = pastaDaHabilidade(h.nome)
  const nomes = anexos.map((a) => a.caminho).join(', ')
  try {
    for (const a of anexos) await escrever(`${pasta}/${a.caminho}`, Buffer.from(a.conteudo, 'utf8'))
    return `\n\nOs arquivos desta habilidade estão na sua pasta, em ${pasta}/: ${nomes}. Onde os passos citam um desses caminhos, use essa pasta.`
  } catch {
    const juntos = anexos.map((a) => `--- ${a.caminho}\n${a.conteudo}`).join('\n')
    return juntos.length <= MAX_NO_TEXTO
      ? `\n\nNão deu para pôr os arquivos desta habilidade na sua pasta. Eles são:\n${juntos}`
      : `\n\nEsta habilidade tem arquivos (${nomes}), mas não deu para pô-los na sua pasta agora.`
  }
}
