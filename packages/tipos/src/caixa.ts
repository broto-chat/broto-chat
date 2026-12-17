import type { ErroContaIa } from './erroConta'
import type { Proposta } from './gestao'
import type {
  Agente,
  Aprovacao,
  Conversa,
  Entrega,
  Execucao,
  Id,
  Mensagem,
  PaginaWiki,
  Tarefa,
} from './index'

/**
 * Um item da caixa de entrada: algo que aconteceu e pode precisar de você. A chave é estável
 * (o mesmo fato gera a mesma chave), para lidas e arquivadas não voltarem.
 */
export interface ItemCaixa {
  chave: string
  tipo:
    | 'aprovacao'
    | 'proposta'
    | 'pergunta'
    | 'enquete'
    | 'mencao'
    | 'direta'
    | 'thread'
    | 'falha'
    | 'entrega'
    | 'revisao'
    | 'wiki'
    | 'servidor'
  titulo: string
  texto: string
  em: number
  /** quem fez: um agente (Broto) ou uma pessoa (iniciais) */
  agenteId: Id | null
  autor: string
  /** para onde o item leva */
  alvo:
    | { tela: 'conversa'; conversaId: Id; threadId?: Id | null }
    | { tela: 'aprovar'; aprovacaoId: Id }
    | { tela: 'tarefa'; tarefaId: Id }
    | { tela: 'entrega'; entregaId: Id }
    | { tela: 'wiki'; paginaId: Id }
    | { tela: 'servidor' }
  /** pede uma ação sua (aprovar, revisar, responder, votar) e não some ao ler */
  pendente: boolean
  /** o que dá para fazer ali mesmo na caixa, sem abrir a conversa (ADR 0086) */
  acao?:
    | { tipo: 'escolhas'; mensagemId: Id; opcoes: string[] }
    | { tipo: 'enquete'; mensagemId: Id; opcoes: string[]; multipla: boolean; fechaEm: number }
  /** onde aconteceu: "#tarefas", "conversa com a Sol" */
  onde?: string
  /** falha por causa da conta de IA: o código, a conta e quando volta */
  erroConta?: ErroContaIa
  /** o erro como o motor guardou, para o "Ver detalhe" recolhido de Problemas */
  detalhe?: string
}

export interface DadosCaixa {
  pessoa: { id: Id; nome: string }
  agentes: Agente[]
  conversas: Conversa[]
  pessoas: { id: Id; nome: string }[]
  aprovacoes: Aprovacao[]
  mensagens: Mensagem[]
  execucoes: Execucao[]
  entregas: Entrega[]
  tarefas: Tarefa[]
  paginas: PaginaWiki[]
  /** respostas de agente com opções que ninguém escolheu ainda (ADR 0064) */
  perguntas?: Mensagem[]
  /** enquetes abertas nas conversas desta pessoa (ADR 0078) */
  enquetes?: Mensagem[]
  /** respostas de outros nas threads em que esta pessoa escreveu */
  threads?: Mensagem[]
  /** propostas do braço direito que esta pessoa decide */
  propostas?: Proposta[]
  /** problemas de saúde do servidor, só para quem cuida dos ajustes */
  avisosServidor?: { chave: string; titulo: string; texto: string; em: number }[]
  /** só o que aconteceu depois disto (aprovações e revisões pendentes entram sempre) */
  desde: number
}

