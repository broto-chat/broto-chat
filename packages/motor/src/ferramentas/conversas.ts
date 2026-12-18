import {
  dataHoraNoFuso,
  EMOJIS_DE_REACAO,
  type Id,
  MAX_CADEIA,
  marcadosNoTexto,
  profundidadeDaChave,
  redige,
} from '@broto/tipos'
import { type Ferramenta, fusoDe, obj, str, texto } from './comum'

export function linhaDeAgora(t: string): string | null {
  const linha = t
    .replace(/\s+/g, ' ')
    .replace(/@(?=[\p{L}\d_-])/gu, '')
    .trim()
  if (!linha) return null
  if (redige(linha) !== linha) return null
  return linha.length > 200 ? `${linha.slice(0, 199).trimEnd()}…` : linha
}

const disseAgora = new Set<Id>()

const MAX_FALAS = 5

function agenteNoLugarDe(ctx: Parameters<Ferramenta['executa']>[0], para: string) {
  const ws = ctx.agente.workspaceId
  const nome = para.replace(/^[#@]/, '').trim().toLowerCase()
  const agente = ctx.db.agentes(ws).find((a) => !a.arquivado && a.nome.toLowerCase() === nome)
  if (!agente) return null
  const canal =
    para.startsWith('#') && ctx.db.canais(ws).some((c) => !c.arquivada && c.nome.toLowerCase() === nome)
  const pessoa = !para.startsWith('#') && ctx.db.membros(ws).some((m) => m.nome.toLowerCase() === nome)
  return canal || pessoa ? null : agente
}

export const ORDEM = 7

export const ferramentas: Ferramenta[] = [
  {
    nome: 'buscar_na_conversa',
    grupo: 'conversas',
    nivel: 'ler',
    categoria: 'conhecimento',
    descricao:
      'Procura nesta conversa mensagens antigas que contêm as palavras dadas: o que alguém disse, decidiu ou pediu antes.',
    parametros: obj({ palavras: str('palavras que a mensagem deve conter') }, ['palavras']),
    risco: () => 'baixo',
    titulo: (a) => `Procurar "${texto(a.palavras)}" na conversa`,
    async executa(ctx, a) {
      if (!ctx.execucao.conversaId) return 'Este trabalho não está numa conversa.'
      const achadas = ctx.db.buscaNaConversa(ctx.execucao.conversaId, texto(a.palavras))
      if (!achadas.length) return 'Nenhuma mensagem com essas palavras nesta conversa.'
      const nome = (tipo: string, id: Id | null) =>
        (id && (tipo === 'agente' ? ctx.db.agente(id)?.nome : ctx.db.pessoa(id)?.nome)) || '?'
      return achadas
        .map(
          (m) =>
            `${dataHoraNoFuso(m.criadoEm, fusoDe(ctx))} — ${nome(m.autorTipo, m.autorId)}: ${m.texto.slice(0, 600)}`,
        )
        .join('\n')
    },
  },
  {
    nome: 'chamar_agente',
    grupo: 'conversas',
    nivel: 'escrever',
    categoria: 'agentes',
    descricao:
      'Pede trabalho a outro agente do time. Por padrão você espera a resposta dele e continua daqui com ela. ' +
      'Ele não vê o que você viu: diga o objetivo, ponha em contexto os dados, decisões e restrições que importam, ' +
      'diga o formato da resposta e o que fica fora do trabalho dele. Dimensione: o que você resolve em poucos passos, ' +
      'faça você; um assunto, um agente; partes independentes, vários agentes chamados na mesma volta. ' +
      'Resultado longo: peça que ele entregue um arquivo e devolva só o resumo e o nome. ' +
      'Use esperar=false só para avisos que não precisam de retorno.',
    parametros: obj(
      {
        agente: str('nome do agente'),
        pedido: str('o que ele deve fazer e o que você espera receber de volta'),
        contexto: str('o que ele precisa saber para fazer sem perguntar'),
        formato: str(
          'como a resposta deve voltar (ex.: lista de 5 itens com link; tabela; sim/não e o porquê)',
        ),
        limites: str('o que ele não deve fazer ou até onde ir (ex.: só ler, não mandar nada para fora)'),
        esperar: { type: 'boolean', description: 'esperar a resposta para continuar (padrão: sim)' },
        onde: str(
          'canal onde ele trabalha e responde, como "#tarefas"; use quando o time combinou que o assunto fica num canal. Sem isto, nesta conversa',
        ),
        prazo_minutos: { type: 'number', description: 'quanto esperar antes de desistir (padrão 30)' },
      },
      ['agente', 'pedido'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Pedir a ${texto(a.agente)}`,
    async executa(ctx, a) {
      if (!ctx.delega) throw new Error('não dá para chamar outro agente daqui')
      return ctx.delega({
        agente: texto(a.agente),
        pedido: texto(a.pedido),
        contexto: texto(a.contexto),
        formato: texto(a.formato),
        limites: texto(a.limites),
        esperar: a.esperar !== false,
        prazoMin: typeof a.prazo_minutos === 'number' ? a.prazo_minutos : 30,
        ...(texto(a.onde).trim() ? { onde: texto(a.onde).trim() } : {}),
      })
    },
  },
  {
    nome: 'falar',
    grupo: 'conversas',
    nivel: 'escrever',
    categoria: 'agentes',
    descricao:
      'Manda uma mensagem num canal do time (para: "#nome") ou para uma pessoa (para: o nome dela), fora desta conversa. ' +
      'Num canal, marque colegas com @Nome para eles lerem e responderem lá. Use para avisar, combinar ou pedir algo a ' +
      'quem não está aqui; para pedir trabalho e esperar o resultado, use chamar_agente. Nesta conversa, só responda.',
    parametros: obj(
      {
        para: str('"#canal" ou o nome de uma pessoa do time'),
        texto: str('a mensagem, curta e direta; @Nome marca um agente'),
      },
      ['para', 'texto'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Falar com ${texto(a.para)}`,
    async executa(ctx, a) {
      const para = texto(a.para).trim()
      const msg = texto(a.texto).trim().slice(0, 4000)
      if (!para || !msg) throw new Error('diga para quem e o quê')
      const ws = ctx.agente.workspaceId
      const ja = ctx.partes.filter((p) => p.tipo === 'fala').length
      if (ja >= MAX_FALAS)
        throw new Error(`você já mandou ${ja} mensagens fora daqui nesta tarefa; termine com o que tem`)
      const colega = agenteNoLugarDe(ctx, para)
      if (colega)
        throw new Error(
          `${colega.nome} é agente, não pessoa nem canal. Para pedir algo e esperar a resposta, use chamar_agente; para só avisar, escreva num canal marcando @${colega.nome}.`,
        )
      let conversaId: Id
      let onde: string
      if (para.startsWith('#')) {
        const nome = para.slice(1).trim().toLowerCase()
        const canal = ctx.db.canais(ws).find((c) => c.nome.toLowerCase() === nome && !c.arquivada)
        if (!canal) {
          const nomes = ctx.db
            .canais(ws)
            .filter((c) => !c.arquivada)
            .map((c) => `#${c.nome}`)
            .slice(0, 12)
          throw new Error(`não existe o canal ${para}. Canais: ${nomes.join(', ') || 'nenhum'}`)
        }
        if (!ctx.db.participantes(canal.id).some((p) => p.tipo === 'agente' && p.id === ctx.agente.id))
          throw new Error(`você não está no ${para}; peça a uma pessoa para te pôr lá`)
        if (canal.id === ctx.execucao.conversaId) return 'É esta conversa: só responda aqui.'
        conversaId = canal.id
        onde = `#${canal.nome}`
      } else {
        const pessoa = ctx.db.membros(ws).find((m) => m.nome.toLowerCase() === para.toLowerCase())
        if (!pessoa) {
          const nomes = ctx.db
            .membros(ws)
            .map((m) => m.nome)
            .slice(0, 12)
          throw new Error(`não há ninguém chamado ${para} no time. Pessoas: ${nomes.join(', ')}`)
        }
        if (!ctx.direta) throw new Error('não dá para falar com pessoas daqui')
        conversaId = ctx.direta(pessoa.id, ctx.agente)
        if (conversaId === ctx.execucao.conversaId) return 'É esta conversa: só responda aqui.'
        onde = pessoa.nome
      }
      const m = ctx.db.criaMensagem({ conversaId, autorTipo: 'agente', autorId: ctx.agente.id, texto: msg })
      ctx.avisa({ tipo: 'mensagem', conversaId, mensagem: m })
      ctx.partes.push({ tipo: 'fala', conversaId, mensagemId: m.id, onde })
      const eventos = ctx.db.eventosDaExecucao(ctx.execucao.id)
      const daPessoa = eventos.some((ev) => ev.tipo === 'mensagem' && ev.chave?.startsWith('mensagem:'))
      const passo = (daPessoa ? 0 : Math.max(0, ...eventos.map((ev) => profundidadeDaChave(ev.chave)))) + 1
      const marcados: string[] = []
      if (para.startsWith('#') && ctx.recebe && passo <= MAX_CADEIA)
        for (const id of marcadosNoTexto(
          msg,
          ctx.db.agentes(ws).filter((x) => !x.arquivado),
        )) {
          const alvo = ctx.db.agente(id)
          if (!alvo || alvo.id === ctx.agente.id || marcados.includes(alvo.nome)) continue
          ctx.db.adicionaParticipante(conversaId, { tipo: 'agente', id: alvo.id })
          ctx.recebe({
            workspaceId: ws,
            agenteId: alvo.id,
            tipo: 'mensagem',
            chave: `fala:${m.id}:${alvo.id}:${passo}`,
            conversaId,
            pessoaId: ctx.execucao.pessoaId,
            texto: `${ctx.agente.nome} escreveu em ${onde}: ${msg}`,
            titulo: msg.slice(0, 80),
          })
          marcados.push(alvo.nome)
        }
      return `Mandei em ${onde}.${marcados.length ? ` ${marcados.join(', ')} vai ler e responder lá.` : ''}`
    },
  },
  {
    nome: 'avisar_agora',
    grupo: 'conversas',
    nivel: 'ler',
    categoria: 'agentes',
    descricao:
      'Antes de um trabalho que vai levar mais de um minuto (pesquisa, navegador, vários arquivos, comandos longos), ' +
      'diga numa linha curta, na hora, o que vai fazer ("Vou abrir o painel e conferir os pedidos de hoje."). A pessoa ' +
      'vê a linha na conversa enquanto você trabalha. Uma vez por tarefa. Nunca um resultado, um prazo, uma pergunta ' +
      'ou um pedido de chave: o resultado vai na resposta. Para algo rápido, só responda.',
    parametros: obj({ texto: str('uma linha, até 200 caracteres, no idioma da pessoa') }, ['texto']),
    risco: () => 'baixo',
    titulo: (a) => texto(a.texto).slice(0, 120),
    async executa(ctx, a) {
      const e = ctx.execucao
      if (!e.conversaId || !e.pessoaId || e.rotinaId || e.delegacaoId)
        return 'Aqui ninguém está esperando na conversa: só faça o trabalho.'
      if (disseAgora.has(e.id)) return 'Você já disse o que vai fazer nesta tarefa: siga com o trabalho.'
      const linha = linhaDeAgora(texto(a.texto))
      if (!linha) throw new Error('mande uma linha curta dizendo o que vai fazer, sem chaves nem senhas')
      disseAgora.add(e.id)
      if (disseAgora.size > 5000) disseAgora.delete(disseAgora.values().next().value as Id)
      const m = ctx.db.criaMensagem({
        conversaId: e.conversaId,
        threadId: e.threadId,
        autorTipo: 'agente',
        autorId: ctx.agente.id,
        texto: linha,
        execucaoId: e.id,
      })
      ctx.avisa({ tipo: 'mensagem', conversaId: e.conversaId, mensagem: m })
      return 'A pessoa já viu a linha. Agora faça o trabalho e responda com o resultado, sem repetir o aviso.'
    },
  },
  {
    nome: 'perguntar',
    grupo: 'conversas',
    nivel: 'ler',
    pedePessoa: true,
    categoria: 'agentes',
    descricao:
      'Faz uma pergunta à pessoa com opções para ela tocar (2 a 5), quando você precisa de uma decisão para seguir. ' +
      'Você espera a resposta. Use quando a escolha muda o trabalho; para dúvida pequena, decida e diga o que escolheu.',
    parametros: obj(
      {
        pergunta: str('a pergunta, curta'),
        opcoes: { type: 'array', items: { type: 'string' }, description: 'de 2 a 5 opções curtas' },
        outra: { type: 'boolean', description: 'deixar a pessoa escrever outra resposta (padrão: sim)' },
      },
      ['pergunta', 'opcoes'],
    ),
    risco: () => 'baixo',
    titulo: (a) => texto(a.pergunta).slice(0, 200),
    async executa(ctx) {
      const ap = ctx.chamadaId ? ctx.db.aprovacaoDaChamada(ctx.execucao.id, ctx.chamadaId) : null
      if (!ap?.resposta) throw new Error('a pessoa não respondeu')
      return `A pessoa respondeu: ${ap.resposta}`
    },
  },
  {
    nome: 'reagir',
    grupo: 'conversas',
    nivel: 'ler',
    categoria: 'agentes',
    descricao:
      `Reage com um emoji a uma mensagem da conversa (${EMOJIS_DE_REACAO.join(' ')}). Sem mensagem, reage à ` +
      'última mensagem de uma pessoa aqui. Use para confirmar que viu ou agradecer sem encher a conversa: se a ' +
      `reação já basta, responda apenas [[silencio]] e nada mais é postado. Chamar de novo com o mesmo emoji tira a reação.`,
    parametros: obj(
      {
        emoji: { type: 'string', enum: [...EMOJIS_DE_REACAO], description: 'o emoji' },
        mensagem: str('id da mensagem; padrão: a última mensagem de uma pessoa nesta conversa'),
      },
      ['emoji'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Reagir ${texto(a.emoji)}`,
    async executa(ctx, a) {
      const conversaId = ctx.execucao.conversaId
      if (!conversaId) return 'Reação só numa conversa.'
      const emoji = texto(a.emoji)
      if (!(EMOJIS_DE_REACAO as readonly string[]).includes(emoji))
        throw new Error(`emoji fora da lista: use ${EMOJIS_DE_REACAO.join(' ')}`)
      const id = texto(a.mensagem).trim()
      const alvo = id
        ? ctx.db.mensagem(id)
        : ctx.db
            .mensagens(conversaId, {
              ...(ctx.execucao.threadId ? { threadId: ctx.execucao.threadId } : {}),
              limite: 30,
            })
            .filter((m) => m.autorTipo === 'pessoa')
            .at(-1)
      if (!alvo || alvo.conversaId !== conversaId) throw new Error('não achei essa mensagem nesta conversa')
      const pos = ctx.db.alternaReacao(alvo.id, { tipo: 'agente', id: ctx.agente.id }, emoji)
      const nova = ctx.db.mensagem(alvo.id)
      if (nova) ctx.avisa({ tipo: 'mensagem-alterada', conversaId, mensagem: nova })
      return pos ? `Reagiu ${emoji}.` : `Tirou a reação ${emoji}.`
    },
  },
  {
    nome: 'abrir_enquete',
    grupo: 'conversas',
    nivel: 'ler',
    categoria: 'agentes',
    descricao:
      'Abre uma enquete na sua resposta quando um grupo precisa decidir junto (data, opção, prioridade). Cada ' +
      'pessoa da conversa vota; fecha no prazo (padrão 24 h, até 7 dias) ou quando todos votaram, e o ' +
      'resultado volta para você como mensagem. Uma por resposta. Para a decisão de uma pessoa só, use ' +
      'oferecer_escolhas.',
    parametros: obj(
      {
        pergunta: str('a pergunta, curta'),
        opcoes: { type: 'array', items: { type: 'string' }, description: 'de 2 a 8 opções curtas' },
        multipla: { type: 'boolean', description: 'cada pessoa pode marcar mais de uma; padrão não' },
        horas: { type: 'number', description: 'em quantas horas fecha; padrão 24, máximo 168' },
      },
      ['pergunta', 'opcoes'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Enquete: ${texto(a.pergunta).slice(0, 160)}`,
    async executa(ctx, a) {
      if (!ctx.execucao.conversaId || ctx.execucao.rotinaId)
        return 'Enquete só numa conversa com pessoas; aqui, só faça o trabalho.'
      const pergunta = texto(a.pergunta).trim().slice(0, 300)
      const opcoes = (Array.isArray(a.opcoes) ? a.opcoes : [])
        .map((o) => texto(o).replace(/\s+/g, ' ').trim().slice(0, 120))
        .filter(Boolean)
      if (!pergunta) throw new Error('falta a pergunta')
      if (opcoes.length < 2 || opcoes.length > 8) throw new Error('mande de 2 a 8 opções')
      if (new Set(opcoes.map((o) => o.toLowerCase())).size !== opcoes.length)
        throw new Error('há opções repetidas')
      if (ctx.partes.some((p) => p.tipo === 'enquete')) throw new Error('já há uma enquete nesta resposta')
      const horas = Math.min(Math.max(Number(a.horas) || 24, 1), 168)
      ctx.partes.push({
        tipo: 'enquete',
        pergunta,
        opcoes,
        multipla: a.multipla === true,
        votos: {},
        fechaEm: Date.now() + horas * 3600_000,
        fechada: false,
      })
      return `A enquete vai na sua resposta e fecha em ${horas} h (ou quando todos votarem); o resultado chega como mensagem. Termine com uma linha curta, sem repetir as opções.`
    },
  },
  {
    nome: 'oferecer_escolhas',
    grupo: 'conversas',
    nivel: 'ler',
    categoria: 'agentes',
    descricao:
      'Quando sua resposta termina pedindo que a pessoa escolha entre opções claras, ponha as opções num cartão ' +
      'em vez de uma lista numerada: ela responde com um toque e a escolha chega como mensagem dela. Não espera a ' +
      'resposta: depois, termine com uma linha curta, sem repetir as opções. Uma por resposta. Não use para pergunta ' +
      'aberta, segredo ou aprovação; para uma decisão de que você precisa no meio do trabalho, use perguntar.',
    parametros: obj(
      {
        pergunta: str('a pergunta, curta'),
        opcoes: { type: 'array', items: { type: 'string' }, description: 'de 2 a 6 opções curtas' },
      },
      ['pergunta', 'opcoes'],
    ),
    risco: () => 'baixo',
    titulo: (a) => texto(a.pergunta).slice(0, 200),
    async executa(ctx, a) {
      const pergunta = texto(a.pergunta).trim().slice(0, 300)
      const opcoes = (Array.isArray(a.opcoes) ? a.opcoes : [])
        .map((o) => texto(o).replace(/\s+/g, ' ').trim().slice(0, 120))
        .filter(Boolean)
      if (!pergunta) throw new Error('falta a pergunta')
      if (opcoes.length < 2 || opcoes.length > 6) throw new Error('mande de 2 a 6 opções')
      if (new Set(opcoes.map((o) => o.toLowerCase())).size !== opcoes.length)
        throw new Error('há opções repetidas')
      if (ctx.partes.some((p) => p.tipo === 'escolhas'))
        throw new Error('já há um cartão de opções nesta resposta')
      ctx.partes.push({ tipo: 'escolhas', pergunta, opcoes })
      return 'O cartão com as opções vai junto da sua resposta. Termine com uma linha curta, sem repetir as opções.'
    },
  },
]
