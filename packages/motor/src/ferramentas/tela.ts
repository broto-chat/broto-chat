import { conferirDestino, resolverDoSistema } from '../destinoSeguro'
import {
  comFoto,
  confereSite,
  conv,
  descrevePagina,
  type Ferramenta,
  foto,
  maquinaLivre,
  naPagina,
  obj,
  rede,
  str,
  texto,
} from './comum'

const num = (descricao: string) => ({ type: 'number', description: descricao })

export const ORDEM = 10

export const ferramentas: Ferramenta[] = [
  {
    nome: 'tela_ver',
    grupo: 'computador',
    nivel: 'ler',
    descricao:
      'Tira uma foto da tela do seu computador (1280×800). Use antes de clicar, para saber onde estão as coisas.',
    parametros: obj({}),
    risco: () => 'baixo',
    titulo: () => 'Olhar a tela',
    executa: (ctx) => foto(ctx, 'Esta é a sua tela agora.'),
  },
  {
    nome: 'tela_clicar',
    grupo: 'computador',
    nivel: 'escrever',
    descricao:
      'Clica num ponto da tela (em pixels, a partir do canto de cima à esquerda) e devolve a tela depois.',
    parametros: obj(
      {
        x: num('posição horizontal, de 0 a 1279'),
        y: num('posição vertical, de 0 a 799'),
        botao: { type: 'string', enum: ['esquerdo', 'direito'], description: 'padrão: esquerdo' },
        duplo: { type: 'boolean', description: 'clique duplo' },
      },
      ['x', 'y'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Clicar em ${Math.round(Number(a.x))}, ${Math.round(Number(a.y))}`,
    async executa(ctx, a) {
      const m = maquinaLivre(ctx)
      const acao = a.duplo ? 'duplo' : a.botao === 'direito' ? 'direito' : 'clicar'
      await m.central.pede(m.id, {
        tipo: 'mouse',
        agente: ctx.agente.id,
        ...conv(ctx),
        acao,
        x: Number(a.x),
        y: Number(a.y),
      })
      return foto(ctx, 'Cliquei.')
    },
  },
  {
    nome: 'tela_digitar',
    grupo: 'computador',
    nivel: 'escrever',
    descricao: 'Digita um texto onde o cursor está. Para senhas e chaves, use cofre_digitar.',
    parametros: obj({ texto: str('o texto') }, ['texto']),
    risco: () => 'baixo',
    titulo: (a) => `Digitar "${texto(a.texto).slice(0, 40)}"`,
    async executa(ctx, a) {
      const m = maquinaLivre(ctx)
      await m.central.pede(m.id, {
        tipo: 'teclado',
        agente: ctx.agente.id,
        ...conv(ctx),
        texto: texto(a.texto),
      })
      return foto(ctx, 'Digitei.')
    },
  },
  {
    nome: 'tela_tecla',
    grupo: 'computador',
    nivel: 'escrever',
    descricao:
      'Aperta teclas ou atalhos, separados por espaço, no formato do xdotool: Return, Tab, Escape, BackSpace, ctrl+l, ctrl+a, alt+F4.',
    parametros: obj({ teclas: str('as teclas, como "ctrl+l" ou "Return"') }, ['teclas']),
    risco: () => 'baixo',
    titulo: (a) => `Apertar ${texto(a.teclas)}`,
    async executa(ctx, a) {
      const m = maquinaLivre(ctx)
      await m.central.pede(m.id, {
        tipo: 'teclado',
        agente: ctx.agente.id,
        ...conv(ctx),
        teclas: texto(a.teclas),
      })
      return foto(ctx, 'Apertei.')
    },
  },
  {
    nome: 'tela_rolar',
    grupo: 'computador',
    nivel: 'escrever',
    descricao: 'Rola a tela (ou o que estiver sob o ponto x, y) para cima ou para baixo.',
    parametros: obj(
      {
        direcao: { type: 'string', enum: ['cima', 'baixo'] },
        quantidade: num('quanto rolar, de 1 a 30 (padrão 5)'),
        x: num('opcional: onde rolar'),
        y: num('opcional: onde rolar'),
      },
      ['direcao'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Rolar para ${texto(a.direcao, 'baixo')}`,
    async executa(ctx, a) {
      const m = maquinaLivre(ctx)
      await m.central.pede(m.id, {
        tipo: 'mouse',
        agente: ctx.agente.id,
        ...conv(ctx),
        acao: 'rolar',
        direcao: a.direcao === 'cima' ? 'cima' : 'baixo',
        quantidade: Number(a.quantidade ?? 5),
        ...(a.x !== undefined && a.y !== undefined ? { x: Number(a.x), y: Number(a.y) } : {}),
      })
      return foto(ctx, 'Rolei.')
    },
  },
  {
    nome: 'navegador_abrir',
    grupo: 'computador',
    nivel: 'escrever',
    descricao:
      'Abre um endereço no seu navegador (na sua tela, com os logins que você já fez nele) e devolve a tela. Use para sites que precisam de login ou de cliques; para só ler uma página pública, abrir_pagina é mais rápido.',
    parametros: obj({ url: str('endereço completo, com https://') }, ['url']),
    risco: () => 'baixo',
    titulo: (a) =>
      `Abrir ${texto(a.url)
        .replace(/^https?:\/\//, '')
        .slice(0, 60)} no navegador`,
    async executa(ctx, a) {
      const m = maquinaLivre(ctx)
      const url = texto(a.url)
      if (!/^https?:\/\//.test(url)) throw new Error('o endereço precisa começar com http:// ou https://')
      confereSite(ctx.agente, url)
      const o = rede(ctx)
      const d = await conferirDestino(url, o.resolver ?? resolverDoSistema, o.excecoes, o.proibidos)
      if (!d.ok) throw new Error(d.motivo)
      await m.central.pede(m.id, { tipo: 'navegador', agente: ctx.agente.id, ...conv(ctx), url }, 60_000)
      return foto(ctx, `Abri ${url}.`)
    },
  },
  {
    nome: 'navegador_ler',
    grupo: 'computador',
    nivel: 'ler',
    descricao:
      'Lê a página aberta no seu navegador por dentro: endereço, título, texto, links e campos (com os nomes que servem para navegador_clicar e navegador_preencher). Mais preciso que a foto para ler.',
    parametros: obj({}),
    risco: () => 'baixo',
    titulo: () => 'Ler a página aberta',
    deFora: () => 'página aberta no navegador',
    async executa(ctx) {
      const r = await naPagina(ctx, { acao: 'ler' })
      return descrevePagina(r.pagina, 12_000)
    },
  },
  {
    nome: 'navegador_clicar',
    grupo: 'computador',
    nivel: 'escrever',
    descricao:
      'Clica num link ou botão da página aberta pelo texto dele ("Entrar", "Próxima página") ou por um seletor CSS. Devolve a tela e o texto da página depois.',
    parametros: obj({ alvo: str('o texto do botão ou link, ou um seletor CSS') }, ['alvo']),
    risco: () => 'baixo',
    titulo: (a) => `Clicar em "${texto(a.alvo).slice(0, 40)}"`,
    deFora: () => 'página aberta no navegador',
    async executa(ctx, a) {
      const r = await naPagina(ctx, { acao: 'clicar', alvo: texto(a.alvo) })
      return comFoto(ctx, `${r.feito}\n\n${descrevePagina(r.pagina, 3000)}`)
    },
  },
  {
    nome: 'navegador_preencher',
    grupo: 'computador',
    nivel: 'escrever',
    descricao:
      'Preenche um campo da página aberta, achado pelo rótulo, pelo placeholder, pelo nome ou por um seletor CSS. Com enviar, envia o formulário. Nunca use para senhas: para isso há cofre_digitar.',
    parametros: obj(
      {
        alvo: str('rótulo, placeholder, nome do campo ou seletor CSS'),
        texto: str('o que escrever'),
        enviar: { type: 'boolean', description: 'enviar o formulário depois' },
      },
      ['alvo', 'texto'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Preencher "${texto(a.alvo).slice(0, 30)}"${a.enviar ? ' e enviar' : ''}`,
    deFora: () => 'página aberta no navegador',
    async executa(ctx, a) {
      const r = await naPagina(ctx, {
        acao: 'preencher',
        alvo: texto(a.alvo),
        texto: texto(a.texto),
        enviar: Boolean(a.enviar),
      })
      return comFoto(ctx, `${r.feito}\n\n${descrevePagina(r.pagina, 3000)}`)
    },
  },
]
