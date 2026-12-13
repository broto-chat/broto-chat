// Catálogo único das reações e das preferências do Broto (#789, #795, plano na #786 do broto-chat).
//
// ESM, sem DOM e sem rede: o app web importa este arquivo e o ajudante do notch recebe uma cópia
// (apps/desktop/scripts/notchWeb.ts). Fica ao lado de poses.json. Quem desenha é o <broto-pet>;
// aqui só se decide QUAL pose, expressão e chapéu usar, e quando.
//
// Formato das preferências: `broto:prefs:v1` = { tamanho, olhosSeguem, reacoes, chapeu, rosto, cor }
// (o servidor é a fonte única: GET/PUT /api/broto/prefs e o aviso SSE `broto-prefs`).

export const VERSAO = 1

/** Humores por prioridade: o primeiro que valer ganha (pedido > erro > terminou > trabalhando > ocioso > dormindo). */
export const HUMORES = ['pedido', 'erro', 'terminou', 'trabalhando', 'ocioso', 'dormindo']

/**
 * As reações. `pose` vai no `state` do <broto-pet> (as 8 poses de poses.json mais as ações que o
 * motor já tinha), `expressao` no `expression` (null = a do agente), `duracaoMs` é por quanto
 * tempo ela vale (0 = enquanto o humor durar), `quadroParado` diz se ela se entende como uma imagem parada
 * (movimento reduzido: acena, cutucada, tonto e trabalhando dependem do movimento) e `importante` diz se
 * sobrevive ao filtro 'poucas'.
 */
export const REACOES = {
  pedido: {
    id: 'pedido',
    nome: 'Pedido esperando',
    pose: 'arregalado',
    expressao: null,
    duracaoMs: 0,
    quadroParado: true,
    importante: true,
  },
  'pedido-alto': {
    id: 'pedido-alto',
    nome: 'Pedido de risco alto',
    pose: 'arregalado',
    expressao: 'mefiant',
    duracaoMs: 0,
    quadroParado: true,
    importante: true,
  },
  erro: {
    id: 'erro',
    nome: 'Erro',
    pose: 'achatado',
    expressao: null,
    duracaoMs: 0,
    quadroParado: true,
    importante: true,
  },
  terminou: {
    id: 'terminou',
    nome: 'Terminou',
    pose: 'feliz',
    expressao: null,
    duracaoMs: 2000,
    quadroParado: true,
    importante: false,
  },
  trabalhando: {
    id: 'trabalhando',
    nome: 'Trabalhando',
    pose: 'trabalhando',
    expressao: null,
    duracaoMs: 0,
    quadroParado: false,
    importante: false,
  },
  ocioso: {
    id: 'ocioso',
    nome: 'Ocioso',
    pose: 'idle',
    expressao: null,
    duracaoMs: 0,
    quadroParado: true,
    importante: false,
  },
  dormindo: {
    id: 'dormindo',
    nome: 'Dormindo',
    pose: 'dormindo',
    expressao: null,
    duracaoMs: 0,
    quadroParado: true,
    importante: false,
  },
  descanso: {
    id: 'descanso',
    nome: 'Descanso curto',
    pose: 'fechado',
    expressao: null,
    duracaoMs: 2000,
    quadroParado: true,
    importante: false,
  },
  cumprimento: {
    id: 'cumprimento',
    nome: 'Cumprimento',
    pose: 'acena',
    expressao: null,
    duracaoMs: 1800,
    quadroParado: false,
    importante: false,
  },
  aprovou: {
    id: 'aprovou',
    nome: 'Aprovou',
    pose: 'coracoes',
    expressao: null,
    duracaoMs: 2200,
    quadroParado: true,
    importante: false,
  },
  'limite-de-uso': {
    id: 'limite-de-uso',
    nome: 'Limite de uso',
    pose: 'gota',
    expressao: null,
    duracaoMs: 2400,
    quadroParado: true,
    importante: true,
  },
  cutucada: {
    id: 'cutucada',
    nome: 'Cutucada',
    pose: 'idle',
    expressao: 'mefiant',
    duracaoMs: 800,
    quadroParado: false,
    importante: false,
  },
  tonto: {
    id: 'tonto',
    nome: 'Tonto',
    pose: 'tonto',
    expressao: null,
    duracaoMs: 3300,
    quadroParado: false,
    importante: false,
  },
}

