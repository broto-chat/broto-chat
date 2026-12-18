import type { Ordem } from '@broto/tipos'
import {
  acharArquivos,
  buscarNoCodigo,
  mostraAchar,
  mostraBusca,
  type OpcoesBusca,
  type ResultadoAchar,
  type ResultadoBusca,
  trecho,
  trocaNoTexto,
} from '@broto/tipos/codigo'
import { arquivosDe, type Contexto, dentro, type Ferramenta } from './comum'

const LIMITE_DE_LEITURA = 20_000
const ESPERA_DA_MAQUINA_MS = 60_000

const texto = (v: unknown, padrao = '') => (typeof v === 'string' ? v : padrao)
const numero = (v: unknown) => {
  const n = typeof v === 'string' && v.trim() ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined
}
const objeto = (props: Record<string, unknown>, obrigatorios: string[]) => ({
  type: 'object',
  properties: props,
  required: obrigatorios,
})
const str = (descricao: string) => ({ type: 'string', description: descricao })

function semBuscaNaMaquinaAntiga(erro: unknown): never {
  const msg = (erro as Error).message
  if (/desconhecida|base64|first argument/i.test(msg))
    throw new Error(
      'o programa do seu computador ainda não tem esta busca (ele se atualiza quando religa); por enquanto, use rodar_comando com grep ou find',
    )
  throw erro
}

function pedeNaMaquina<T>(
  ctx: Contexto,
  ordem: { acao: 'buscar' | 'achar'; caminho: string } & Record<string, unknown>,
) {
  const m = ctx.maquina
  if (!m) throw new Error('sem máquina')
  if (!m.central.ligada(m.id)) throw new Error('a sua máquina está desligada agora')
  dentro(ctx.pasta, ordem.caminho)
  return m.central
    .pede<T>(m.id, { tipo: 'arquivo', agente: ctx.agente.id, ...ordem } as Ordem, ESPERA_DA_MAQUINA_MS)
    .catch(semBuscaNaMaquinaAntiga)
}

const buscaNaPasta = (ctx: Contexto, caminho: string, opcoes: OpcoesBusca) =>
  ctx.maquina
    ? pedeNaMaquina<ResultadoBusca>(ctx, { ...opcoes, acao: 'buscar', caminho })
    : buscarNoCodigo(ctx.pasta, dentro(ctx.pasta, caminho), opcoes)

const achaNaPasta = (ctx: Contexto, caminho: string, padrao: string) =>
  ctx.maquina
    ? pedeNaMaquina<ResultadoAchar>(ctx, { acao: 'achar', caminho, padrao })
    : acharArquivos(ctx.pasta, dentro(ctx.pasta, caminho), padrao)

export const ORDEM = 13

export const ferramentas: Ferramenta[] = [
  {
    nome: 'ler_arquivo',
    grupo: 'arquivos',
    nivel: 'ler',
    descricao:
      'Lê um arquivo de texto do seu computador. Arquivo grande vem em trechos: diga de_linha e linhas, ou ache o ponto antes com buscar_no_codigo.',
    parametros: objeto(
      {
        caminho: str('caminho relativo à sua pasta'),
        de_linha: { type: 'number', description: 'a primeira linha do trecho (começa em 1)' },
        linhas: { type: 'number', description: 'quantas linhas ler, até 2000' },
      },
      ['caminho'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Ler ${texto(a.caminho)}`,
    deFora: (a) => `arquivo ${texto(a.caminho)}`,
    async executa(ctx, a) {
      const conteudo = (await arquivosDe(ctx).ler(texto(a.caminho))).toString('utf8')
      return trecho(conteudo, LIMITE_DE_LEITURA, numero(a.de_linha), numero(a.linhas))
    },
  },
  {
    nome: 'buscar_no_codigo',
    grupo: 'arquivos',
    nivel: 'ler',
    descricao:
      'Procura um texto dentro dos arquivos da sua pasta, como o grep, e devolve arquivo, linha e o trecho. Use antes de ler arquivos inteiros. Pula ocultos, node_modules, build, binários e arquivos com cara de chave ou senha.',
    parametros: objeto(
      {
        padrao: str('o texto a procurar, como está escrito'),
        regex: { type: 'boolean', description: 'o padrão é uma expressão regular' },
        pasta: str('a pasta ou o arquivo onde procurar; a sua pasta inteira quando falta'),
        arquivos: str('só arquivos com este nome, como *.ts ou src/**/*.tsx'),
        ignorar_maiusculas: { type: 'boolean' },
        contexto: { type: 'number', description: 'linhas antes e depois de cada achado, até 5' },
        max: { type: 'number', description: 'quantos achados, até 200; padrão 100' },
      },
      ['padrao'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Buscar "${texto(a.padrao)}"${a.pasta ? ` em ${texto(a.pasta)}` : ''}`,
    deFora: (a) => `busca por ${texto(a.padrao)}`,
    async executa(ctx, a) {
      const padrao = texto(a.padrao)
      const r = await buscaNaPasta(ctx, texto(a.pasta, '.'), {
        padrao,
        regex: a.regex === true,
        arquivos: texto(a.arquivos) || undefined,
        ignorarMaiusculas: a.ignorar_maiusculas === true,
        contexto: numero(a.contexto),
        max: numero(a.max),
      })
      return mostraBusca(r, padrao)
    },
  },
  {
    nome: 'achar_arquivos',
    grupo: 'arquivos',
    nivel: 'ler',
    descricao:
      'Acha arquivos pelo nome em todas as subpastas, como **/*.test.ts ou src/**/Botao*. Mais barato que listar pasta por pasta.',
    parametros: objeto(
      {
        padrao: str('o nome com * e **, como **/*.ts'),
        pasta: str('onde procurar; a sua pasta inteira quando falta'),
      },
      ['padrao'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Achar ${texto(a.padrao)}`,
    async executa(ctx, a) {
      return mostraAchar(await achaNaPasta(ctx, texto(a.pasta, '.'), texto(a.padrao)))
    },
  },
  {
    nome: 'editar_arquivo',
    grupo: 'arquivos',
    nivel: 'escrever',
    descricao:
      'Troca um trecho exato de um arquivo de texto por outro, sem reescrever o resto. Use para mudar parte de um arquivo; escrever_arquivo é para criar ou substituir inteiro. O trecho tem de aparecer uma vez só: inclua linhas em volta até ele ficar único.',
    parametros: objeto(
      {
        caminho: str('caminho relativo à sua pasta'),
        trocar: str('o trecho como está no arquivo, com espaços e quebras de linha'),
        por: str('o trecho novo'),
        todas: { type: 'boolean', description: 'troca todas as vezes que o trecho aparece' },
      },
      ['caminho', 'trocar', 'por'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Editar ${texto(a.caminho)}`,
    async executa(ctx, a) {
      const arquivos = arquivosDe(ctx)
      const caminho = texto(a.caminho)
      const atual = (await arquivos.ler(caminho)).toString('utf8')
      const r = trocaNoTexto(atual, texto(a.trocar), texto(a.por), a.todas === true)
      await arquivos.escrever(caminho, Buffer.from(r.texto, 'utf8'))
      return r.trocas === 1
        ? `Editei ${caminho} na linha ${r.linhas[0]}.`
        : `Editei ${caminho}: ${r.trocas} trocas (linhas ${r.linhas.slice(0, 10).join(', ')}).`
    },
  },
]
