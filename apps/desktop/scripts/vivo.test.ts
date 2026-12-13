import { expect, test } from 'bun:test'
import { join } from 'node:path'

// O Broto vivo do notch (#788): mapa evento -> humor, olhos, piscar, cutucar e cumprimento.
// Sem rede, sem relógio de verdade: o tempo entra como número.
// biome-ignore lint/suspicious/noExplicitAny: o módulo é JS puro, carregado pelo WKWebView sem build
const V: any = require(join(import.meta.dir, '..', 'notch', 'web', 'vivo.js'))

const vazia = { time: [], pedidos: [], execucoes: [], pedeVoce: 0 }
const ctx = (o = {}) => ({ agora: 1_000_000, ultimaAtividade: 1_000_000, mouseLonge: false, ...o })

test('humor: pedido > erro > terminou > trabalhando > ocioso > dormindo', () => {
  const pedido = { ...vazia, pedidos: [{ id: 'a', risco: 'baixo' }] }
  const trab = { ...vazia, time: [{ id: 'x', estado: 'trabalhando' }] }
  const tudo = ctx({ erroAte: 2_000_000, terminouAte: 2_000_000 })
  expect(V.humorDaCena(pedido, tudo)).toBe('pedido')
  expect(V.humorDaCena({ ...pedido, pedidos: [{ id: 'a', risco: 'alto' }] }, tudo)).toBe('pedidoAlto')
  expect(V.humorDaCena(trab, tudo)).toBe('erro')
  expect(V.humorDaCena(trab, ctx({ terminouAte: 2_000_000 }))).toBe('terminou')
  expect(V.humorDaCena(trab, ctx())).toBe('trabalhando')
  expect(V.humorDaCena(vazia, ctx())).toBe('ocioso')
  // dorme só sem atividade por 120 s E com o mouse longe
  const tarde = ctx({ agora: 1_000_000 + 120_000, mouseLonge: true })
  expect(V.humorDaCena(vazia, tarde)).toBe('dormindo')
  expect(V.humorDaCena(vazia, { ...tarde, mouseLonge: false })).toBe('ocioso')
  expect(V.humorDaCena(vazia, ctx({ agora: 1_000_000 + 119_000, mouseLonge: true }))).toBe('ocioso')
})

test('erro e terminou expiram sozinhos; o aviso vira reação uma vez só', () => {
  expect(V.humorDaCena(vazia, ctx({ terminouAte: 1_000_500, agora: 1_000_600 }))).toBe('ocioso')
  const a = { agente: 'Lia', reacao: 'entrega', texto: 'Pronto' }
  expect(V.reacaoDoAviso(a).humor).toBe('terminou')
  expect(V.reacaoDoAviso({ ...a, reacao: 'falha' }).humor).toBe('erro')
  expect(V.reacaoDoAviso({ ...a, reacao: 'pedido' })).toBeNull()
  expect(V.reacaoDoAviso(a).chave).toBe(V.reacaoDoAviso(a).chave)
  expect(V.vence(['ocioso', 'erro', 'trabalhando'])).toBe('erro')
})

test('olhar: normalizado de -1 a 1, yaw 0,62 e pitch 0,5, fixo quando deve', () => {
  expect(V.olhar(100, 100, 100, 100)).toEqual({ x: 0, y: 0 })
  expect(V.olhar(0, 0, 10_000, -10_000)).toEqual({ x: 1, y: -1 })
  const e = V.esfera({ x: 1, y: -1 })
  expect(e.yaw).toBeCloseTo(0.62)
  expect(e.pitch).toBeCloseTo(-0.5)
  const base = { humor: 'ocioso', mouseParadoMs: 0 }
  expect(V.olharFixo(base)).toBe(false)
  for (const x of [
    { humor: 'dormindo' },
    { humor: 'tonto' },
    { reduzido: true },
    { desligado: true },
    { repouso: true },
    { recolhido: true, mouseParadoMs: 5001 },
  ])
    expect(V.olharFixo({ ...base, ...x })).toBe(true)
  expect(V.olharFixo({ ...base, recolhido: true, mouseParadoMs: 4000 })).toBe(false)
  expect(V.C.OLHAR_INTERVALO_MS).toBeGreaterThanOrEqual(33)
})

test('piscar: 1,5 a 3,5 s; 200 ms (70 fecha, 130 abre); reduzido de 5 a 8 s', () => {
  expect(V.proximaPiscada(() => 0, false)).toBe(1500)
  expect(V.proximaPiscada(() => 1, false)).toBe(3500)
  expect(V.proximaPiscada(() => 0, true)).toBe(5000)
  expect(V.proximaPiscada(() => 1, true)).toBe(8000)
  expect(V.fechamento(0)).toBe(0)
  expect(V.fechamento(70)).toBe(1)
  expect(V.fechamento(200)).toBe(0)
  expect(V.fechamento(500)).toBe(0)
})

test('respirar: 1 a 1,02 em 4 s; reduzido não respira', () => {
  expect(V.respiracao(0, false)).toBeCloseTo(1)
  expect(V.respiracao(2000, false)).toBeCloseTo(1.02)
  expect(V.respiracao(4000, false)).toBeCloseTo(1)
  expect(V.respiracao(2000, true)).toBe(1)
})