/** Evento da plataforma -> id da reação. */
export const EVENTOS = {
  'pedido-esperando': 'pedido',
  'pedido-risco-alto': 'pedido-alto',
  'execucao-falhou': 'erro',
  'execucao-terminou': 'terminou',
  'execucao-rodando': 'trabalhando',
  'sem-atividade': 'ocioso',
  'sem-atividade-longa': 'dormindo',
  descanso: 'descanso',
  'app-aberto': 'cumprimento',
  'pedido-aprovado': 'aprovou',
  'limite-de-uso': 'limite-de-uso',
  cutucou: 'cutucada',
  'cutucou-demais': 'tonto',
}

/**
 * A reação que um evento dispara, já filtrada pela preferência da pessoa.
 * - 'todas': tudo;
 * - 'poucas': só o que pede a pessoa (pedido, erro, limite de uso);
 * - 'nenhuma': null (o Broto fica no repouso).
 * Evento desconhecido dá null. O filtro desconhecido vale como 'todas'.
 */
export function reacaoDoEvento(evento, filtro = 'todas') {
  const id = Object.hasOwn(EVENTOS, evento) ? EVENTOS[evento] : undefined
  if (!id) return null
  const r = REACOES[id]
  if (filtro === 'nenhuma') return null
  if (filtro === 'poucas' && !r.importante) return null
  return r
}

/** O humor que vence entre vários ids de reação (a regra de prioridade). */
export function humorVencedor(ids) {
  let melhor = null
  let nota = HUMORES.length
  for (const id of ids) {
    const base = id === 'pedido-alto' ? 'pedido' : id
    const i = HUMORES.indexOf(base)
    if (i !== -1 && i < nota) {
      nota = i
      melhor = id
    }
  }
  return melhor
}

// ---- guarda-roupa ----

/** Chapéus que o <broto-pet> sabe desenhar. `automatico` escolhe pela estação (ver `chapeuDaEstacao`). */
export const CHAPEUS = [
  { id: 'nenhum', nome: 'Nenhum', acessorio: 'nenhum' },
  { id: 'automatico', nome: 'Automático', acessorio: null },
  { id: 'natal', nome: 'Natal', acessorio: 'natal' },
  { id: 'bruxa', nome: 'Bruxa', acessorio: 'bruxa' },
  { id: 'festa', nome: 'Festa', acessorio: 'festa' },
  { id: 'bone', nome: 'Boné', acessorio: 'bone' },
  { id: 'gorro', nome: 'Gorro', acessorio: 'gorro' },
  { id: 'cartola', nome: 'Cartola', acessorio: 'cartola' },
  { id: 'palha', nome: 'Palha', acessorio: 'palha' },
]

/** Rostos: `padrao` deixa a expressão do próprio agente; os outros ids são expressões do mascote. */
export const ROSTOS = [
  { id: 'padrao', nome: 'Do agente', expressao: null },
  { id: 'neutro', nome: 'Neutro', expressao: 'neutre' },
  { id: 'feliz', nome: 'Feliz', expressao: 'heureux' },
  { id: 'atento', nome: 'Atento', expressao: 'attentif' },
  { id: 'curioso', nome: 'Curioso', expressao: 'curieux' },
  { id: 'animado', nome: 'Animado', expressao: 'excite' },
  { id: 'orgulhoso', nome: 'Orgulhoso', expressao: 'fier' },
  { id: 'timido', nome: 'Tímido', expressao: 'timide' },
  { id: 'desconfiado', nome: 'Desconfiado', expressao: 'mefiant' },
  { id: 'entediado', nome: 'Entediado', expressao: 'blase' },
  { id: 'sonolento', nome: 'Sonolento', expressao: 'somnolent' },
]

