// O Broto vivo do notch (#788, spec #786). Duas partes:
// 1) funções puras (humor, olhar, piscar, cutucar, cumprimento), testadas sem rede em
//    apps/desktop/scripts/vivo.test.ts;
// 2) o controlador, que aplica isso aos <broto-pet> da página e guarda o que não pode se perder
//    quando a cena é redesenhada (tonto, cutucadas, cumprimento, sono).
// Os tempos e a ordem das regras vêm de Coucou BotEngine (MIT, Louis-CFM/coucou, ver THIRD_PARTY.md).
// A arte, as cores e os textos são do Broto: aqui só se escolhe estado, expressão e olhar.
;((raiz) => {
  // ---- constantes (de Coucou BotEngine, MIT) ----
  const C = {
    // piscar: a cada 1,5 s mais 0 a 2 s; 200 ms no total (fecha em 70, abre em 130)
    PISCA_BASE_MS: 1500,
    PISCA_EXTRA_MS: 2000,
    PISCA_FECHA_MS: 70,
    PISCA_ABRE_MS: 130,
    // movimento reduzido: pisca só a cada 5 a 8 s
    PISCA_REDUZIDO_MIN_MS: 5000,
    PISCA_REDUZIDO_MAX_MS: 8000,
    // respirar: escala vertical de 1 a 1,02 em 4 s (ocioso e dormindo)
    RESPIRA_PERIODO_MS: 4000,
    RESPIRA_ESCALA: 1.02,
    // olhar: yaw = x * 0,62 e pitch = y * 0,5; 30 quadros por segundo no máximo
    OLHAR_YAW: 0.62,
    OLHAR_PITCH: 0.5,
    OLHAR_INTERVALO_MS: 1000 / 30,
    // a distância (pt) em que o olhar chega ao limite
    OLHAR_ALCANCE_PT: 320,
    // recolhido e mouse parado há mais de 5 s: olhar fixo
    OLHAR_PARADO_MS: 5000,
    // dorme sem agente ativo por 120 s e mouse a mais de 150 pt
    DORME_APOS_MS: 120000,
    DORME_MOUSE_PT: 150,
    // pedido esperando: pulinho a cada 2,2 a 3,4 s
    PULINHO_MIN_MS: 2200,
    PULINHO_MAX_MS: 3400,
    // terminou: olhos felizes por 2 s
    TERMINOU_MS: 2000,
    // cutucar: espera o duplo clique, squash 0,78 x 1,16 em 370 ms, bravo por 0,8 s
    DUPLO_CLIQUE_MS: 250,
    CUTUCA_ALTURA: 0.78,
    CUTUCA_LARGURA: 1.16,
    CUTUCA_VOLTA_MS: 370,
    CUTUCA_BRAVO_MS: 800,
    // 3 cutucadas em 1,7 s deixam tonto por 3,3 s
    TONTO_CUTUCADAS: 3,
    TONTO_JANELA_MS: 1700,
    TONTO_MS: 3300,
    // o corpo do Broto: círculo de raio 24% do tamanho
    CORPO_RAIO: 0.24,
    // passar o mouse: olhos 8% maiores
    OLHOS_HOVER: 1.08,
    // cumprimento: feliz por 2 s, pulinho de 6%, mão sobe 0,25 s, acena de 0,45 a 1,55 s, desce até 1,75 s
    CUMPRIMENTO_MS: 2000,
    CUMPRIMENTO_PULO: 0.06,
    CUMPRIMENTO_MAO_SOBE_MS: 250,
    CUMPRIMENTO_ACENO_DE_MS: 450,
    CUMPRIMENTO_ACENO_ATE_MS: 1550,
    CUMPRIMENTO_MAO_DESCE_MS: 1750,
    CUMPRIMENTO_PISCAS_MS: [550, 1500],
    CUMPRIMENTO_RECOLHE_MS: 150,
    // emotes: de 0,5 a 2 s
    EMOTE_MIN_MS: 500,
    EMOTE_MAX_MS: 2000,
  }

  const limita = (v, a, b) => Math.min(b, Math.max(a, v))

  // ---- humor ----
  // Ordem: pedido esperando > erro > terminou > trabalhando > ocioso > dormindo.
  const PRIORIDADE = ['pedido', 'erro', 'terminou', 'trabalhando', 'ocioso', 'dormindo']

  // o que cada humor pede do <broto-pet> (estados e expressões que o mascote já tem)
  const POSE = {
    dormindo: { state: 'dormindo', expression: 'somnolent', segue: false, respira: true, zz: true },
    ocioso: { state: 'idle', expression: 'neutre', segue: true, respira: true },
    trabalhando: { state: 'trabalhando', expression: 'attentif', segue: false, olharLado: true },
    pensando: { state: 'pensando', expression: 'attentif', segue: false, varre: true },
    // olhos arregalados, "!" em ouro sobre o preto da ilha
    pedido: { state: 'esperando', expression: 'excite', segue: true, pulinho: true, alerta: 'atencao' },
    // risco alto: mais sério, olhos fixos para a frente, sem pulinho
    pedidoAlto: { state: 'esperando', expression: 'mefiant', segue: false, alerta: 'atencao' },
    terminou: { state: 'respondeu', expression: 'heureux', segue: false, pulo: true, ponto: 'pronto' },
    // olhos achatados, "!" vermelho, sem animar
    erro: { state: 'falhou', expression: 'blase', segue: false, alerta: 'erro' },
    tonto: { state: 'idle', expression: 'confus', segue: false, balanca: true },
    bravo: { state: 'idle', expression: 'mefiant', segue: false },
    cumprimento: { state: 'idle', expression: 'heureux', segue: false, pulo: true, mao: true },
    // limite de uso (só se a API já avisar): olhos cansados e gota
    cansado: { state: 'idle', expression: 'somnolent', segue: false, gota: true },
    // pedido aprovado: coração
    amor: { state: 'idle', expression: 'heureux', segue: false, pulo: true },
  }

  // ---- catálogo único de reações (reacoes.js, o mesmo do app) ----
  // Em cada humor, o evento do catálogo que o descreve. Só os humores passageiros passam pelo filtro
  // de preferência: pedido, erro, trabalhando, ocioso e dormindo são ESTADO (a pessoa precisa ver).
  const EVENTO_DO_HUMOR = {
    pedido: 'pedido-esperando',
    pedidoAlto: 'pedido-risco-alto',
    erro: 'execucao-falhou',
    terminou: 'execucao-terminou',
    cumprimento: 'app-aberto',
    amor: 'pedido-aprovado',
    cansado: 'limite-de-uso',
    bravo: 'cutucou',
    tonto: 'cutucou-demais',
  }
  const PASSAGEIROS = ['terminou', 'cumprimento', 'amor', 'cansado', 'bravo', 'tonto']
  let catalogo = raiz.brotoReacoes || null
  /** Liga o catálogo (no WKWebView ele vem do reacoes.js; nos testes, por aqui). */
  function usaCatalogo(c) {
    catalogo = c || null
  }

  /** A reação do catálogo para um humor, já filtrada pela preferência ('todas', 'poucas', 'nenhuma'). */
  function reacaoDoHumor(humor, filtro) {
    const evento = EVENTO_DO_HUMOR[humor]
    if (!catalogo || !evento) return null
    return catalogo.reacaoDoEvento(evento, filtro || 'todas')
  }

  /** O humor passageiro vale com esta preferência? Os humores de estado sempre valem. */
  function humorPermitido(humor, filtro) {
    if (!PASSAGEIROS.includes(humor)) return true
    if (!catalogo) return (filtro || 'todas') === 'todas'
    return reacaoDoHumor(humor, filtro) !== null
  }

  /** O que o <broto-pet> pede num humor: a pose e a expressão vêm do catálogo quando ele a tem. */
  function poseDoHumor(humor) {
    const base = POSE[humor] || POSE.ocioso
    const r = catalogo && EVENTO_DO_HUMOR[humor] ? catalogo.reacaoDoEvento(EVENTO_DO_HUMOR[humor]) : null
    if (!r) return base
    return { ...base, state: r.pose, expression: r.expressao || base.expression }
  }

  /**
   * Humor a partir da cena do ajudante e do que a página guardou. Sem relógio aqui: quem chama
   * diz as horas em `ctx.agora`.
   * ctx: { agora, ultimaAtividade, mouseLonge, terminouAte, erroAte, cansado }
   */
  function humorDaCena(cena, ctx) {
    const c = cena || { time: [], pedidos: [], execucoes: [], pedeVoce: 0 }
    const time = c.time || []
    const pedidos = c.pedidos || []
    if (pedidos.length > 0 || (c.pedeVoce || 0) > 0 || time.some((a) => a.estado === 'esperando')) {
      return pedidos.some((p) => p.risco === 'alto') ? 'pedidoAlto' : 'pedido'
    }
    if (ctx.erroAte && ctx.agora < ctx.erroAte) return 'erro'
    if (ctx.terminouAte && ctx.agora < ctx.terminouAte) return 'terminou'
    if (ctx.cansado) return 'cansado'
    const trabalhando = time.some((a) => a.estado === 'trabalhando') || (c.execucoes || []).length > 0
    if (trabalhando) return 'trabalhando'
    const semAtividade = ctx.agora - (ctx.ultimaAtividade || 0) >= C.DORME_APOS_MS
    return semAtividade && ctx.mouseLonge ? 'dormindo' : 'ocioso'
  }

  /** O humor que vence entre vários (a regra de prioridade). */
  function vence(humores) {
    let melhor = null
    let nota = 99
    for (const h of humores) {
      const base = h === 'pedidoAlto' ? 'pedido' : h
      const i = PRIORIDADE.indexOf(base)
      if (i !== -1 && i < nota) {
        nota = i
        melhor = h
      }
    }
    return melhor
  }

  /**
   * Evento do ajudante (cena.aviso, cena.resultado) -> reação do humor.
   * entrega: terminou (2 s); falha: erro até ser visto; pedido: o próprio pedido já manda.
   * Retorna `{ humor, chave }` ou null. A chave não repete o mesmo aviso.
   */
  function reacaoDoAviso(aviso) {
    if (!aviso) return null
    const chave = `${aviso.agente}|${aviso.reacao}|${aviso.texto}`
    if (aviso.reacao === 'entrega') return { humor: 'terminou', chave }
    if (aviso.reacao === 'falha') return { humor: 'erro', chave }
    return null
  }

  /** Emote curto de uma decisão (amor ao aprovar, piscadela ao recusar, surpresa no risco alto). */
  function emoteDaDecisao(resultado) {
    if (!resultado) return null
    if (resultado.resultado === 'feita') return resultado.recusou ? 'piscadela' : 'amor'
    return null
  }

  // ---- olhar ----
  /** O olhar de -1 a 1 a partir do Broto (bx, by) e do mouse (mx, my), eixo y para baixo. */
  function olhar(bx, by, mx, my, alcance) {
    const r = alcance || C.OLHAR_ALCANCE_PT
    return { x: limita((mx - bx) / r, -1, 1), y: limita((my - by) / r, -1, 1) }
  }

  /** Yaw e pitch (em unidades da esfera dos olhos) do olhar normalizado. */
  function esfera(o) {
    return { yaw: o.x * C.OLHAR_YAW, pitch: o.y * C.OLHAR_PITCH }
  }

  /** Os olhos ficam fixos para a frente? */
  function olharFixo(o) {
    // o: { humor, reduzido, desligado, recolhido, mouseParadoMs, repouso }
    if (o.reduzido || o.desligado || o.repouso) return true
    if (o.humor === 'dormindo' || o.humor === 'tonto' || o.humor === 'erro') return true
    if (o.humor === 'pedidoAlto') return true
    if (o.recolhido && o.mouseParadoMs > C.OLHAR_PARADO_MS) return true
    return false
  }

  // ---- piscar ----
  /** Quando é a próxima piscada (ms depois da atual). */
  function proximaPiscada(aleatorio, reduzido) {
    if (reduzido) {
      return C.PISCA_REDUZIDO_MIN_MS + aleatorio() * (C.PISCA_REDUZIDO_MAX_MS - C.PISCA_REDUZIDO_MIN_MS)
    }
    return C.PISCA_BASE_MS + aleatorio() * C.PISCA_EXTRA_MS
  }

  /** O quanto os olhos estão fechados (0 abertos, 1 fechados) t ms depois do início da piscada. */
  function fechamento(t) {
    if (t < 0) return 0
    if (t < C.PISCA_FECHA_MS) return t / C.PISCA_FECHA_MS
    const u = t - C.PISCA_FECHA_MS
    if (u < C.PISCA_ABRE_MS) return 1 - u / C.PISCA_ABRE_MS
    return 0
  }

  /** Escala vertical da respiração t ms depois de começar. */
  function respiracao(t, reduzido) {
    if (reduzido) return 1
    const fase = (t % C.RESPIRA_PERIODO_MS) / C.RESPIRA_PERIODO_MS
    return 1 + (C.RESPIRA_ESCALA - 1) * (0.5 - 0.5 * Math.cos(2 * Math.PI * fase))
  }

  // ---- cutucar ----
  /** Conta cutucadas: 3 em 1,7 s deixam tonto por 3,3 s. Cutucar tonto não conta. */
  function criarCutucadas() {
    let marcas = []
    let tontoAte = 0
    return {
      /** registra uma cutucada em `agora`; devolve 'cutuca' ou 'tonto' (ou 'ignora' se já tonto) */
      cutuca(agora) {
        if (agora < tontoAte) return 'ignora'
        marcas = marcas.filter((t) => agora - t < C.TONTO_JANELA_MS)
        marcas.push(agora)
        if (marcas.length >= C.TONTO_CUTUCADAS) {
          marcas = []
          tontoAte = agora + C.TONTO_MS
          return 'tonto'
        }
        return 'cutuca'
      },
      tonto(agora) {
        return agora < tontoAte
      },
      tontoAte() {
        return tontoAte
      },
    }
  }

  /** O clique (x, y) caiu no corpo do Broto (círculo de raio 24% do tamanho)? */
  function noCorpo(x, y, retangulo) {
    const cx = retangulo.left + retangulo.width / 2
    const cy = retangulo.top + retangulo.height / 2
    const raio = C.CORPO_RAIO * Math.max(retangulo.width, retangulo.height)
    return (x - cx) * (x - cx) + (y - cy) * (y - cy) <= raio * raio
  }

  // ---- cumprimento ----
  /** A pose do cumprimento t ms depois de começar (null quando acabou). */
  function cumprimento(t, reduzido) {
    if (t < 0 || t >= C.CUMPRIMENTO_MS) return null
    if (reduzido) return { feliz: true, pulo: 0, mao: 0 }
    const pulo = t < 300 ? C.CUMPRIMENTO_PULO * Math.sin((t / 300) * Math.PI) : 0
    let mao = 0
    if (t >= C.CUMPRIMENTO_MAO_SOBE_MS && t < C.CUMPRIMENTO_ACENO_DE_MS)
      mao = (t - C.CUMPRIMENTO_MAO_SOBE_MS) / (C.CUMPRIMENTO_ACENO_DE_MS - C.CUMPRIMENTO_MAO_SOBE_MS)
    else if (t >= C.CUMPRIMENTO_ACENO_DE_MS && t < C.CUMPRIMENTO_ACENO_ATE_MS) mao = 1
    else if (t >= C.CUMPRIMENTO_ACENO_ATE_MS && t < C.CUMPRIMENTO_MAO_DESCE_MS)
      mao = 1 - (t - C.CUMPRIMENTO_ACENO_ATE_MS) / (C.CUMPRIMENTO_MAO_DESCE_MS - C.CUMPRIMENTO_ACENO_ATE_MS)
    return { feliz: true, pulo, mao }
  }

  /** Só cumprimenta a primeira vez do dia (dia = 'AAAA-MM-DD' local). */
  function deveCumprimentar(ultimoDia, hoje) {
    return ultimoDia !== hoje
  }

  const api = {
    C,
    POSE,
    PRIORIDADE,
    EVENTO_DO_HUMOR,
    usaCatalogo,
    reacaoDoHumor,
    humorPermitido,
    poseDoHumor,
    humorDaCena,
    vence,
    reacaoDoAviso,
    emoteDaDecisao,
    olhar,
    esfera,
    olharFixo,
    proximaPiscada,
    fechamento,
    respiracao,
    criarCutucadas,
    noCorpo,
    cumprimento,
    deveCumprimentar,
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  raiz.brotoVivo = api
})(typeof window !== 'undefined' ? window : globalThis)
