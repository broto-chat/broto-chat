import { mesmaLembranca } from '@broto/tipos'
import { anexosNaPasta } from '../anexosNaPasta'
import { arquivosDe, type Ferramenta, obj, str, texto } from './comum'

export const nomeDeHabilidade = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/^\/+/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)

const normaliza = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

export const ORDEM = 8

export const ferramentas: Ferramenta[] = [
  {
    nome: 'memorizar',
    grupo: 'memoria',
    nivel: 'escrever',
    descricao:
      'Guarda algo para lembrar nas próximas conversas: uma preferência, um fato sobre o trabalho ou um jeito de fazer. Use quando a pessoa pedir para lembrar, ou quando ela corrigir você de um jeito que vale para sempre. Uma frase curta. ' +
      'Correção de código que dá para conferir sempre (num repositório com contrato do projeto) vai para adicionar_regra, não para a memória.',
    parametros: obj({ texto: str('o que lembrar, numa frase') }, ['texto']),
    risco: () => 'baixo',
    titulo: () => 'Guardar na memória',
    async executa(ctx, a) {
      const t = texto(a.texto).trim().slice(0, 500)
      if (!t) throw new Error('nada para guardar')
      const ja = ctx.db.memorias(ctx.agente.id).find((m) => mesmaLembranca(m.texto, t))
      if (ja) {
        if (t.length > ja.texto.length) {
          const m = ctx.db.atualizaMemoria(ja.id, { texto: t })
          if (m) ctx.avisa({ tipo: 'memoria', memoria: m })
          return 'Já sabia disso; atualizei com o texto novo.'
        }
        return 'Já estava guardado.'
      }
      const m = ctx.db.criaMemoria({
        workspaceId: ctx.agente.workspaceId,
        agenteId: ctx.agente.id,
        texto: t,
        origem: 'agente',
      })
      ctx.avisa({ tipo: 'memoria', memoria: m })
      ctx.partes.push({ tipo: 'memoria', memoriaId: m.id, texto: m.texto })
      return 'Guardado.'
    },
  },
  {
    nome: 'buscar_memoria',
    grupo: 'memoria',
    nivel: 'ler',
    descricao:
      'Procura na sua memória lembranças que não estão no topo (as mais antigas). Use antes de agir num assunto em que você pode ter uma regra guardada.',
    parametros: obj({ busca: str('palavras do assunto') }, ['busca']),
    risco: () => 'baixo',
    titulo: (a) => `Buscar na memória: ${texto(a.busca)}`,
    async executa(ctx, a) {
      const termos = normaliza(texto(a.busca))
        .split(' ')
        .filter((x) => x.length > 2)
      if (!termos.length) throw new Error('diga o que buscar')
      const todas = ctx.db.memorias(ctx.agente.id, 'ativa')
      const ids = (await ctx.buscaSimilar?.(todas, texto(a.busca))) ?? null
      if (ids?.length) {
        const porId = new Map(todas.map((m) => [m.id, m]))
        return ids.map((id) => `- ${porId.get(id)?.texto}`).join('\n')
      }
      const achadas = todas
        .map((m) => ({ m, n: termos.filter((t) => normaliza(m.texto).includes(t)).length }))
        .filter((x) => x.n > 0)
        .sort((x, y) => y.n - x.n)
        .slice(0, 12)
      if (!achadas.length) return 'Nada na memória sobre isso.'
      return achadas.map((x) => `- ${x.m.texto}`).join('\n')
    },
  },
  {
    nome: 'usar_habilidade',
    grupo: 'memoria',
    nivel: 'ler',
    descricao: 'Lê os passos de uma habilidade salva do time, para seguir à risca.',
    parametros: obj({ nome: str('nome da habilidade, sem a barra') }, ['nome']),
    risco: () => 'baixo',
    titulo: (a) => `Seguir /${nomeDeHabilidade(texto(a.nome))}`,
    async executa(ctx, a) {
      const h = ctx.db.habilidadePorNome(ctx.agente.workspaceId, nomeDeHabilidade(texto(a.nome)))
      if (!h || (h.agenteId && h.agenteId !== ctx.agente.id)) throw new Error('habilidade não encontrada')
      ctx.db.usaHabilidade(h.id)
      const arquivos = await anexosNaPasta(ctx.db, h, (c, d) => arquivosDe(ctx).escrever(c, d))
      return `${h.titulo}\n\n${h.instrucao}${arquivos}`
    },
  },
  {
    nome: 'salvar_habilidade',
    grupo: 'memoria',
    nivel: 'escrever',
    descricao:
      'Salva um jeito de fazer como habilidade do time, para repetir depois com /nome ou numa rotina. Use quando a pessoa ensinar um passo a passo e pedir para guardar.',
    parametros: obj(
      {
        nome: str('nome curto, vira /nome'),
        titulo: str('título legível'),
        instrucao: str('os passos, claros o bastante para outro agente seguir'),
      },
      ['nome', 'titulo', 'instrucao'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Salvar a habilidade /${nomeDeHabilidade(texto(a.nome))}`,
    async executa(ctx, a) {
      const nome = nomeDeHabilidade(texto(a.nome))
      if (!nome) throw new Error('nome inválido')
      const existe = ctx.db.habilidadePorNome(ctx.agente.workspaceId, nome, true)
      const h = existe
        ? ctx.db.atualizaHabilidade(existe.id, { titulo: texto(a.titulo), instrucao: texto(a.instrucao) })
        : ctx.db.criaHabilidade({
            workspaceId: ctx.agente.workspaceId,
            nome,
            titulo: texto(a.titulo, nome),
            instrucao: texto(a.instrucao),
            descricao: `Ensinada a ${ctx.agente.nome}`,
          })
      if (h) ctx.avisa({ tipo: 'habilidade', habilidade: h })
      return `Habilidade /${nome} ${existe ? 'atualizada' : 'salva'}.`
    },
  },
]
