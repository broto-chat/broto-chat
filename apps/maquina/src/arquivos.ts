/**
 * Os arquivos do agente na máquina (ADR 0083): as ferramentas de arquivo leem e escrevem aqui, na
 * mesma pasta onde rodam os comandos, e não numa cópia no servidor. Também a pasta compartilhada
 * entre os agentes deste computador.
 */
import { existsSync, lstatSync, mkdirSync, symlinkSync } from 'node:fs'
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'
import { acharArquivos, buscarNoCodigo, type OpcoesBusca } from '@broto/tipos/codigo'

/** Até quanto um arquivo vai e volta pelo protocolo (base64 dentro do JSON). */
export const MAX_ARQUIVO = 10 * 1024 * 1024
/** O nome da pasta compartilhada, dentro da pasta de cada agente. */
export const COMPARTILHADA = 'compartilhada'

/** Caminho dentro da pasta do agente; nunca fora dela (a pasta compartilhada entra pelo link). */
export function dentroDaPasta(pasta: string, caminho: string) {
  const alvo = resolve(pasta, caminho || '.')
  const rel = relative(pasta, alvo)
  if (rel.startsWith('..') || resolve(pasta, rel) !== alvo) throw new Error('caminho fora da pasta do agente')
  return alvo
}

/**
 * A pasta compartilhada do computador (`<raiz>/compartilhada`) aparece como `compartilhada/` na
 * pasta do agente. Um nome que já existe na pasta do agente fica como está.
 */
export function ligaCompartilhada(raiz: string, pastaDoAgente: string) {
  const comum = join(raiz, COMPARTILHADA)
  mkdirSync(comum, { recursive: true })
  const link = join(pastaDoAgente, COMPARTILHADA)
  try {
    lstatSync(link)
    return
  } catch {}
  try {
    symlinkSync(comum, link, process.platform === 'win32' ? 'junction' : 'dir')
  } catch {
    // sistema sem link (ou sem permissão): o agente segue sem a pasta compartilhada
  }
}

export type OrdemArquivo =
  | { acao: 'listar'; caminho: string }
  | { acao: 'ler'; caminho: string }
  | { acao: 'escrever'; caminho: string; base64: string }
  | { acao: 'existe'; caminho: string }
  | ({ acao: 'buscar'; caminho: string } & OpcoesBusca)
  | { acao: 'achar'; caminho: string; padrao: string }

export async function arquivo(pasta: string, o: OrdemArquivo) {
  const alvo = dentroDaPasta(pasta, o.caminho)
  if (o.acao === 'existe') return { existe: existsSync(alvo) }
  if (o.acao === 'listar') {
    await mkdir(alvo, { recursive: true })
    const itens = await readdir(alvo, { withFileTypes: true })
    return {
      itens: itens.slice(0, 1000).map((i) => ({
        nome: i.name,
        pasta: i.isDirectory() || (i.isSymbolicLink() && existsSync(join(alvo, i.name, '.'))),
      })),
      total: itens.length,
    }
  }
  if (o.acao === 'ler') {
    const info = await stat(alvo)
    if (!info.isFile()) throw new Error('não é um arquivo')
    if (info.size > MAX_ARQUIVO) throw new Error('arquivo maior que 10 MB')
    return { base64: (await readFile(alvo)).toString('base64'), tamanho: info.size }
  }
  if (o.acao === 'buscar') {
    const { acao: _, caminho: __, ...opcoes } = o
    return buscarNoCodigo(pasta, alvo, opcoes)
  }
  if (o.acao === 'achar') return acharArquivos(pasta, alvo, o.padrao)
  if (o.acao !== 'escrever') throw new Error(`ordem de arquivo desconhecida: ${(o as { acao: string }).acao}`)
  const dados = Buffer.from(o.base64, 'base64')
  if (dados.length > MAX_ARQUIVO) throw new Error('arquivo maior que 10 MB')
  await mkdir(dirname(alvo), { recursive: true })
  await writeFile(alvo, dados)
  return { tamanho: dados.length }
}
