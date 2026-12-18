import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { baixaImagem, buscaNaWeb } from '../buscaWeb'
import { htmlParaTexto } from '../conteudoDeFora'
import { buscaSegura } from '../destinoSeguro'
import { type Ferramenta, LIMITE, obj, rede, str, texto } from './comum'

const mostradas = new Map<string, number>()

export function dicaDePaginaVazia(texto: string, temMaquina: boolean) {
  if (texto.replace(/\s+/g, ' ').trim().length >= 400) return ''
  return temMaquina
    ? '\n\n[Esta página monta o conteúdo no navegador e chegou quase vazia. Abra com navegador_abrir e leia com navegador_ler.]'
    : '\n\n[Esta página monta o conteúdo no navegador e chegou quase vazia. Para ler de verdade, você precisa de um computador com navegador: diga isso à pessoa.]'
}

export const ORDEM = 4

export const ferramentas: Ferramenta[] = [
  {
    nome: 'abrir_pagina',
    grupo: 'web',
    nivel: 'ler',
    descricao: 'Abre uma página ou API pública (GET) e devolve o texto.',
    parametros: obj({ url: str('endereço https') }, ['url']),
    risco: () => 'baixo',
    titulo: (a) =>
      `Abrir ${texto(a.url)
        .replace(/^https?:\/\//, '')
        .slice(0, 60)}`,
    deFora: (a) => `página ${texto(a.url).slice(0, 200)}`,
    async executa(ctx, a) {
      const url = texto(a.url)
      if (!/^https?:\/\//.test(url)) throw new Error('use um endereço http ou https')
      const r = await buscaSegura(
        url,
        {
          signal: ctx.sinal
            ? AbortSignal.any([ctx.sinal, AbortSignal.timeout(20_000)])
            : AbortSignal.timeout(20_000),
          headers: { 'user-agent': 'broto.chat' },
        },
        rede(ctx),
      )
      const corpo = await r.text()
      const html = (r.headers.get('content-type') ?? '').includes('html')
      const limpo = html ? htmlParaTexto(corpo) : corpo
      return `HTTP ${r.status}\n${limpo.slice(0, LIMITE)}${html ? dicaDePaginaVazia(limpo, Boolean(ctx.maquina)) : ''}`
    },
  },
  {
    nome: 'buscar_na_web',
    grupo: 'web',
    nivel: 'ler',
    descricao:
      'Busca na web e devolve os resultados (título, endereço e trecho). Use para fatos atuais, notícias, preços, ' +
      'documentação e qualquer coisa que pode ter mudado; depois abra as páginas que importam com abrir_pagina ' +
      'e cite as fontes com os links.',
    parametros: obj(
      {
        consulta: str('o que buscar, em poucas palavras'),
        quantos: { type: 'number', description: 'de 1 a 10; padrão 8' },
      },
      ['consulta'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Buscar “${texto(a.consulta).slice(0, 80)}”`,
    deFora: (a) => `busca por ${texto(a.consulta).slice(0, 120)}`,
    async executa(ctx, a) {
      const consulta = texto(a.consulta).trim().slice(0, 300)
      if (!consulta) throw new Error('falta o que buscar')
      const r = await buscaNaWeb(consulta, {
        braveKey: ctx.chave?.('BRAVE_API_KEY'),
        searxngUrl: ctx.chave?.('SEARXNG_URL'),
        rede: rede(ctx),
        sinal: ctx.sinal,
        limite: Number(a.quantos) || 8,
      })
      if (!r.achados.length) return `Nada encontrado para “${consulta}” (${r.motor}).`
      return [
        `Resultados para “${consulta}” (${r.motor}):`,
        ...r.achados.map((x, i) => `${i + 1}. ${x.titulo}\n   ${x.url}${x.trecho ? `\n   ${x.trecho}` : ''}`),
      ].join('\n')
    },
  },
  {
    nome: 'mostrar_imagens',
    grupo: 'web',
    nivel: 'ler',
    descricao:
      'Mostra na conversa imagens da web de que você está falando (um produto, um lugar, um gráfico), pelo ' +
      'endereço https de cada imagem, até 6 por vez. Elas são copiadas para a sua pasta e aparecem na resposta; ' +
      'imagem em Markdown (![](…)) não aparece. Cite o site de onde veio.',
    parametros: obj(
      {
        imagens: {
          type: 'array',
          description: 'até 6',
          items: {
            type: 'object',
            properties: { url: { type: 'string' }, titulo: { type: 'string' } },
            required: ['url'],
          },
        },
      },
      ['imagens'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Mostrar ${Array.isArray(a.imagens) ? a.imagens.length : 0} imagem(ns)`,
    async executa(ctx, a) {
      const pedidas = (Array.isArray(a.imagens) ? a.imagens : []).slice(0, 6) as {
        url?: unknown
        titulo?: unknown
      }[]
      if (!pedidas.length) throw new Error('mande ao menos uma imagem')
      const ja = mostradas.get(ctx.execucao.id) ?? 0
      if (ja >= 10) return 'Você já mostrou 10 imagens nesta tarefa; passe os próximos como links.'
      const linhas: string[] = []
      let feitas = 0
      for (const p of pedidas.slice(0, 10 - ja)) {
        const url = texto(p.url).trim()
        try {
          const { dados, formato } = await baixaImagem(url, rede(ctx), ctx.sinal)
          const nome = new Bun.CryptoHasher('sha256').update(dados).digest('hex').slice(0, 12)
          const caminho = `imagens-da-web/${nome}.${formato}`
          await mkdir(join(ctx.pasta, 'imagens-da-web'), { recursive: true })
          await writeFile(join(ctx.pasta, caminho), dados)
          const site = new URL(url).hostname.replace(/^www\./, '')
          const e = ctx.db.criaEntrega({
            workspaceId: ctx.agente.workspaceId,
            agenteId: ctx.agente.id,
            execucaoId: ctx.execucao.id,
            titulo: texto(p.titulo).trim().slice(0, 120) || `Imagem de ${site}`,
            formato,
            caminho,
            tamanho: dados.length,
          })
          ctx.partes.push({ tipo: 'entrega', entregaId: e.id, titulo: e.titulo, formato, resumo: site })
          ctx.avisa({ tipo: 'entrega', entrega: e })
          feitas++
          linhas.push(`ok: ${url}`)
        } catch (x) {
          linhas.push(`não mostrei ${url}: ${(x as Error).message} (passe como link)`)
        }
      }
      mostradas.set(ctx.execucao.id, ja + feitas)
      if (mostradas.size > 2000) mostradas.delete(mostradas.keys().next().value as string)
      return `${feitas} imagem(ns) na resposta.\n${linhas.join('\n')}`
    },
  },
  {
    nome: 'chamar_api',
    grupo: 'web',
    nivel: 'escrever',
    descricao: 'Envia dados para uma API (POST, PUT, PATCH ou DELETE).',
    parametros: obj(
      {
        url: str('endereço https'),
        metodo: str('POST, PUT, PATCH ou DELETE'),
        corpo: str('corpo JSON, opcional'),
      },
      ['url', 'metodo'],
    ),
    risco: () => 'medio',
    titulo: (a) =>
      `${texto(a.metodo, 'POST').toUpperCase()} ${texto(a.url)
        .replace(/^https?:\/\//, '')
        .slice(0, 60)}`,
    deFora: (a) => `API ${texto(a.url).slice(0, 200)}`,
    async executa(ctx, a) {
      const metodo = texto(a.metodo, 'POST').toUpperCase()
      if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(metodo)) throw new Error('método inválido')
      const r = await buscaSegura(
        texto(a.url),
        {
          method: metodo,
          headers: { 'content-type': 'application/json' },
          ...(a.corpo ? { body: texto(a.corpo) } : {}),
          signal: ctx.sinal
            ? AbortSignal.any([ctx.sinal, AbortSignal.timeout(20_000)])
            : AbortSignal.timeout(20_000),
        },
        rede(ctx),
      )
      return `HTTP ${r.status}\n${(await r.text()).slice(0, 4000)}`
    },
  },
]
