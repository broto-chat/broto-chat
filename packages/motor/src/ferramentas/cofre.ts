import { mascaraValores } from '@broto/tipos'
import { confereConsulta, consultaSoLeitura, formataLinhas } from '../bancoLeitura'
import { comTunelSePreciso } from '../tunelDoBanco'
import {
  type Contexto,
  comFoto,
  conv,
  descrevePagina,
  type Ferramenta,
  foto,
  itemDoCofre,
  maquinaLivre,
  naPagina,
  obj,
  siteLiberado,
  str,
  texto,
  valorDoCofre,
} from './comum'

export function hostDoSite(site: string) {
  return site
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/[/?#].*$/, '')
    .replace(/:\d+$/, '')
    .replace(/^\*\./, '')
}

async function confereSiteDoItem(ctx: Contexto, nome: string, site: string) {
  let url = ''
  try {
    url = (await naPagina(ctx, { acao: 'ler' })).pagina.url
  } catch {
    throw new Error(`não consegui conferir o site da página aberta; "${nome}" só vale em ${site}`)
  }
  if (!siteLiberado([site], url)) throw new Error(`"${nome}" só vale em ${site}; a página aberta é outra`)
}

export const ORDEM = 11

export const ferramentas: Ferramenta[] = [
  {
    nome: 'cofre_listar',
    grupo: 'cofre',
    nivel: 'ler',
    descricao:
      'Lista os logins e chaves do cofre que você pode usar (só os nomes; os valores você nunca vê).',
    parametros: obj({}),
    risco: () => 'baixo',
    titulo: () => 'Ver o que há no cofre',
    async executa(ctx) {
      const itens = ctx.db
        .cofre(ctx.agente.workspaceId)
        .filter((i) => !i.agentes || i.agentes.includes(ctx.agente.id))
        .filter((i) => !i.expiraEm || i.expiraEm > Date.now())
      if (!itens.length) return 'O cofre está vazio para você.'
      return itens
        .map((i) =>
          i.tipo === 'login'
            ? `- login "${i.nome}": ${i.site}, usuário ${i.usuario}`
            : `- chave ${i.nome}${i.descricao ? `: ${i.descricao}` : ''} (use em rodar_comando com segredos: ["${i.nome}"])`,
        )
        .join('\n')
    },
  },
  {
    nome: 'cofre_digitar',
    grupo: 'cofre',
    nivel: 'ler',
    descricao:
      'Põe o usuário ou a senha de um login do cofre (ou o valor de uma chave) num campo, sem você ver o valor. ' +
      'Com campo_da_pagina (o rótulo, o placeholder ou um seletor CSS, como "Senha" ou "#password"), preenche direto no navegador, e só na página do site do login. Senha e chave exigem campo_da_pagina; só o usuário pode ser digitado onde o cursor está. ' +
      'Use sempre isto para senha: navegador_preencher e tela_digitar nunca recebem senha.',
    parametros: obj(
      {
        nome: str('nome do item no cofre'),
        campo: { type: 'string', enum: ['usuario', 'senha'], description: 'o que pôr (chaves: senha)' },
        campo_da_pagina: str(
          'rótulo, placeholder ou seletor do campo no navegador (obrigatório para senha e chave)',
        ),
        enviar: { type: 'boolean', description: 'com campo_da_pagina, enviar o formulário depois' },
      },
      ['nome', 'campo'],
    ),
    risco: () => 'medio',
    titulo: (a) =>
      `Pôr ${a.campo === 'usuario' ? 'o usuário' : 'a senha'} de "${texto(a.nome)}"${texto(a.campo_da_pagina) ? ` em "${texto(a.campo_da_pagina).slice(0, 30)}"` : ''}${a.enviar ? ' e enviar' : ''}`,
    async executa(ctx, a) {
      const it = itemDoCofre(ctx, texto(a.nome))
      const site = it.tipo === 'login' ? hostDoSite(it.site ?? '') : ''
      if (it.tipo === 'login') {
        if (!site)
          throw new Error(`"${it.nome}" não tem site no cofre; peça a uma pessoa para pôr o site do login`)
        await confereSiteDoItem(ctx, it.nome, site)
      }
      const alvo = texto(a.campo_da_pagina).trim()
      if (!alvo && (a.campo !== 'usuario' || it.tipo !== 'login'))
        throw new Error(
          'senha e chave só entram com campo_da_pagina (o rótulo ou o seletor do campo de senha); não há digitação às cegas',
        )
      const valor = a.campo === 'usuario' && it.tipo === 'login' ? it.usuario : await valorDoCofre(ctx, it.id)
      const qual = a.campo === 'usuario' ? 'o usuário' : 'a senha'
      if (alvo) {
        const tipo = a.campo === 'usuario' ? 'usuario' : 'senha'
        const r = await naPagina(ctx, {
          acao: 'preencher',
          alvo,
          texto: valor,
          enviar: Boolean(a.enviar),
          campo: tipo,
          ...(site ? { site } : {}),
        })
        const esconde = mascaraValores([valor], 3)
        const resposta = `Pus ${qual} de "${it.nome}" no campo "${alvo}"${a.enviar ? ' e enviei' : ''}.\n\n${esconde(descrevePagina(r.pagina, 2000))}`
        return tipo === 'senha' ? resposta : comFoto(ctx, resposta)
      }
      const m = maquinaLivre(ctx)
      await m.central.pede(m.id, { tipo: 'teclado', agente: ctx.agente.id, ...conv(ctx), texto: valor })
      return foto(ctx, `Digitei ${qual} de "${it.nome}".`)
    },
  },
  {
    nome: 'banco_consultar',
    grupo: 'cofre',
    nivel: 'escrever',
    descricao:
      'Consulta um banco Postgres cujo endereço (postgres://usuario:senha@host:5432/banco) está no cofre, sem ver o endereço. ' +
      'Só leitura: uma instrução por vez (SELECT, WITH, TABLE, VALUES, EXPLAIN ou SHOW), numa transação READ ONLY com 15 s de limite e até 200 linhas. ' +
      "Para saber as tabelas: SELECT table_schema, table_name FROM information_schema.tables WHERE table_schema NOT IN ('pg_catalog', 'information_schema'). " +
      'Filtre e agregue no SQL em vez de trazer tudo. Sem o banco no cofre, peça com cofre_pedir.',
    parametros: obj(
      {
        nome: str('nome do item no cofre com o endereço do banco'),
        sql: str('a consulta, uma instrução só'),
      },
      ['nome', 'sql'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Consultar ${texto(a.nome)}: ${texto(a.sql).replace(/\s+/g, ' ').slice(0, 120)}`,
    deFora: (a) => `banco ${texto(a.nome)}`,
    async executa(ctx, a) {
      const conferida = confereConsulta(texto(a.sql))
      if (!conferida.ok) throw new Error(conferida.motivo)
      const it = itemDoCofre(ctx, texto(a.nome))
      if (it.tipo !== 'chave')
        throw new Error(`"${it.nome}" é um login de site; o endereço do banco vai no cofre como chave`)
      const r = await comTunelSePreciso(
        await valorDoCofre(ctx, it.id),
        (nome) => valorDoCofre(ctx, itemDoCofre(ctx, nome).id),
        (endereco) => consultaSoLeitura(endereco, texto(a.sql), ctx.sinal ? { sinal: ctx.sinal } : {}),
      )
      return formataLinhas(r.linhas, r.cortadas)
    },
  },
  {
    nome: 'cofre_pedir',
    grupo: 'cofre',
    nivel: 'ler',
    pedePessoa: true,
    descricao:
      'Pede a uma pessoa um login ou uma chave que ainda não está no cofre (veja antes com cofre_listar). Ela digita num cartão da conversa, o valor vai direto para o cofre e você nunca o vê. Depois use com cofre_digitar ou nos segredos de rodar_comando.',
    parametros: obj(
      {
        tipo: {
          type: 'string',
          enum: ['login', 'chave'],
          description: 'login (usuário e senha de um site) ou chave',
        },
        nome: str(
          'para chaves, em maiúsculas como GITHUB_TOKEN; para logins, um nome como "Painel da Stripe"',
        ),
        site: str('login: endereço do site'),
        motivo: str('por que você precisa, em uma frase, para a pessoa decidir'),
      },
      ['tipo', 'nome', 'motivo'],
    ),
    risco: () => 'medio',
    titulo: (a) => `Pedir ${a.tipo === 'login' ? 'o login' : 'a chave'} "${texto(a.nome)}"`,
    async executa(ctx, a) {
      const it = ctx.db.itemCofrePorNome(ctx.agente.workspaceId, texto(a.nome))
      if (!it) throw new Error('a pessoa não guardou nada com esse nome')
      return it.tipo === 'login'
        ? `Guardado no cofre: login "${it.nome}" (usuário ${it.usuario || 'sem usuário'}). Para entrar, clique no campo e use cofre_digitar.`
        : `Guardada no cofre: ${it.nome}. Use em rodar_comando com segredos: ["${it.nome}"], ou cofre_digitar.`
    },
  },
]
