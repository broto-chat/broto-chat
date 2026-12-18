import type { Banco } from '@broto/db'
import {
  type Agente,
  achaSecao,
  completaSecoes,
  confereSensivel,
  cortaNoOrcamento,
  linksDe,
  type PaginaWiki,
  secoesDe,
  tipoDe,
} from '@broto/tipos'
import { type Ferramenta, obj, str, texto } from './comum'

export const nomeDeSlug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)

export function slugLivre(db: Banco, ws: string, base: string) {
  let s = base
  for (let i = 2; db.paginaPorSlug(ws, s); i++) s = `${base}-${i}`
  return s
}

const visivel = (n: PaginaWiki, a: Agente) => !n.setorId || n.setorId === a.setorId

export const ORDEM = 9

export const ferramentas: Ferramenta[] = [
  {
    nome: 'buscar_cerebro',
    grupo: 'wiki',
    nivel: 'ler',
    descricao:
      'Busca no cérebro do time (regras, processos, decisões, como fazer). Devolve as notas mais relevantes com o resumo e um trecho. Busque antes de perguntar algo que o time pode ter registrado.',
    parametros: obj(
      {
        consulta: str('palavras do assunto, como "aprovação de pedido" ou "deploy produção"'),
        tipo: str('opcional: só um tipo de nota (o id que aparece no índice)'),
      },
      ['consulta'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Buscar "${texto(a.consulta)}" no cérebro`,
    async executa(ctx, a) {
      const ws = ctx.db.workspace(ctx.agente.workspaceId)
      if (!ws) throw new Error('workspace sumiu')
      const tipo = texto(a.tipo).trim()
      const achados = ctx.db
        .buscaCerebro(ws.id, texto(a.consulta), { ...(tipo ? { tipo } : {}), limite: 12 })
        .filter((x) => visivel(x.nota, ctx.agente))
        .slice(0, 6)
      if (!achados.length)
        return 'Nada no cérebro sobre isso. Se você descobrir e for algo que vale para o time, registre com escrever_nota.'
      const linhas = achados.map(({ nota: n, trecho }) => {
        const t = tipoDe(ws.ajustes.cerebro, n.tipo)
        return `- ${n.slug} [${t.id}] ${n.titulo}${n.resumo ? ` — ${n.resumo}` : ''}${trecho ? `\n  ${trecho}` : ''}`
      })
      const { texto: saida, cortou } = cortaNoOrcamento(
        linhas.join('\n'),
        Math.min(2400, ws.ajustes.cerebro.orcamento),
      )
      return `${saida}${cortou ? '\n(mais resultados cortados; refine a busca)' : ''}\nLeia uma com ler_nota (de preferência só a seção que interessa).`
    },
  },
  {
    nome: 'ler_nota',
    grupo: 'wiki',
    nivel: 'ler',
    descricao:
      'Lê uma nota do cérebro. Com secao, traz só aquela parte (mais barato). Nota longa vem com o sumário das seções para você pedir a que precisa.',
    parametros: obj(
      {
        nota: str('endereço da nota (slug), como aparece na busca ou no índice'),
        secao: str('opcional: o título (ou parte) de uma seção, como "Passo a passo"'),
      },
      ['nota'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Ler ${texto(a.nota)}${texto(a.secao) ? ` › ${texto(a.secao)}` : ''}`,
    async executa(ctx, a) {
      const ws = ctx.db.workspace(ctx.agente.workspaceId)
      if (!ws) throw new Error('workspace sumiu')
      const n = ctx.db.paginaPorSlug(ws.id, nomeDeSlug(texto(a.nota)))
      if (!n || n.estado === 'arquivada' || !visivel(n, ctx.agente))
        throw new Error(`a nota ${texto(a.nota)} não existe`)
      const t = tipoDe(ws.ajustes.cerebro, n.tipo)
      const cab = `# ${n.titulo} [${t.nome}]${n.estado === 'sugerida' ? ' (sugestão, ainda não aprovada)' : ''}${n.resumo ? `\n${n.resumo}` : ''}`
      const orc = ws.ajustes.cerebro.orcamento
      const pedida = texto(a.secao).trim()
      if (pedida) {
        const s = achaSecao(n.corpo, pedida)
        if (!s)
          return `${cab}\nNão há seção "${pedida}". Seções: ${secoesDe(n.corpo)
            .map((x) => x.titulo)
            .join(' · ')}`
        const { texto: c, cortou } = cortaNoOrcamento(s.texto || '(vazia)', orc)
        return `${cab}\n\n## ${s.titulo}\n${c}${cortou ? '\n(cortado no limite)' : ''}`
      }
      const ligacoes = linksDe(n.corpo)
      const { texto: c, cortou } = cortaNoOrcamento(n.corpo, orc)
      const sumario = cortou
        ? `\n(cortado no limite; peça uma seção: ${secoesDe(n.corpo)
            .map((x) => x.titulo)
            .join(' · ')})`
        : ''
      return `${cab}\n\n${c}${sumario}${ligacoes.length ? `\n\nLigações: ${ligacoes.join(', ')}` : ''}`
    },
  },
  {
    nome: 'escrever_nota',
    grupo: 'wiki',
    nivel: 'escrever',
    descricao:
      'Registra no cérebro algo que vale para o time: uma regra, um processo, uma decisão, um problema resolvido. Use o tipo certo e as seções dele; o resumo é uma linha. Para mudar uma nota, leia antes e mande o corpo inteiro novo. Nunca escreva senhas, chaves, documentos ou dados pessoais.',
    parametros: obj(
      {
        tipo: str('id do tipo de nota, como aparece no índice do cérebro'),
        titulo: str('título curto'),
        resumo: str('uma linha: o que a nota diz, para quem só ler a busca'),
        corpo: str(
          'o texto em markdown, com as seções do tipo em títulos ##; ligue outras notas com [[endereço]]',
        ),
        nota: str('opcional: endereço de uma nota que existe, para atualizar'),
        motivo: str('por que registrar (aparece para quem revisa)'),
      },
      ['tipo', 'titulo', 'resumo', 'corpo'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Registrar "${texto(a.titulo)}" no cérebro`,
    async executa(ctx, a) {
      const ws = ctx.db.workspace(ctx.agente.workspaceId)
      if (!ws) throw new Error('workspace sumiu')
      const regras = ws.ajustes.cerebro
      const titulo = texto(a.titulo).trim().slice(0, 120)
      const resumo = texto(a.resumo).trim().replace(/\s+/g, ' ').slice(0, 200)
      if (!titulo || !resumo) throw new Error('falta o título ou o resumo')
      const existe = texto(a.nota) ? ctx.db.paginaPorSlug(ws.id, nomeDeSlug(texto(a.nota))) : null
      if (texto(a.nota) && !existe)
        throw new Error(`a nota ${texto(a.nota)} não existe; deixe nota vazio para criar`)
      const t = regras.tipos.find((x) => x.id === (texto(a.tipo).trim() || existe?.tipo))
      if (!t)
        throw new Error(
          `não existe o tipo ${texto(a.tipo)}; os tipos são: ${regras.tipos.map((x) => x.id).join(', ')}`,
        )
      if (t.escrita === 'pessoas')
        throw new Error(`notas do tipo ${t.nome} só pessoas escrevem; sugira na conversa o que mudar`)
      const corpo = completaSecoes(texto(a.corpo).slice(0, 40_000), t)
      const sensivel = confereSensivel(`${titulo}\n${resumo}\n${corpo}`, regras.nuncaGuardar)
      if (sensivel.length)
        throw new Error(
          `não guardei: ${sensivel.join('; ')}. Tire essa parte e tente de novo, ou não registre.`,
        )
      const motivo = texto(a.motivo).trim().slice(0, 300)
      const revisa = t.escrita === 'revisao' || Boolean(existe?.sempre)
      let n: PaginaWiki | null
      if (existe) {
        n =
          revisa && existe.estado === 'ativa'
            ? ctx.db.atualizaPagina(existe.id, {
                proposta: { titulo, resumo, corpo, motivo, agenteId: ctx.agente.id, em: Date.now() },
                editorTipo: existe.editorTipo,
                editorId: existe.editorId,
                revisadaEm: existe.revisadaEm,
              })
            : ctx.db.atualizaPagina(existe.id, {
                titulo,
                resumo,
                corpo,
                tipo: t.id,
                editorTipo: 'agente',
                editorId: ctx.agente.id,
              })
      } else {
        n = ctx.db.criaPagina({
          workspaceId: ws.id,
          slug: slugLivre(ctx.db, ws.id, nomeDeSlug(titulo) || 'nota'),
          titulo,
          resumo,
          corpo,
          tipo: t.id,
          setorId: ctx.agente.setorId,
          estado: revisa ? 'sugerida' : 'ativa',
          autorTipo: 'agente',
          autorId: ctx.agente.id,
        })
      }
      if (!n) throw new Error('não deu para salvar')
      ctx.db.registra({
        workspaceId: ws.id,
        tipo: revisa ? 'cerebro.sugerido' : existe ? 'cerebro.alterado' : 'cerebro.criado',
        atorTipo: 'agente',
        atorId: ctx.agente.id,
        resumo: `${revisa ? 'Sugeriu' : existe ? 'Atualizou' : 'Registrou'} "${titulo}" no cérebro`,
        dados: { paginaId: n.id, motivo },
      })
      ctx.avisa({ tipo: 'pagina', pagina: n })
      ctx.partes.push({ tipo: 'pagina', paginaId: n.id, titulo: n.titulo, nova: !existe })
      return revisa
        ? `Sugestão registrada em ${n.slug}; uma pessoa do time revisa antes de valer.`
        : `Nota ${n.slug} ${existe ? 'atualizada' : 'criada'}.`
    },
  },
]