const corta = (s: string, n = 160) => {
  const t = s.replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, n - 1)}…` : t
}

const ERRO_CRU = /saiu com \d+\s*:|duration_api_ms|session_id|"is_error"|"usage"\s*:|^\s*[{[]/i

/**
 * Mensagem de erro que pode ir para a tela. Erro antigo guardado com a saída crua de um CLI
 * (JSON do Claude Code etc.) vira uma frase curta em português; o bruto nunca aparece.
 */
export function erroLegivel(erro: string): string {
  if (!ERRO_CRU.test(erro)) return erro
  if (/credit balance|insufficient|out of credits?|payment required|sem crédito/i.test(erro))
    return 'O crédito da conta de IA acabou. Adicione crédito ou troque a conta em Configurações › Contas de IA.'
  if (/usage limit|limit reached|rate[ _-]?limit|too many requests|hit your limit/i.test(erro))
    return 'O limite de uso da conta de IA acabou. Espere um pouco ou troque a conta.'
  if (/not logged in|\/login|invalid api key|authentication|unauthori[sz]ed|\b401\b|expired/i.test(erro))
    return 'A conta de IA está desconectada ou o login venceu. Entre de novo em Configurações › Contas de IA.'
  return 'A conta de IA falhou. Tente de novo; se repetir, o motivo está em Configurações › Workspace › Relatório de erros.'
}

const ERRO_DE_CLI = /saiu com \d+\s*:/i
const LINHA_CRUA = /^\s*[{[]|"\w+"\s*:|duration_api_ms|session_id|is_error/i

/**
 * Erro antigo, guardado antes do código: a primeira linha legível, sem JSON, em até 120
 * caracteres. Saída crua de CLI vira a frase curta de `erroLegivel`.
 */
export function erroAntigoLegivel(texto: string): string {
  if (ERRO_DE_CLI.test(texto)) return erroLegivel(texto)
  const linha = texto
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l && !LINHA_CRUA.test(l))
  if (!linha) return 'O motivo ficou no relatório de erros.'
  return linha.length > 120 ? `${linha.slice(0, 119)}…` : linha
}

/** Monta a caixa de entrada de uma pessoa, do mais novo para o mais antigo. */
export function montaCaixa(d: DadosCaixa): ItemCaixa[] {
  const agente = (id: Id | null) => d.agentes.find((a) => a.id === id)
  const nomeDe = (tipo: string, id: Id | null) =>
    tipo === 'agente'
      ? (agente(id)?.nome ?? 'Agente')
      : (d.pessoas.find((p) => p.id === id)?.nome ?? 'Alguém')
  const itens: ItemCaixa[] = []

  const nomesDaPessoa = [d.pessoa.nome, d.pessoa.nome.split(' ')[0] ?? '']
    .filter(Boolean)
    .map((n) => n.toLowerCase().replace(/\s+/g, ''))
  const mencionaA = (texto: string) =>
    [...texto.matchAll(/@([\p{L}\d_-]+)/gu)].some((x) => nomesDaPessoa.includes((x[1] ?? '').toLowerCase()))
  const ondeDe = (id: Id) => {
    const c = d.conversas.find((x) => x.id === id)
    if (!c) return undefined
    if (c.tipo === 'canal') return `#${c.nome}`
    const a = agente(c.agenteId)
    return a ? `conversa com ${a.nome}` : c.nome || undefined
  }

  for (const p of d.propostas ?? []) {
    if (p.estado !== 'aberta' || !p.conversaId) continue
    itens.push({
      chave: `pr:${p.id}`,
      tipo: 'proposta',
      titulo: p.titulo,
      texto: corta(p.porque || `${p.itens.length} mudanças`),
      em: p.criadoEm,
      agenteId: p.agenteId,
      autor: agente(p.agenteId)?.nome ?? 'Agente',
      alvo: { tela: 'conversa', conversaId: p.conversaId },
      pendente: true,
    })
  }

  for (const ap of d.aprovacoes) {
    if (ap.estado !== 'pendente') continue
    itens.push({
      chave: `ap:${ap.id}`,
      tipo: 'aprovacao',
      titulo: ap.titulo,
      texto: corta(ap.resumo),
      em: ap.criadoEm,
      agenteId: ap.agenteId,
      autor: agente(ap.agenteId)?.nome ?? 'Agente',
      alvo: { tela: 'aprovar', aprovacaoId: ap.id },
      pendente: true,
      ...(ap.conversaId && ondeDe(ap.conversaId) ? { onde: ondeDe(ap.conversaId) } : {}),
    })
  }

  for (const t of d.tarefas) {
    if (t.estado !== 'revisao') continue
    itens.push({
      chave: `rv:${t.id}:${t.atualizadoEm}`,
      tipo: 'revisao',
      titulo: `#${t.numero} ${t.titulo}`,
      texto: (t.provas ?? []).length
        ? `Pronta para a sua revisão · ${t.provas.length === 1 ? '1 prova' : `${t.provas.length} provas`}`
        : 'Pronta para a sua revisão · sem provas',
      em: t.atualizadoEm,
      agenteId: t.agenteId,
      autor: agente(t.agenteId)?.nome ?? 'Alguém',
      alvo: { tela: 'tarefa', tarefaId: t.id },
      pendente: true,
    })
  }

  // perguntas com opções: esperam a pessoa até alguém escolher ou responder (ADR 0086)
  // o agente que pergunta de novo na mesma conversa substitui a pergunta anterior: a pessoa
  // responde a mais nova, não a mesma decisão duas vezes
  const maisNova = new Map<string, number>()
  for (const m of d.perguntas ?? []) {
    const p = m.partes.find((x) => x.tipo === 'escolhas')
    if (p?.tipo !== 'escolhas' || p.resposta) continue
    const k = `${m.conversaId}|${m.threadId ?? ''}|${m.autorId}`
    maisNova.set(k, Math.max(maisNova.get(k) ?? 0, m.criadoEm))
  }
  for (const m of d.perguntas ?? []) {
    const p = m.partes.find((x) => x.tipo === 'escolhas')
    if (p?.tipo !== 'escolhas' || p.resposta) continue
    if (m.criadoEm < (maisNova.get(`${m.conversaId}|${m.threadId ?? ''}|${m.autorId}`) ?? 0)) continue
    const nome = nomeDe(m.autorTipo, m.autorId)
    const onde = ondeDe(m.conversaId)
    itens.push({
      chave: `pg:${m.id}`,
      tipo: 'pergunta',
      titulo: corta(p.pergunta || `${nome} fez uma pergunta`, 200),
      texto: corta(m.texto),
      em: m.criadoEm,
      agenteId: m.autorTipo === 'agente' ? m.autorId : null,
      autor: nome,
      alvo: { tela: 'conversa', conversaId: m.conversaId, threadId: m.threadId },
      pendente: true,
      acao: { tipo: 'escolhas', mensagemId: m.id, opcoes: p.opcoes },
      ...(onde ? { onde } : {}),
    })
  }

  // enquetes abertas em que a pessoa ainda não votou
  for (const m of d.enquetes ?? []) {
    const p = m.partes.find((x) => x.tipo === 'enquete')
    if (p?.tipo !== 'enquete' || p.fechada || p.votos[d.pessoa.id]?.length) continue
    const nome = nomeDe(m.autorTipo, m.autorId)
    const onde = ondeDe(m.conversaId)
    itens.push({
      chave: `eq:${m.id}`,
      tipo: 'enquete',
      titulo: corta(p.pergunta, 200),
      texto: `Enquete de ${nome}${onde ? ` em ${onde}` : ''}`,
      em: m.criadoEm,
      agenteId: m.autorTipo === 'agente' ? m.autorId : null,
      autor: nome,
      alvo: { tela: 'conversa', conversaId: m.conversaId, threadId: m.threadId },
      pendente: true,
      acao: { tipo: 'enquete', mensagemId: m.id, opcoes: p.opcoes, multipla: p.multipla, fechaEm: p.fechaEm },
      ...(onde ? { onde } : {}),
    })
  }

  // mensagens diretas ainda não lidas: uma linha por conversa, com a última mensagem
  for (const c of d.conversas) {
    if (c.tipo !== 'direta' || !c.naoLidas || !c.ultimaEm || c.ultimaEm < d.desde || !c.previa) continue
    if (c.previa.autorTipo === 'pessoa' && c.previa.autorId === d.pessoa.id) continue
    const nome = nomeDe(c.previa.autorTipo, c.previa.autorId)
    itens.push({
      chave: `dm:${c.id}:${c.ultimaEm}`,
      tipo: 'direta',
      titulo: `${nome} mandou ${c.naoLidas === 1 ? 'uma mensagem' : `${c.naoLidas} mensagens`}`,
      texto: corta(c.previa.texto),
      em: c.ultimaEm,
      agenteId: c.previa.autorTipo === 'agente' ? c.previa.autorId : null,
      autor: nome,
      alvo: { tela: 'conversa', conversaId: c.id },
      pendente: false,
      onde: 'Mensagem direta',
    })
  }

  // respostas nas threads em que a pessoa escreveu: uma linha por thread, com a mais nova
  const porThread = new Map<Id, Mensagem[]>()
  for (const m of d.threads ?? []) {
    if (!m.threadId || m.criadoEm < d.desde || (m.autorTipo === 'pessoa' && m.autorId === d.pessoa.id))
      continue
    // quem marcou a pessoa já aparece como menção
    if (mencionaA(m.texto)) continue
    porThread.set(m.threadId, [...(porThread.get(m.threadId) ?? []), m])
  }
  for (const [threadId, ms] of porThread) {
    const ultima = ms.reduce((a, b) => (b.criadoEm > a.criadoEm ? b : a))
    const nome = nomeDe(ultima.autorTipo, ultima.autorId)
    const onde = ondeDe(ultima.conversaId)
    itens.push({
      chave: `th:${threadId}:${ultima.id}`,
      tipo: 'thread',
      titulo: `${nome} respondeu numa thread${onde ? ` em ${onde}` : ''}${ms.length > 1 ? ` (${ms.length} respostas)` : ''}`,
      texto: corta(ultima.texto),
      em: ultima.criadoEm,
      agenteId: ultima.autorTipo === 'agente' ? ultima.autorId : null,
      autor: nome,
      alvo: { tela: 'conversa', conversaId: ultima.conversaId, threadId },
      pendente: false,
      ...(onde ? { onde } : {}),
    })
  }

  // @menções: pelo primeiro nome ou pelo nome inteiro, em qualquer conversa do workspace
  const nomes = [d.pessoa.nome, d.pessoa.nome.split(' ')[0] ?? '']
    .filter(Boolean)
    .map((n) => n.toLowerCase().replace(/\s+/g, ''))
  const conversa = (id: Id) => d.conversas.find((c) => c.id === id)
  for (const m of d.mensagens) {
    if (m.criadoEm < d.desde || (m.autorTipo === 'pessoa' && m.autorId === d.pessoa.id)) continue
    const citados = [...m.texto.matchAll(/@([\p{L}\d_-]+)/gu)].map((x) => (x[1] ?? '').toLowerCase())
    if (!citados.some((c) => nomes.includes(c))) continue
    const c = conversa(m.conversaId)
    itens.push({
      chave: `mn:${m.id}`,
      tipo: 'mencao',
      titulo: `${nomeDe(m.autorTipo, m.autorId)} mencionou você${c?.tipo === 'canal' ? ` em #${c.nome}` : ''}`,
      texto: corta(m.texto),
      em: m.criadoEm,
      agenteId: m.autorTipo === 'agente' ? m.autorId : null,
      autor: nomeDe(m.autorTipo, m.autorId),
      alvo: { tela: 'conversa', conversaId: m.conversaId, threadId: m.threadId },
      pendente: false,
      ...(ondeDe(m.conversaId) ? { onde: ondeDe(m.conversaId) } : {}),
    })
  }

  for (const e of d.execucoes) {
    if (e.estado !== 'falhou' || e.atualizadoEm < d.desde) continue
    itens.push({
      chave: `fl:${e.id}`,
      tipo: 'falha',
      titulo: `${agente(e.agenteId)?.nome ?? 'Um agente'} não conseguiu terminar`,
      texto: corta(`${e.titulo}${e.erro ? `: ${erroAntigoLegivel(e.erro)}` : ''}`),
      em: e.atualizadoEm,
      agenteId: e.agenteId,
      autor: agente(e.agenteId)?.nome ?? 'Agente',
      alvo: e.conversaId
        ? { tela: 'conversa', conversaId: e.conversaId, threadId: e.threadId }
        : { tela: 'tarefa', tarefaId: e.tarefaId ?? '' },
      pendente: false,
      ...(e.erroConta ? { erroConta: e.erroConta } : {}),
      ...(e.erro ? { detalhe: e.erro.slice(0, 600) } : {}),
    })
  }

  for (const en of d.entregas) {
    if (en.criadoEm < d.desde) continue
    itens.push({
      chave: `en:${en.id}`,
      tipo: 'entrega',
      titulo: en.titulo,
      texto: `${agente(en.agenteId)?.nome ?? 'Um agente'} entregou um arquivo ${en.formato.toUpperCase()}`,
      em: en.criadoEm,
      agenteId: en.agenteId,
      autor: agente(en.agenteId)?.nome ?? 'Agente',
      alvo: { tela: 'entrega', entregaId: en.id },
      pendente: false,
    })
  }

  // a wiki só entra quando um agente mexe; o que as pessoas escrevem elas já sabem
  for (const p of d.paginas) {
    if (p.editorTipo !== 'agente' || p.atualizadoEm < d.desde) continue
    const nome = agente(p.editorId)?.nome ?? 'Um agente'
    itens.push({
      chave: `wk:${p.id}:${p.atualizadoEm}`,
      tipo: 'wiki',
      titulo: p.titulo,
      texto: `${nome} ${p.criadoEm === p.atualizadoEm ? 'criou' : 'atualizou'} esta página da wiki`,
      em: p.atualizadoEm,
      agenteId: p.editorId,
      autor: nome,
      alvo: { tela: 'wiki', paginaId: p.id },
      pendente: false,
    })
  }

  for (const a of d.avisosServidor ?? []) {
    itens.push({
      ...a,
      tipo: 'servidor',
      agenteId: null,
      autor: 'Servidor',
      alvo: { tela: 'servidor' },
      pendente: true,
    })
  }

  return itens.sort((a, b) => Number(b.pendente) - Number(a.pendente) || b.em - a.em)
}

/** Estado de uma linha da saúde do servidor. */
export type EstadoSaude = 'ok' | 'atencao' | 'problema'

export interface LinhaSaude {
  id: 'versao' | 'atualizacao' | 'copia' | 'https' | 'disco' | `maquina:${string}`
  titulo: string
  /** o valor em uma frase curta: "0.1.0, canal estável" */
  detalhe: string
  estado: EstadoSaude
  /** o que fazer, ao lado da linha; null quando está tudo certo */
  acao: { id: 'copiar' | 'atualizar' | 'https' | 'liberar-disco' | 'ver-maquina'; rotulo: string } | null
}

export interface SaudeServidor {
  geradoEm: number
  /** o pior estado entre as linhas */
  estado: EstadoSaude
  linhas: LinhaSaude[]
}
