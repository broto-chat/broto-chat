import { extname } from 'node:path'
import { type Agente, dataHoraNoFuso, dataNoFuso, type Id, leEstados, type Tarefa } from '@broto/tipos'
import {
  type Contexto,
  entregaDoArquivo,
  type Ferramenta,
  fusoDe,
  guardaProva,
  obj,
  str,
  TAREFA_PELO_NUMERO,
  TIPOS_DE_IMAGEM,
  tarefaDa,
  texto,
} from './comum'

export function tarefaVisivel(
  t: Pick<Tarefa, 'agenteId'>,
  agente: Pick<Agente, 'id' | 'setorId'>,
  setorDoDono: (id: Id) => Id | null | undefined,
  principalId: Id | null,
) {
  if (agente.id === principalId || !t.agenteId || t.agenteId === agente.id) return true
  const setor = setorDoDono(t.agenteId)
  return !setor || setor === agente.setorId
}

function quadroDe(ctx: Contexto, arquivadas = false) {
  const ws = ctx.db.workspace(ctx.agente.workspaceId)
  const agentes = new Map(ctx.db.agentes(ctx.agente.workspaceId).map((a) => [a.id, a]))
  return ctx.db
    .tarefas(ctx.agente.workspaceId)
    .filter((t) => arquivadas || !t.arquivada)
    .filter((t) =>
      tarefaVisivel(t, ctx.agente, (id) => agentes.get(id)?.setorId, ws?.ajustes.principalId ?? null),
    )
}

const ESTADOS_TAREFA: Record<string, string> = {
  a_fazer: 'a fazer',
  fazendo: 'fazendo',
  revisao: 'revisão',
  feita: 'feita',
}

const ORDEM_ESTADO = ['fazendo', 'revisao', 'a_fazer', 'feita']

const ORDEM_PRIORIDADE = ['alta', 'normal', 'baixa']

export function linhaDoQuadro(t: Tarefa, dono: string, fuso: string) {
  const feitos = t.plano.filter((i) => i.feito).length
  return [
    `#${t.numero} [${ESTADOS_TAREFA[t.estado] ?? t.estado}] ${t.titulo.slice(0, 120)}`,
    `dono: ${dono}`,
    ...(t.prioridade !== 'normal' ? [`prioridade ${t.prioridade}`] : []),
    ...(t.prazo ? [`prazo ${dataNoFuso(t.prazo, fuso)}`] : []),
    ...(t.plano.length ? [`plano ${feitos}/${t.plano.length}`] : []),
    ...(t.arquivada ? ['arquivada'] : []),
  ].join(' · ')
}

const FORMATOS_DE_VIDEO = new Set(['webm', 'mp4', 'mov'])

export const ORDEM = 5