test('cutucar: 3 em 1,7 s = tonto por 3,3 s; cutucar tonto não conta; janela larga não conta', () => {
  const c = V.criarCutucadas()
  expect(c.cutuca(0)).toBe('cutuca')
  expect(c.cutuca(800)).toBe('cutuca')
  expect(c.cutuca(1600)).toBe('tonto')
  expect(c.tonto(1600 + 3299)).toBe(true)
  expect(c.tonto(1600 + 3300)).toBe(false)
  expect(c.cutuca(2000)).toBe('ignora')
  const d = V.criarCutucadas()
  expect(d.cutuca(0)).toBe('cutuca')
  expect(d.cutuca(1000)).toBe('cutuca')
  // a primeira saiu da janela de 1,7 s
  expect(d.cutuca(1800)).toBe('cutuca')
})

test('o corpo é um círculo de 24% do tamanho: o resto do clique segue para a ilha', () => {
  const r = { left: 0, top: 0, width: 100, height: 100 }
  expect(V.noCorpo(50, 50, r)).toBe(true)
  expect(V.noCorpo(50 + 23, 50, r)).toBe(true)
  expect(V.noCorpo(50 + 25, 50, r)).toBe(false)
  expect(V.noCorpo(0, 0, r)).toBe(false)
})

test('cumprimento: 2 s, mão sobe em 0,25 s, acena de 0,45 a 1,55 s, desce até 1,75 s', () => {
  expect(V.cumprimento(-1, false)).toBeNull()
  expect(V.cumprimento(2000, false)).toBeNull()
  expect(V.cumprimento(100, false).mao).toBe(0)
  expect(V.cumprimento(350, false).mao).toBeCloseTo(0.5)
  expect(V.cumprimento(1000, false).mao).toBe(1)
  expect(V.cumprimento(1750, false).mao).toBeCloseTo(0)
  expect(V.cumprimento(1900, false).mao).toBe(0)
  expect(V.cumprimento(150, false).pulo).toBeGreaterThan(0)
  // movimento reduzido: só olhos felizes
  expect(V.cumprimento(1000, true)).toEqual({ feliz: true, pulo: 0, mao: 0 })
  expect(V.deveCumprimentar('2026-12-11', '2026-12-12')).toBe(true)
  expect(V.deveCumprimentar('2026-12-12', '2026-12-12')).toBe(false)
})

test('todo humor tem pose no mascote e só usa estados e expressões que ele conhece', () => {
  const estados = new Set(['idle', 'pensando', 'trabalhando', 'esperando', 'respondeu', 'falhou', 'dormindo'])
  const expressoes = new Set([
    'neutre',
    'heureux',
    'attentif',
    'curieux',
    'excite',
    'fier',
    'timide',
    'mefiant',
    'blase',
    'somnolent',
    'confus',
  ])
  for (const h of Object.values(V.POSE) as { state: string; expression: string }[]) {
    expect(estados.has(h.state)).toBe(true)
    expect(expressoes.has(h.expression)).toBe(true)
  }
  for (const h of V.PRIORIDADE) expect(V.POSE[h] ?? V.POSE.ocioso).toBeDefined()
})

test('catálogo único: o filtro de reações vale só para os humores passageiros', async () => {
  const R = await import(join(import.meta.dir, '..', '..', 'web', 'public', 'reacoes.js'))
  V.usaCatalogo(R)
  // estado nunca some, nem com 'nenhuma'
  for (const h of ['pedido', 'pedidoAlto', 'erro', 'trabalhando', 'ocioso', 'dormindo'])
    expect(V.humorPermitido(h, 'nenhuma')).toBe(true)
  expect(V.humorPermitido('terminou', 'todas')).toBe(true)
  expect(V.humorPermitido('terminou', 'poucas')).toBe(false)
  expect(V.humorPermitido('cansado', 'poucas')).toBe(true)
  for (const h of ['terminou', 'cumprimento', 'tonto', 'bravo', 'amor', 'cansado'])
    expect(V.humorPermitido(h, 'nenhuma')).toBe(false)
  // a pose vem do catálogo
  expect(V.poseDoHumor('pedido').state).toBe('arregalado')
  expect(V.poseDoHumor('pedidoAlto').expression).toBe('mefiant')
  expect(V.poseDoHumor('erro').state).toBe('achatado')
  expect(V.poseDoHumor('terminou').state).toBe('feliz')
  expect(V.poseDoHumor('tonto').state).toBe('tonto')
  expect(V.poseDoHumor('cumprimento').state).toBe('acena')
  expect(V.poseDoHumor('amor').state).toBe('coracoes')
  expect(V.poseDoHumor('cansado').state).toBe('gota')
  expect(V.poseDoHumor('ocioso').state).toBe('idle')
  // sem catálogo, o notch segue com a pose própria e só 'todas' deixa passar
  V.usaCatalogo(null)
  expect(V.poseDoHumor('pedido').state).toBe('esperando')
  expect(V.humorPermitido('terminou', 'poucas')).toBe(false)
  expect(V.humorPermitido('terminou', 'todas')).toBe(true)
  V.usaCatalogo(R)
})

test('catálogo único: todas as reações dizem se valem como quadro parado', async () => {
  const R = await import(join(import.meta.dir, '..', '..', 'web', 'public', 'reacoes.js'))
  for (const r of Object.values(R.REACOES) as { quadroParado: unknown }[])
    expect(typeof r.quadroParado).toBe('boolean')
  // o que depende de movimento não vale parado; estados e avisos valem
  for (const id of ['cumprimento', 'cutucada', 'tonto', 'trabalhando'])
    expect(R.REACOES[id].quadroParado).toBe(false)
  for (const id of ['pedido', 'erro', 'terminou', 'aprovou', 'limite-de-uso'])
    expect(R.REACOES[id].quadroParado).toBe(true)
})
