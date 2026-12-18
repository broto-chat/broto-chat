import { extname } from 'node:path'
import {
  arquivosDe,
  entregaDoArquivo,
  type Ferramenta,
  obj,
  str,
  TIPOS_DE_IMAGEM,
  tamanhoLegivel,
  texto,
} from './comum'

export const ORDEM = 1

export const ferramentas: Ferramenta[] = [
  {
    nome: 'listar_arquivos',
    grupo: 'arquivos',
    nivel: 'ler',
    descricao: 'Lista os arquivos de uma pasta do seu computador (a sua pasta de trabalho).',
    parametros: obj({ pasta: str('subpasta, opcional') }),
    risco: () => 'baixo',
    titulo: (a) => `Listar ${texto(a.pasta, 'a pasta')}`,
    async executa(ctx, a) {
      const itens = await arquivosDe(ctx).listar(texto(a.pasta, '.'))
      if (!itens.length) return '(pasta vazia)'
      return itens.map((i) => (i.pasta ? `${i.nome}/` : i.nome)).join('\n')
    },
  },
  {
    nome: 'ver_imagem',
    grupo: 'arquivos',
    nivel: 'ler',
    descricao:
      'Olha uma imagem da sua pasta (PNG, JPEG, WebP ou GIF, até 5 MB), por exemplo uma foto ou um print que ' +
      'a pessoa anexou em recebidos/. Você vê a imagem no resultado.',
    parametros: obj({ caminho: str('caminho relativo à sua pasta') }, ['caminho']),
    risco: () => 'baixo',
    titulo: (a) => `Ver ${texto(a.caminho)}`,
    async executa(ctx, a) {
      const caminho = texto(a.caminho)
      const tipo = TIPOS_DE_IMAGEM[extname(caminho).toLowerCase()]
      if (!tipo) throw new Error('só PNG, JPEG, WebP ou GIF')
      const dados = await arquivosDe(ctx).ler(caminho)
      if (dados.length > 5 * 1024 * 1024) throw new Error('imagem maior que 5 MB')
      return {
        texto: `Imagem ${caminho} (${tamanhoLegivel(dados.length)}).`,
        imagem: dados.toString('base64'),
        imagemTipo: tipo,
      }
    },
  },
  {
    nome: 'escrever_arquivo',
    grupo: 'arquivos',
    nivel: 'escrever',
    descricao: 'Cria ou substitui um arquivo de texto no seu computador.',
    parametros: obj({ caminho: str('caminho relativo à sua pasta'), conteudo: str('conteúdo completo') }, [
      'caminho',
      'conteudo',
    ]),
    risco: () => 'baixo',
    titulo: (a) => `Escrever ${texto(a.caminho)}`,
    async executa(ctx, a) {
      await arquivosDe(ctx).escrever(texto(a.caminho), Buffer.from(texto(a.conteudo), 'utf8'))
      return `Escrevi ${texto(a.caminho)} (${texto(a.conteudo).length} caracteres).`
    },
  },
  {
    nome: 'entregar',
    grupo: 'arquivos',
    nivel: 'escrever',
    descricao:
      'Entrega um arquivo que você criou: ele aparece como cartão na conversa para a pessoa abrir. Use ao terminar um documento, relatório ou planilha.',
    parametros: obj({ caminho: str('arquivo já escrito na sua pasta'), titulo: str('título curto') }, [
      'caminho',
      'titulo',
    ]),
    risco: () => 'baixo',
    titulo: (a) => `Entregar ${texto(a.titulo, texto(a.caminho))}`,
    async executa(ctx, a) {
      const e = await entregaDoArquivo(ctx, texto(a.caminho), texto(a.titulo, texto(a.caminho)))
      return `Entrega criada: ${e.titulo}.`
    },
  },
]
