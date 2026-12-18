import type { Banco } from '@broto/db'
import { dataHoraNoFuso, type Id, quandoNoFuso } from '@broto/tipos'
import {
  type AlvoPagina,
  type CondicaoPagina,
  condicaoAtendida,
  descreveCondicao,
  lePagina,
  MIN_MINUTOS_PAGINA,
  novoGancho,
} from '../vigias'
import { type Ferramenta, fusoDe, obj, rede, str, TAREFA_PELO_NUMERO, tarefaDa, texto } from './comum'

export function daTarefa(db: Pick<Banco, 'tarefa'>, tarefaId: Id | null | undefined) {
  const t = tarefaId ? db.tarefa(tarefaId) : null
  return t
    ? ` Isto é da tarefa #${t.numero} (${t.titulo}): para marcar item, registrar progresso ou anexar prova, mande tarefa: ${t.numero}.`
    : ''
}

const MAX_TRABALHOS = 3

const ESTADO_DO_TRABALHO: Record<string, string> = {
  na_fila: 'na fila',
  rodando: 'trabalhando',
  esperando: 'esperando um ok ou outro agente',
  pronta: 'terminou',
  falhou: 'falhou',
  parada: 'parado',
}

const MAX_VIGIAS = 20

export const ORDEM = 6

export const ferramentas: Ferramenta[] = [
  {
    nome: 'registrar_progresso',
    grupo: 'tarefas',
    nivel: 'escrever',
    categoria: 'tarefas',
    descricao:
      'Escreve no diário da tarefa o que foi feito e o que vem depois. Faça antes de terminar uma sessão: a próxima começa lendo isto, sem o resto da conversa.',
    parametros: obj(
      {
        texto: str('o que ficou feito, o que falta, o que a próxima sessão precisa saber'),
        ...TAREFA_PELO_NUMERO,
      },
      ['texto'],
    ),
    risco: () => 'baixo',
    titulo: () => 'Registrar progresso',
    async executa(ctx, a) {
      const t = tarefaDa(ctx, a)
      const linha = texto(a.texto).trim().slice(0, 1500)
      if (!linha) throw new Error('nada para registrar')
      const x = ctx.db.atualizaTarefa(t.id, { progresso: [...t.progresso, { em: Date.now(), texto: linha }] })
      if (x) ctx.avisa({ tipo: 'tarefa', tarefa: x })
      return 'Registrado.'
    },
  },
  {
    nome: 'agendar_retorno',
    grupo: 'tarefas',
    nivel: 'escrever',
    descricao:
      'Marca um retorno: você volta a trabalhar neste assunto daqui a alguns minutos, nesta mesma conversa.',
    parametros: obj(
      {
        em_minutos: { type: 'number', description: 'daqui a quantos minutos' },
        motivo: str('o que fazer na volta'),
      },
      ['em_minutos', 'motivo'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Marcar retorno em ${Number(a.em_minutos) || 60} min`,
    async executa(ctx, a) {
      const minutos = Math.max(1, Math.min(60 * 24 * 30, Number(a.em_minutos) || 60))
      const quando = Date.now() + minutos * 60_000
      const r = ctx.db.criaRotina({
        workspaceId: ctx.agente.workspaceId,
        agenteId: ctx.agente.id,
        nome: `Retorno: ${texto(a.motivo).slice(0, 60)}`,
        quando: 'uma vez',
        instrucao: `${texto(a.motivo)}${daTarefa(ctx.db, ctx.execucao.tarefaId)}`,
        conversaId: ctx.execucao.conversaId,
        proximaEm: quando,
      })
      ctx.avisa({ tipo: 'rotina', rotina: r })
      const hora = quandoNoFuso(quando, fusoDe(ctx))
      return `Volto ${hora.includes('às') ? hora : `às ${hora}`} (fuso ${fusoDe(ctx)}).`
    },
  },
  {
    nome: 'voltar_quando',
    grupo: 'tarefas',
    nivel: 'escrever',
    descricao:
      'Marca para você voltar a esta conversa quando algo acontecer, sem ficar conferindo em loop. ' +
      '"pagina": confere uma página de tempos em tempos e volta quando um texto aparecer, sumir ou quando ela ' +
      'mudar (um deploy no ar, um status, um preço). "link": cria um endereço único que, quando alguém ou um ' +
      'sistema chamar (webhook de CI, de pagamento, de formulário), te acorda aqui com o que chegou. Para voltar ' +
      'num horário, use agendar_retorno; para o fim de um processo seu, processo_iniciar já avisa.',
    parametros: obj(
      {
        tipo: { type: 'string', enum: ['pagina', 'link'], description: 'o que vigiar' },
        motivo: str('o que fazer quando acontecer'),
        url: str('pagina: o endereço https'),
        condicao: {
          type: 'string',
          enum: ['aparecer', 'sumir', 'mudar'],
          description: 'pagina: voltar quando o texto aparecer, sumir, ou quando a página mudar',
        },
        texto: str('pagina: o texto procurado (para aparecer ou sumir)'),
        a_cada_minutos: {
          type: 'number',
          description: 'pagina: de quanto em quanto tempo conferir; mínimo 5, padrão 15',
        },
        repetir: {
          type: 'boolean',
          description: 'link: acordar a cada chamada até o prazo, não só na primeira',
        },
        prazo_horas: { type: 'number', description: 'até quando vigiar; padrão 72, máximo 720 (30 dias)' },
      },
      ['tipo', 'motivo'],
    ),
    risco: () => 'baixo',
    titulo: (a) =>
      texto(a.tipo) === 'link'
        ? 'Criar um link de retorno'
        : `Voltar ${descreveCondicao({ condicao: (texto(a.condicao) || 'mudar') as CondicaoPagina, texto: texto(a.texto) })} em ${texto(
            a.url,
          )
            .replace(/^https?:\/\//, '')
            .slice(0, 50)}`,
    async executa(ctx, a) {
      const motivo = texto(a.motivo).trim().slice(0, 500)
      if (!motivo) throw new Error('diga o que fazer quando acontecer')
      if (!ctx.execucao.conversaId) throw new Error('este trabalho não está numa conversa para onde voltar')
      const ativas = ctx.db.vigiasDoAgente(ctx.agente.id, true).filter((v) => v.tipo !== 'processo')
      if (ativas.length >= MAX_VIGIAS)
        throw new Error(`você já tem ${MAX_VIGIAS} vigias ativas; cancele alguma com cancelar_vigia`)
      const horas = Math.max(1, Math.min(720, Number(a.prazo_horas) || 72))
      const base = {
        workspaceId: ctx.agente.workspaceId,
        agenteId: ctx.agente.id,
        conversaId: ctx.execucao.conversaId,
        threadId: ctx.execucao.threadId,
        pessoaId: ctx.execucao.pessoaId,
        motivo,
        expiraEm: Date.now() + horas * 3_600_000,
      }
      const prazo = dataHoraNoFuso(base.expiraEm, fusoDe(ctx))
      if (texto(a.tipo) === 'link') {
        if (!ctx.urlPublica) throw new Error('este servidor não tem endereço público para receber chamadas')
        const g = novoGancho()
        ctx.db.criaVigia({
          ...base,
          tipo: 'gancho',
          alvo: { repetir: a.repetir === true, chamadas: 0 },
          proximaEm: base.expiraEm,
          tokenHash: g.hash,
        })
        return (
          `Link de retorno (vale até ${prazo}${a.repetir === true ? ', acorda a cada chamada' : ', acorda na primeira chamada'}):\n` +
          `${ctx.urlPublica.replace(/\/$/, '')}/api/gancho/${g.token}\n` +
          'Aceita GET ou POST; o corpo (até 16 KB) chega para você. Passe o link para quem vai chamar; ele não aparece de novo.'
        )
      }
      const url = texto(a.url).trim()
      if (!/^https?:\/\//.test(url)) throw new Error('use um endereço http ou https')
      const condicao = (texto(a.condicao) || (texto(a.texto) ? 'aparecer' : 'mudar')) as CondicaoPagina
      if (!['aparecer', 'sumir', 'mudar'].includes(condicao))
        throw new Error('condição: aparecer, sumir ou mudar')
      const procura = texto(a.texto).trim().slice(0, 300)
      if (condicao !== 'mudar' && !procura) throw new Error('diga o texto que deve aparecer ou sumir')
      const aCada = Math.max(MIN_MINUTOS_PAGINA, Math.min(1440, Number(a.a_cada_minutos) || 15))
      const alvo: AlvoPagina = { url, condicao, aCada, ...(procura ? { texto: procura } : {}) }
      const leitura = await lePagina(url, rede(ctx), ctx.sinal)
      if (condicao === 'mudar') alvo.hash = leitura.hash
      else if (condicaoAtendida(alvo, leitura))
        return `Já ${condicao === 'aparecer' ? 'aparece' : 'não aparece'} "${procura}" na página agora; não criei a vigia.`
      const v = ctx.db.criaVigia({
        ...base,
        tipo: 'pagina',
        alvo: { ...alvo },
        proximaEm: Date.now() + aCada * 60_000,
      })
      return `Vigia ${v.id}: confiro a página a cada ${aCada} min e volto aqui ${descreveCondicao(alvo)}. Vale até ${prazo}.`
    },
  },
  {
    nome: 'ver_vigias',
    grupo: 'tarefas',
    nivel: 'ler',
    descricao: 'Lista as suas vigias ativas (páginas, links de retorno e processos), com o id e o prazo.',
    parametros: obj({}),
    risco: () => 'baixo',
    titulo: () => 'Ver vigias',
    async executa(ctx) {
      const lista = ctx.db.vigiasDoAgente(ctx.agente.id, true)
      if (!lista.length) return 'Você não tem vigias ativas.'
      return lista
        .map((v) => {
          const o =
            v.tipo === 'pagina'
              ? `página ${String(v.alvo.url)} ${descreveCondicao(v.alvo as unknown as AlvoPagina)}`
              : v.tipo === 'gancho'
                ? `link de retorno (${Number(v.alvo.chamadas) || 0} chamadas)`
                : `processo ${String(v.alvo.nome ?? v.alvo.processo)}`
          const ate = dataHoraNoFuso(v.expiraEm, fusoDe(ctx))
          return `${v.id} · ${o} · até ${ate} · ${v.motivo.slice(0, 120)}`
        })
        .join('\n')
    },
  },
  {
    nome: 'cancelar_vigia',
    grupo: 'tarefas',
    nivel: 'escrever',
    descricao:
      'Cancela uma vigia sua pelo id (de ver_vigias). Um link de retorno cancelado deixa de funcionar.',
    parametros: obj({ id: str('o id da vigia') }, ['id']),
    risco: () => 'baixo',
    titulo: (a) => `Cancelar a vigia ${texto(a.id)}`,
    async executa(ctx, a) {
      const v = ctx.db.vigia(texto(a.id).trim())
      if (!v || v.agenteId !== ctx.agente.id) throw new Error('essa vigia não existe')
      if (v.estado !== 'ativa') return `Essa vigia já está ${v.estado}.`
      ctx.db.atualizaVigia(v.id, { estado: 'cancelada' })
      return 'Cancelada.'
    },
  },
  {
    nome: 'trabalhar_em_segundo_plano',
    grupo: 'tarefas',
    nivel: 'escrever',
    descricao:
      'Passa um trabalho longo para você mesmo, em segundo plano: investigar logs, montar ou consertar um projeto, ' +
      'revisar muita coisa, qualquer coisa de mais que alguns passos. A conversa fica livre (você responde ' +
      'outras mensagens enquanto isso) e o relatório do trabalho chega aqui quando ele terminar. Depois de ' +
      'chamar, diga numa linha o que vai fazer e termine a sua vez; não confira o andamento em loop.',
    parametros: obj(
      {
        titulo: str('nome curto do trabalho, como "revisar os erros de ontem"'),
        pedido: str('o que fazer, com o que importa da conversa e o que deve voltar no relatório'),
      },
      ['titulo', 'pedido'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Trabalhar em segundo plano: ${texto(a.titulo).slice(0, 60)}`,
    async executa(ctx, a) {
      if (ctx.execucao.segundoPlano)
        throw new Error('você já está num trabalho em segundo plano: faça aqui mesmo')
      if (!ctx.execucao.conversaId) throw new Error('este trabalho não está numa conversa para onde voltar')
      const titulo = texto(a.titulo).trim().replace(/\s+/g, ' ').slice(0, 80)
      const pedido = texto(a.pedido).trim().slice(0, 8000)
      if (!titulo || !pedido) throw new Error('diga o título e o que fazer')
      const ativos = ctx.db
        .trabalhosDoAgente(ctx.agente.id, 20)
        .filter((x) => ['na_fila', 'rodando', 'esperando'].includes(x.estado))
      if (ativos.length >= MAX_TRABALHOS)
        throw new Error(
          `você já tem ${ativos.length} trabalhos em segundo plano andando; espere um terminar ou pare um com parar_trabalho`,
        )
      const x = ctx.db.criaExecucao({
        workspaceId: ctx.agente.workspaceId,
        agenteId: ctx.agente.id,
        conversaId: ctx.execucao.conversaId,
        threadId: ctx.execucao.threadId,
        pessoaId: ctx.execucao.pessoaId,
        tarefaId: ctx.execucao.tarefaId,
        titulo: `Segundo plano: ${titulo}`,
        segundoPlano: true,
        pedido:
          `Trabalho em segundo plano: "${titulo}".\n${pedido}\n\n` +
          'Você está em segundo plano: a conversa segue sem você e quem pediu está fazendo outras coisas. ' +
          'Vá até o fim sem pedir confirmação a cada passo. Termine com o relatório, que é a sua resposta na ' +
          'conversa: o que encontrou, o que fez e o que falta.',
      })
      ctx.db.registra({
        workspaceId: ctx.agente.workspaceId,
        tipo: 'trabalho.iniciou',
        atorTipo: 'agente',
        atorId: ctx.agente.id,
        resumo: `${ctx.agente.nome} começou em segundo plano: ${titulo}`,
        dados: { execucaoId: x.id, origem: ctx.execucao.id },
      })
      ctx.enfileira(x)
      return `Trabalho ${x.id} começou em segundo plano. O relatório chega nesta conversa quando terminar; diga em uma linha o que vai fazer e encerre a sua vez.`
    },
  },
  {
    nome: 'ver_trabalhos',
    grupo: 'tarefas',
    nivel: 'ler',
    descricao: 'Lista os seus trabalhos em segundo plano mais recentes, com o id e o estado.',
    parametros: obj({}),
    risco: () => 'baixo',
    titulo: () => 'Ver trabalhos em segundo plano',
    async executa(ctx) {
      const lista = ctx.db.trabalhosDoAgente(ctx.agente.id, 10)
      if (!lista.length) return 'Você não tem trabalhos em segundo plano.'
      return lista
        .map(
          (x) =>
            `${x.id} · ${x.titulo.replace(/^Segundo plano: /, '')} · ${ESTADO_DO_TRABALHO[x.estado] ?? x.estado}`,
        )
        .join('\n')
    },
  },
  {
    nome: 'parar_trabalho',
    grupo: 'tarefas',
    nivel: 'escrever',
    descricao: 'Para um trabalho seu em segundo plano pelo id (de ver_trabalhos).',
    parametros: obj({ id: str('o id do trabalho') }, ['id']),
    risco: () => 'baixo',
    titulo: (a) => `Parar o trabalho ${texto(a.id)}`,
    async executa(ctx, a) {
      const x = ctx.db.execucao(texto(a.id).trim())
      if (!x || x.agenteId !== ctx.agente.id || !x.segundoPlano) throw new Error('esse trabalho não existe')
      if (x.id === ctx.execucao.id)
        throw new Error('para terminar este trabalho, só responda com o relatório')
      if (['pronta', 'falhou', 'parada'].includes(x.estado)) return `Esse trabalho já terminou (${x.estado}).`
      if (!ctx.paraTrabalho) throw new Error('não dá para parar daqui')
      ctx.paraTrabalho(x.id)
      return 'Parado.'
    },
  },
]
