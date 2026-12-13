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

/**
 * Ids do broto-chat-mascot, na mesma ordem (src/motor/acessorios.ts, expressoes.ts, cores.ts). O código
 * do mascote decide: não acrescentar nem renomear aqui sem mudar lá. packages/tipos tem a mesma lista
 * (CHAPEUS_BROTO, CHAPEU_CORES_BROTO, EXPRESSOES_BROTO, CORES_BROTO) e um teste confere as duas.
 */

/** Chapéus do mascote. `nenhum` tira a peça; `automatico` é só do app e escolhe pela estação (ver `chapeuDaEstacao`). */
export const CHAPEUS = [
  { id: 'nenhum', nome: 'Nenhum', acessorio: 'nenhum' },
  { id: 'natal', nome: 'Natal', acessorio: 'natal' },
  { id: 'bruxa', nome: 'Bruxa', acessorio: 'bruxa' },
  { id: 'bone', nome: 'Boné', acessorio: 'bone' },
  { id: 'gorro', nome: 'Gorro', acessorio: 'gorro' },
  { id: 'cartola', nome: 'Cartola', acessorio: 'cartola' },
  { id: 'palha', nome: 'Palha', acessorio: 'palha' },
  { id: 'festa', nome: 'Festa', acessorio: 'festa' },
  { id: 'automatico', nome: 'Automático', acessorio: null },
]

/** Cores do chapéu (CHAPEU_CORES do mascote). */
export const CHAPEU_CORES = [
  { id: 'natural', nome: 'Natural' },
  { id: 'grafite', nome: 'Grafite' },
  { id: 'azul', nome: 'Azul' },
  { id: 'rosa', nome: 'Rosa' },
  { id: 'verde', nome: 'Verde' },
]

/** Rostos: `padrao` deixa a expressão do próprio agente; os outros ids são as 16 expressões do mascote. */
export const ROSTOS = [
  { id: 'padrao', nome: 'Do agente', expressao: null },
  { id: 'neutre', nome: 'Neutro', expressao: 'neutre' },
  { id: 'attentif', nome: 'Atento', expressao: 'attentif' },
  { id: 'surpris', nome: 'Surpreso', expressao: 'surpris' },
  { id: 'excite', nome: 'Animado', expressao: 'excite' },
  { id: 'heureux', nome: 'Feliz', expressao: 'heureux' },
  { id: 'hilare', nome: 'Às gargalhadas', expressao: 'hilare' },
  { id: 'colere', nome: 'Bravo', expressao: 'colere' },
  { id: 'triste', nome: 'Triste', expressao: 'triste' },
  { id: 'effraye', nome: 'Assustado', expressao: 'effraye' },
  { id: 'mefiant', nome: 'Desconfiado', expressao: 'mefiant' },
  { id: 'confus', nome: 'Confuso', expressao: 'confus' },
  { id: 'curieux', nome: 'Curioso', expressao: 'curieux' },
  { id: 'fier', nome: 'Orgulhoso', expressao: 'fier' },
  { id: 'timide', nome: 'Tímido', expressao: 'timide' },
  { id: 'blase', nome: 'Entediado', expressao: 'blase' },
  { id: 'somnolent', nome: 'Sonolento', expressao: 'somnolent' },
]

/** Rostos das preferências antigas (broto:prefs:v1) -> id do mascote. */
const ROSTO_LEGADO = {
  neutro: 'neutre',
  feliz: 'heureux',
  atento: 'attentif',
  curioso: 'curieux',
  animado: 'excite',
  orgulhoso: 'fier',
  timido: 'timide',
  desconfiado: 'mefiant',
  entediado: 'blase',
  sonolento: 'somnolent',
}

/** Cores: `padrao` deixa a cor do próprio agente; as outras são as 13 do mascote (cores.ts). */
export const CORES = [
  { id: 'padrao', nome: 'Do agente', cor: null },
  { id: 'ouro', nome: 'Ouro', cor: 'ouro' },
  { id: 'bleu', nome: 'Azul', cor: 'bleu' },
  { id: 'vert', nome: 'Verde', cor: 'vert' },
  { id: 'violet', nome: 'Violeta', cor: 'violet' },
  { id: 'orange', nome: 'Laranja', cor: 'orange' },
  { id: 'ambre', nome: 'Âmbar', cor: 'ambre' },
  { id: 'rose', nome: 'Rosa', cor: 'rose' },
  { id: 'turquoise', nome: 'Turquesa', cor: 'turquoise' },
  { id: 'rouge', nome: 'Vermelho', cor: 'rouge' },
  { id: 'brun', nome: 'Marrom', cor: 'brun' },
  { id: 'gris', nome: 'Cinza', cor: 'gris' },
  { id: 'creme', nome: 'Creme', cor: 'creme' },
  { id: 'encre', nome: 'Tinta', cor: 'encre' },
]

/** Tamanho do Broto na ilha, em px. */
export const TAMANHOS = { pequeno: 20, medio: 28, grande: 36 }

export const PREFS_PADRAO = {
  tamanho: 'medio',
  olhosSeguem: true,
  reacoes: 'todas',
  chapeu: 'nenhum',
  chapeuCor: 'natural',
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
  const rosto = Object.hasOwn(ROSTO_LEGADO, o.rosto) ? ROSTO_LEGADO[o.rosto] : o.rosto
  return {
    tamanho: Object.hasOwn(TAMANHOS, o.tamanho) ? o.tamanho : PREFS_PADRAO.tamanho,
    olhosSeguem: typeof o.olhosSeguem === 'boolean' ? o.olhosSeguem : PREFS_PADRAO.olhosSeguem,
    reacoes: ['todas', 'poucas', 'nenhuma'].includes(o.reacoes) ? o.reacoes : PREFS_PADRAO.reacoes,
    chapeu: tem(CHAPEUS, o.chapeu) ? o.chapeu : PREFS_PADRAO.chapeu,
    chapeuCor: tem(CHAPEU_CORES, o.chapeuCor) ? o.chapeuCor : PREFS_PADRAO.chapeuCor,
    rosto: tem(ROSTOS, rosto) ? rosto : PREFS_PADRAO.rosto,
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
    chapeuCor: p.chapeuCor,
    expressao: ROSTOS.find((r) => r.id === p.rosto)?.expressao ?? null,
    // #rrggbb fica guardado nas preferências, mas o <broto-pet> só pinta pela paleta: cai na cor do agente
    cor: CORES.find((c) => c.id === p.cor)?.cor ?? null,
    tamanho: TAMANHOS[p.tamanho],
    segue: p.olhosSeguem,
  }
}