/** Cores: `padrao` deixa a cor do próprio agente; as outras são a paleta de agentes (packages/tokens). */
export const CORES = [
  { id: 'padrao', nome: 'Do agente', cor: null },
  { id: 'ouro', nome: 'Ouro', cor: 'ouro' },
  { id: 'orange', nome: 'Laranja', cor: 'orange' },
  { id: 'rose', nome: 'Rosa', cor: 'rose' },
  { id: 'violet', nome: 'Violeta', cor: 'violet' },
  { id: 'bleu', nome: 'Azul', cor: 'bleu' },
  { id: 'turquoise', nome: 'Turquesa', cor: 'turquoise' },
  { id: 'vert', nome: 'Verde', cor: 'vert' },
  { id: 'ambre', nome: 'Âmbar', cor: 'ambre' },
]

/** Tamanho do Broto na ilha, em px. */
export const TAMANHOS = { pequeno: 20, medio: 28, grande: 36 }

export const PREFS_PADRAO = {
  tamanho: 'medio',
  olhosSeguem: true,
  reacoes: 'todas',
  chapeu: 'nenhum',
  rosto: 'padrao',
  cor: 'padrao',
}

/**
 * Chapéu da estação para `data` (mês 1 a 12), ou 'nenhum':
 * - festa: 31/12 e 1 a 2/1;
 * - natal: de 1/12 até 26/12;
 * - bruxa: outubro.
 * (Páscoa e óculos de verão ainda não têm modelo 3D: ficam sem chapéu.)
 */
export function chapeuDaEstacao(data) {
  const m = data.getMonth() + 1
  const d = data.getDate()
  if ((m === 12 && d === 31) || (m === 1 && d <= 2)) return 'festa'
  if (m === 12 && d <= 26) return 'natal'
  if (m === 10) return 'bruxa'
  return 'nenhum'
}

/** Cor livre da pessoa: #rrggbb (o servidor também aceita; não pode ser trocada por `padrao`). */
const COR_HEX = /^#[0-9a-f]{6}$/i

const tem = (lista, id) => lista.some((x) => x.id === id)

/** Preferências vindas de fora (servidor, cópia local) -> formato válido; o que o catálogo não conhece cai no padrão. */
export function normalizaPrefs(p) {
  const o = p && typeof p === 'object' ? p : {}
  return {
    tamanho: Object.hasOwn(TAMANHOS, o.tamanho) ? o.tamanho : PREFS_PADRAO.tamanho,
    olhosSeguem: typeof o.olhosSeguem === 'boolean' ? o.olhosSeguem : PREFS_PADRAO.olhosSeguem,
    reacoes: ['todas', 'poucas', 'nenhuma'].includes(o.reacoes) ? o.reacoes : PREFS_PADRAO.reacoes,
    chapeu: tem(CHAPEUS, o.chapeu) ? o.chapeu : PREFS_PADRAO.chapeu,
    rosto: tem(ROSTOS, o.rosto) ? o.rosto : PREFS_PADRAO.rosto,
    cor: tem(CORES, o.cor) || COR_HEX.test(o.cor) ? o.cor : PREFS_PADRAO.cor,
  }
}

/**
 * O que o <broto-pet> pede a partir das preferências: `acessorio` (chapéu já resolvido pela estação),
 * `expressao` e `cor` (null = os do agente), `tamanho` em px e se `segue` o mouse.
 */
export function aparenciaDasPrefs(prefs, data = new Date()) {
  const p = normalizaPrefs(prefs)
  const chapeu = p.chapeu === 'automatico' ? chapeuDaEstacao(data) : p.chapeu
  const peca = CHAPEUS.find((c) => c.id === chapeu)
  return {
    acessorio: peca?.acessorio ?? 'nenhum',
    expressao: ROSTOS.find((r) => r.id === p.rosto)?.expressao ?? null,
    // #rrggbb fica guardado nas preferências, mas o <broto-pet> só pinta pela paleta: cai na cor do agente
    cor: CORES.find((c) => c.id === p.cor)?.cor ?? null,
    tamanho: TAMANHOS[p.tamanho],
    segue: p.olhosSeguem,
  }
}