export const ferramentas: Ferramenta[] = [
  {
    nome: 'criar_tarefa',
    grupo: 'tarefas',
    nivel: 'escrever',
    descricao: 'Cria uma tarefa no quadro do time, opcionalmente para um agente pelo nome.',
    parametros: obj(
      { titulo: str('título curto'), descricao: str('detalhes'), agente: str('nome do agente, opcional') },
      ['titulo'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Criar tarefa "${texto(a.titulo).slice(0, 60)}"`,
    async executa(ctx, a) {
      const alvo = a.agente ? ctx.db.agentePorNome(ctx.agente.workspaceId, texto(a.agente)) : null
      const t = ctx.db.criaTarefa({
        workspaceId: ctx.agente.workspaceId,
        titulo: texto(a.titulo),
        descricao: texto(a.descricao),
        agenteId: alvo?.id ?? null,
        conversaId: ctx.execucao.conversaId,
      })
      ctx.avisa({ tipo: 'tarefa', tarefa: t })
      return `Tarefa #${t.numero} criada${alvo ? ` para ${alvo.nome}` : ''}.`
    },
  },
  {
    nome: 'comentar_tarefa',
    grupo: 'tarefas',
    nivel: 'escrever',
    descricao: 'Deixa um comentário numa tarefa do quadro (pelo número), para quem acompanha.',
    parametros: obj(
      { numero: { type: 'number', description: 'número da tarefa' }, texto: str('o comentário') },
      ['numero', 'texto'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Comentar na tarefa #${Number(a.numero)}`,
    async executa(ctx, a) {
      const t = quadroDe(ctx, true).find((x) => x.numero === Number(a.numero))
      if (!t) throw new Error(`não há tarefa #${Number(a.numero)} que você possa ver`)
      const x = ctx.db.comentaTarefa(t.id, {
        autorTipo: 'agente',
        autorId: ctx.agente.id,
        texto: texto(a.texto),
      })
      if (x) ctx.avisa({ tipo: 'tarefa', tarefa: x })
      return `Comentei na tarefa #${t.numero}.`
    },
  },
  {
    nome: 'ver_quadro',
    grupo: 'tarefas',
    nivel: 'ler',
    descricao:
      'Lista as tarefas do quadro do time: número, estado, título, dono, prioridade, prazo e plano. Filtre por estado, por dono ou por palavras. ' +
      'Use antes de dizer quem cuida de quê, de distribuir trabalho ou de começar algo que talvez já tenha dono.',
    parametros: obj({
      estado: str('a_fazer, fazendo, revisao ou feita; opcional'),
      dono: str('nome do agente, "eu" ou "ninguém"; opcional'),
      busca: str('palavras no título ou na descrição; opcional'),
      arquivadas: { type: 'boolean', description: 'incluir as arquivadas' },
    }),
    risco: () => 'baixo',
    titulo: () => 'Ver o quadro de tarefas',
    async executa(ctx, a) {
      const fuso = fusoDe(ctx)
      const nomes = new Map(ctx.db.agentes(ctx.agente.workspaceId).map((x) => [x.id, x.nome]))
      const estado = texto(a.estado).trim()
      if (estado && !ESTADOS_TAREFA[estado]) throw new Error('estado é a_fazer, fazendo, revisao ou feita')
      const dono = texto(a.dono).trim().toLowerCase()
      const busca = texto(a.busca).trim().toLowerCase()
      const semDono = ['ninguém', 'ninguem', 'sem dono', 'nenhum'].includes(dono)
      const todas = quadroDe(ctx, a.arquivadas === true)
      const lista = todas
        .filter((t) => !estado || t.estado === estado)
        .filter((t) =>
          !dono
            ? true
            : semDono
              ? !t.agenteId
              : dono === 'eu'
                ? t.agenteId === ctx.agente.id
                : (nomes.get(t.agenteId ?? '') ?? '').toLowerCase() === dono,
        )
        .filter((t) => !busca || `${t.titulo}\n${t.descricao}`.toLowerCase().includes(busca))
        .sort(
          (x, y) =>
            ORDEM_ESTADO.indexOf(x.estado) - ORDEM_ESTADO.indexOf(y.estado) ||
            ORDEM_PRIORIDADE.indexOf(x.prioridade) - ORDEM_PRIORIDADE.indexOf(y.prioridade) ||
            x.numero - y.numero,
        )
      if (!lista.length)
        return todas.length
          ? 'Nenhuma tarefa com esse filtro.'
          : 'O quadro não tem tarefas que você possa ver.'
      const MAX = 60
      const linhas = lista
        .slice(0, MAX)
        .map((t) => `- ${linhaDoQuadro(t, t.agenteId ? (nomes.get(t.agenteId) ?? '?') : 'ninguém', fuso)}`)
      return [
        `${lista.length} tarefa${lista.length === 1 ? '' : 's'}${lista.length > MAX ? ` (mostrando ${MAX}; filtre para ver o resto)` : ''}:`,
        ...linhas,
        'Detalhes de uma tarefa (descrição, plano, diário e comentários): ler_tarefa com o número.',
      ].join('\n')
    },
  },
  {
    nome: 'ler_tarefa',
    grupo: 'tarefas',
    nivel: 'ler',
    descricao:
      'Lê uma tarefa do quadro pelo número: descrição, dono, quem criou, plano, diário, provas e os últimos comentários.',
    parametros: obj({ numero: { type: 'number', description: 'número da tarefa' } }, ['numero']),
    risco: () => 'baixo',
    titulo: (a) => `Ler a tarefa #${Number(a.numero)}`,
    async executa(ctx, a) {
      const t = quadroDe(ctx, true).find((x) => x.numero === Number(a.numero))
      if (!t) throw new Error(`não há tarefa #${Number(a.numero)} que você possa ver`)
      const fuso = fusoDe(ctx)
      const quem = (tipo: string, id: Id | null) =>
        (id && (tipo === 'agente' ? ctx.db.agente(id)?.nome : ctx.db.pessoa(id)?.nome)) || '?'
      const dono = t.agenteId ? quem('agente', t.agenteId) : 'ninguém'
      const criou = t.criadaPor
        ? (ctx.db.pessoa(t.criadaPor)?.nome ?? ctx.db.agente(t.criadaPor)?.nome ?? '?')
        : '?'
      return [
        linhaDoQuadro(t, dono, fuso),
        `Criada por ${criou} em ${dataHoraNoFuso(t.criadoEm, fuso)}; mudou por último em ${dataHoraNoFuso(t.atualizadoEm, fuso)}.`,
        t.descricao.trim() ? `Descrição:\n${t.descricao.trim().slice(0, 3000)}` : 'Sem descrição.',
        t.plano.length
          ? `Plano:\n${t.plano.map((i) => `- [${i.feito ? 'x' : ' '}] ${i.texto}${i.verificacao ? ` (conferido: ${i.verificacao.slice(0, 160)})` : ''}`).join('\n')}`
          : '',
        t.progresso.length
          ? `Diário (os últimos):\n${t.progresso
              .slice(-5)
              .map((p) => `- ${dataHoraNoFuso(p.em, fuso)}: ${p.texto.slice(0, 400)}`)
              .join('\n')}`
          : '',
        t.provas.length
          ? `Provas: ${t.provas
              .map((p) => p.titulo)
              .join('; ')
              .slice(0, 600)}`
          : '',
        t.comentarios.length
          ? `Comentários (os últimos):\n${t.comentarios
              .slice(-10)
              .map(
                (c) =>
                  `- ${dataHoraNoFuso(c.em, fuso)}, ${quem(c.autorTipo, c.autorId)}: ${c.texto.slice(0, 500)}`,
              )
              .join('\n')}`
          : 'Sem comentários.',
      ]
        .filter(Boolean)
        .join('\n\n')
    },
  },
  {
    nome: 'mover_tarefa',
    grupo: 'tarefas',
    nivel: 'escrever',
    categoria: 'tarefas',
    descricao:
      'Muda uma tarefa do quadro pelo número: o estado (a_fazer, fazendo, revisao, feita), o dono (nome do agente, ou "ninguém"), a prioridade (baixa, normal, alta) ' +
      'ou arquiva (tira do quadro; nada se apaga). Diga o motivo: ele vira comentário na tarefa. Não começa o trabalho de ninguém: para isso, chame o dono.',
    parametros: obj(
      {
        numero: { type: 'number', description: 'número da tarefa' },
        estado: str('a_fazer, fazendo, revisao ou feita; opcional'),
        dono: str('nome do agente, ou "ninguém"; opcional'),
        prioridade: str('baixa, normal ou alta; opcional'),
        arquivar: { type: 'boolean', description: 'tirar do quadro (fica nas arquivadas)' },
        motivo: str('por que muda, em uma frase'),
      },
      ['numero', 'motivo'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Mudar a tarefa #${Number(a.numero)}`,
    async executa(ctx, a) {
      const t = quadroDe(ctx, true).find((x) => x.numero === Number(a.numero))
      if (!t) throw new Error(`não há tarefa #${Number(a.numero)} que você possa ver`)
      const motivo = texto(a.motivo).trim()
      if (!motivo) throw new Error('diga o motivo da mudança')
      const muda: Partial<Pick<Tarefa, 'estado' | 'agenteId' | 'prioridade' | 'arquivada'>> = {}
      const feito: string[] = []
      const estado = texto(a.estado).trim()
      if (estado) {
        if (!ESTADOS_TAREFA[estado]) throw new Error('estado é a_fazer, fazendo, revisao ou feita')
        if (estado !== t.estado) {
          muda.estado = estado as Tarefa['estado']
          feito.push(`estado: ${ESTADOS_TAREFA[t.estado]} → ${ESTADOS_TAREFA[estado]}`)
        }
      }
      const dono = texto(a.dono).trim()
      if (dono) {
        const ninguem = ['ninguém', 'ninguem', 'sem dono', 'nenhum'].includes(dono.toLowerCase())
        const alvo = ninguem ? null : ctx.db.agentePorNome(ctx.agente.workspaceId, dono)
        if (!ninguem && (!alvo || alvo.arquivado)) throw new Error(`não há agente chamado ${dono}`)
        const novo = alvo?.id ?? null
        if (novo !== t.agenteId) {
          muda.agenteId = novo
          const antes = t.agenteId ? (ctx.db.agente(t.agenteId)?.nome ?? '?') : 'ninguém'
          feito.push(`dono: ${antes} → ${alvo?.nome ?? 'ninguém'}`)
        }
      }
      const prioridade = texto(a.prioridade).trim()
      if (prioridade) {
        if (!ORDEM_PRIORIDADE.includes(prioridade)) throw new Error('prioridade é baixa, normal ou alta')
        if (prioridade !== t.prioridade) {
          muda.prioridade = prioridade as Tarefa['prioridade']
          feito.push(`prioridade: ${t.prioridade} → ${prioridade}`)
        }
      }
      if (a.arquivar === true && !t.arquivada) {
        muda.arquivada = true
        feito.push('arquivada')
      }
      if (!feito.length) return `A tarefa #${t.numero} já estava assim; nada mudou.`
      ctx.db.atualizaTarefa(t.id, muda)
      const x = ctx.db.comentaTarefa(t.id, {
        autorTipo: 'agente',
        autorId: ctx.agente.id,
        texto: `${feito.join('; ')}. Motivo: ${motivo.slice(0, 300)}`,
      })
      if (x) ctx.avisa({ tipo: 'tarefa', tarefa: x })
      return `Tarefa #${t.numero}: ${feito.join('; ')}.`
    },
  },
  {
    nome: 'planejar',
    grupo: 'tarefas',
    nivel: 'escrever',
    categoria: 'tarefas',
    descricao:
      'Numa tarefa longa, escreve o plano: itens pequenos e verificáveis, na ordem. Fica salvo na tarefa, e a próxima sessão retoma dele. ' +
      'Um plano já começado não é trocado: use substituir=true só se a pessoa mudou o pedido.',
    parametros: obj(
      {
        itens: { type: 'array', items: { type: 'string' }, description: 'os itens, do primeiro ao último' },
        substituir: { type: 'boolean', description: 'trocar um plano que já existe' },
        ...TAREFA_PELO_NUMERO,
      },
      ['itens'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Planejar ${Array.isArray(a.itens) ? a.itens.length : 0} itens`,
    async executa(ctx, a) {
      const t = tarefaDa(ctx, a)
      const itens = (Array.isArray(a.itens) ? a.itens : [])
        .map((x) => texto(x).trim())
        .filter(Boolean)
        .slice(0, 40)
      if (!itens.length) throw new Error('mande ao menos um item')
      if (t.plano.length && a.substituir !== true)
        throw new Error(
          'esta tarefa já tem plano; siga com marcar_item, ou use substituir=true se o pedido mudou',
        )
      const x = ctx.db.atualizaTarefa(t.id, {
        plano: itens.map((texto, i) => ({
          id: String(i + 1),
          texto: texto.slice(0, 300),
          feito: false,
          verificacao: '',
        })),
      })
      if (x) ctx.avisa({ tipo: 'tarefa', tarefa: x })
      return `Plano salvo com ${itens.length} itens. Trabalhe num item por vez.`
    },
  },
  {
    nome: 'marcar_item',
    grupo: 'tarefas',
    nivel: 'escrever',
    categoria: 'tarefas',
    descricao:
      'Marca um item do plano como feito. Só marque depois de conferir que funciona de verdade (rodou, abriu, o teste passou), e diga como conferiu.',
    parametros: obj(
      {
        numero: { type: 'number', description: 'número do item no plano' },
        verificacao: str('como você conferiu que ficou pronto'),
        ...TAREFA_PELO_NUMERO,
      },
      ['numero', 'verificacao'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Concluir o item ${Number(a.numero)}`,
    async executa(ctx, a) {
      const t = tarefaDa(ctx, a)
      const id = String(Number(a.numero))
      const item = t.plano.find((i) => i.id === id)
      if (!item) throw new Error(`o plano não tem item ${id}`)
      const verificacao = texto(a.verificacao).trim()
      if (verificacao.length < 8) throw new Error('diga como conferiu que o item ficou pronto')
      const plano = t.plano.map((i) =>
        i.id === id ? { ...i, feito: true, verificacao: verificacao.slice(0, 500) } : i,
      )
      const x = ctx.db.atualizaTarefa(t.id, { plano })
      if (x) ctx.avisa({ tipo: 'tarefa', tarefa: x })
      const falta = plano.filter((i) => !i.feito)
      return falta.length
        ? `Feito. Próximo: ${falta[0]?.id}. ${falta[0]?.texto}`
        : 'Feito. Todos os itens do plano estão prontos.'
    },
  },
  {
    nome: 'anexar_prova',
    grupo: 'tarefas',
    nivel: 'escrever',
    categoria: 'tarefas',
    descricao:
      'Anexa à tarefa uma prova de que funciona, para a revisão olhar antes do código. Mande uma das três: ' +
      'caminho de um print ou vídeo da tela rodando (png, jpg, webp, gif, webm, mp4) na sua pasta; ' +
      'estados, o diagrama do ponto de vista de quem usa, uma transição por linha ("Lista vazia -> Com itens: adicionar"); ' +
      'ou saida, o resultado de um teste ou comando. Diga em funcao qual função do mapa de funções a prova mostra, se o projeto tiver mapa. ' +
      'Antes de pôr a tarefa em revisão, anexe ao menos uma prova.',
    parametros: obj(
      {
        titulo: str('o que a prova mostra, curto'),
        caminho: str('print ou vídeo na sua pasta'),
        estados: str('transições, uma por linha: origem -> destino: ação'),
        saida: str('saída de teste ou comando'),
        funcao: str('id da função no mapa de funções'),
        ...TAREFA_PELO_NUMERO,
      },
      ['titulo'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Anexar a prova ${texto(a.titulo).slice(0, 60)}`,
    async executa(ctx, a) {
      const titulo = texto(a.titulo).trim().slice(0, 120)
      if (!titulo) throw new Error('diga o que a prova mostra')
      const funcao = texto(a.funcao).trim().slice(0, 60) || undefined
      const dadas = ['caminho', 'estados', 'saida'].filter((k) => texto(a[k]).trim())
      if (dadas.length !== 1) throw new Error('mande uma só: caminho, estados ou saida')
      tarefaDa(ctx, a)
      let t: ReturnType<typeof guardaProva>
      if (texto(a.caminho).trim()) {
        const caminho = texto(a.caminho).trim()
        const formato = extname(caminho).slice(1).toLowerCase()
        const video = FORMATOS_DE_VIDEO.has(formato)
        if (!video && !TIPOS_DE_IMAGEM[`.${formato}`])
          throw new Error('a prova em arquivo é um print (png, jpg, webp, gif) ou um vídeo (webm, mp4, mov)')
        const e = await entregaDoArquivo(ctx, caminho, titulo)
        t = guardaProva(
          ctx,
          {
            tipo: video ? 'video' : 'imagem',
            titulo,
            entregaId: e.id,
            ...(funcao ? { funcao } : {}),
          },
          a,
        )
      } else if (texto(a.estados).trim()) {
        const { transicoes, erros } = leEstados(texto(a.estados))
        if (erros.length) throw new Error(erros.slice(0, 3).join('; '))
        if (transicoes.length < 2)
          throw new Error('um diagrama de estados precisa de ao menos duas transições')
        t = guardaProva(
          ctx,
          {
            tipo: 'estados',
            titulo,
            texto: transicoes
              .map((x) => `${x.de} -> ${x.para}${x.acao ? `: ${x.acao}` : ''}`)
              .join('\n')
              .slice(0, 4000),
            ...(funcao ? { funcao } : {}),
          },
          a,
        )
      } else {
        t = guardaProva(
          ctx,
          {
            tipo: 'saida',
            titulo,
            texto: texto(a.saida).slice(-4000),
            ...(funcao ? { funcao } : {}),
          },
          a,
        )
      }
      return `Prova anexada à tarefa #${t.numero}: ${titulo}. A tarefa tem ${t.provas.length} prova(s).`
    },
  },
]
