// A página do notch: só desenha a cena que o ajudante manda e devolve cliques pela ponte do
// WKWebView. Sem rede, sem armazenamento, sem segredo. Texto de gente entra por textContent,
// nunca como HTML.
;(() => {
  const ilha = document.getElementById('ilha')
  let cena = null
  let geo = null
  let relogio = null

  const el = (tag, cls, texto) => {
    const e = document.createElement(tag)
    if (cls) e.className = cls
    if (texto !== undefined) e.textContent = texto
    return e
  }

  const manda = (msg) => {
    const p = window.webkit?.messageHandlers?.acao
    if (p) p.postMessage(msg)
  }

  const ESTADOS = { trabalhando: 'trabalhando', esperando: 'esperando', dormindo: 'dormindo' }

  function broto(estado, tamanho, mov, papel) {
    const b = document.createElement('broto-pet')
    b.setAttribute('state', ESTADOS[estado] || 'idle')
    b.setAttribute('size', String(tamanho))
    // 'global' segue o humor do time; 'pedido' e 'vazio' têm pose própria (ver vivo.js)
    b.dataset.papel = papel || 'global'
    b.addEventListener('click', (e) => vivo.clique(e, b))
    if (mov.tipo !== 'cheio') b.setAttribute('frozen', '0')
    b.dataset.parado = mov.tipo === 'parado' ? '1' : ''
    b.dataset.quadros = mov.tipo === 'quadros' ? '1' : ''
    return b
  }

  // poucos quadros por segundo: o broto congela num instante que avança no ritmo pedido
  function ritmo(mov) {
    if (relogio) {
      clearInterval(relogio)
      relogio = null
    }
    if (mov.tipo !== 'quadros') return
    const inicio = performance.now()
    relogio = setInterval(
      () => {
        const t = (performance.now() - inicio) / 1000
        for (const b of ilha.querySelectorAll('broto-pet[data-quadros="1"]'))
          b.setAttribute('frozen', String(t))
      },
      Math.max(50, Math.round(1000 / (mov.fps || 4))),
    )
  }

  const SVG = 'http://www.w3.org/2000/svg'

  // ícones de traço, desenhados aqui (nada de arquivo de fora)
  function icone(forma) {
    const s = document.createElementNS(SVG, 'svg')
    s.setAttribute('viewBox', '0 0 16 16')
    s.setAttribute('width', '14')
    s.setAttribute('height', '14')
    s.setAttribute('fill', 'none')
    s.setAttribute('stroke', 'currentColor')
    s.setAttribute('stroke-width', '1.6')
    s.setAttribute('stroke-linecap', 'round')
    s.setAttribute('stroke-linejoin', 'round')
    s.setAttribute('aria-hidden', 'true')
    const p = document.createElementNS(SVG, 'path')
    p.setAttribute('d', forma)
    s.appendChild(p)
    return s
  }
  const ICONE_INICIO = 'M2.5 7.5 8 3l5.5 4.5M4 6.8V13h8V6.8'
  const ICONE_ABRIR = 'M6 3h7v7M13 3 5.5 10.5M11 13H3V5'
  const ICONE_FECHAR = 'M4 4l8 8M12 4l-8 8'

  // a carinha do agente: círculo na cor suave dele (tokens), olhos que fecham se ele dorme
  function carinha(a, tam) {
    const c = el('span', `carinha ${ESTADOS[a.estado] || 'dormindo'}`)
    c.style.width = `${tam}px`
    c.style.height = `${tam}px`
    c.style.setProperty('--cor-ag', a.cor ? `var(--agente-${a.cor})` : 'var(--notch-fraco)')
    c.title = a.nome
    return c
  }

  // o estado do time numa palavra só: quem pede você vence, depois quem trabalha
  function estadoGeral(c) {
    if (c.pedeVoce > 0 || c.time.some((a) => a.estado === 'esperando')) return 'esperando'
    if (c.time.some((a) => a.estado === 'trabalhando')) return 'trabalhando'
    return 'dormindo'
  }

  function faixa(c, g, mov, aberto) {
    const f = el('div', 'faixa')
    const altura = g.ilha ? g.ilha.h : g.notch ? g.notch.h : 24
    f.style.height = `${altura}px`
    const esq = el('div', 'aba')
    // aberto: a faixa só guarda o lugar do notch; o cabeçalho vem logo abaixo
    if (!aberto) esq.appendChild(broto(estadoGeral(c), Math.min(20, altura - 6), mov, 'global'))
    f.appendChild(esq)
    if (g.notch) {
      const vao = el('div', 'vaoNotch')
      vao.style.width = `${g.notch.w}px`
      f.appendChild(vao)
    }
    const dir = el('div', 'aba direita')
    if (!aberto) {
      if (c.pedeVoce > 0) {
        const n = el('span', 'conta', String(c.pedeVoce))
        n.setAttribute('aria-label', c.pedeVoce === 1 ? '1 pede você' : `${c.pedeVoce} pedem você`)
        dir.appendChild(n)
      }
      // grade 2x2 com até 4 agentes; o tamanho acompanha a altura da faixa
      const tam = Math.max(7, Math.min(12, Math.floor((altura - 6) / 2)))
      const grade = el('span', 'grade')
      grade.style.gridTemplateColumns = `repeat(2, ${tam}px)`
      for (const a of c.time.slice(0, 4)) grade.appendChild(carinha(a, tam))
      if (c.time.length > 0) dir.appendChild(grade)
    }
    f.appendChild(dir)
    return f
  }

  // cabeçalho do aberto (34 pt): aba Início em ícone, ↗ abrir no app e × recolher
  function cabecalho() {
    const h = el('div', 'cabecalho')
    const inicio = el('button', 'aba-inicio ativa')
    inicio.setAttribute('aria-label', 'Início')
    inicio.setAttribute('aria-current', 'page')
    inicio.appendChild(icone(ICONE_INICIO))
    h.appendChild(inicio)
    const dir = el('div', 'acoes')
    const abre = el('button', 'icone')
    abre.setAttribute('aria-label', 'Abrir no app')
    abre.appendChild(icone(ICONE_ABRIR))
    abre.onclick = () => manda({ tipo: 'abrir', id: null })
    const fecha = el('button', 'icone')
    fecha.setAttribute('aria-label', 'Fechar')
    fecha.appendChild(icone(ICONE_FECHAR))
    fecha.onclick = () => manda({ tipo: 'fechar' })
    dir.appendChild(abre)
    dir.appendChild(fecha)
    h.appendChild(dir)
    return h
  }

  function aviso(c) {
    const a = c.aviso
    const corpo = el('div', 'corpo avisoCorpo')
    const l = el('div', 'linha')
    l.appendChild(el('span', 'nome', a.agente))
    l.appendChild(
      el(
        'span',
        `texto ${a.reacao === 'falha' ? 'falha' : a.reacao === 'entrega' ? 'entrega' : 'pedidoTag'}`,
        a.texto,
      ),
    )
    corpo.appendChild(l)
    return corpo
  }

  // O aberto (spec v5 da #503, medidas do Coucou): cabeçalho de 34 pt e o corpo em duas colunas de
  // cartões de raio 20 (322 + 288 de largura, 640 no total). "Pede você"
  // com até 2 pedidos de 44 pt (Broto 28 px), "Trabalhando" com 1 execução de 32 pt e ponto ao
  // vivo, o "+N no app" em linha própria e as pílulas dos agentes no cartão da direita. A altura vem
  // do Swift, por contagem: aqui só se desenha, e o que passa do limite vira o "+N".
  const MAX_PEDIDOS = 2
  const MAX_EXECUCOES = 1
  const CABECALHO = 34
  const MAX_PILULAS = 6

  function cartao(titulo, conta, cls) {
    const c = el('section', `cartao ${cls || ''}`)
    const t = el('div', 'tituloCartao')
    t.appendChild(el('span', 'tituloTexto', titulo))
    if (conta !== undefined) t.appendChild(el('span', 'tituloConta', String(conta)))
    c.appendChild(t)
    return c
  }

  function vazio(mov) {
    const c = el('section', 'cartao vazioCartao')
    c.appendChild(broto('dormindo', 36, mov, 'vazio'))
    const t = el('div', 'vazioTextos')
    t.appendChild(el('span', 'tudoEmDia', 'Tudo em dia'))
    t.appendChild(el('span', 'vazioSub', 'Ninguém espera você'))
    c.appendChild(t)
    return c
  }

  function pedido(p, mov) {
    const l = el('div', 'pedido')
    l.appendChild(broto('esperando', 28, mov, 'pedido'))
    const t = el('div', 'quem')
    const topo = el('span', 'topoPedido')
    topo.appendChild(el('span', 'nome', p.agente))
    if (p.risco === 'alto') topo.appendChild(el('span', 'risco', 'risco alto'))
    t.appendChild(topo)
    const tx = el('span', 'texto', p.texto)
    tx.title = p.texto
    t.appendChild(tx)
    l.appendChild(t)
    // risco alto não tem Permitir no notch: só abrir no app
    const acoes = el('div', 'acoesPedido')
    if (p.podePermitir) {
      const ok = el('button', 'principal', 'Permitir')
      ok.disabled = !p.podeDecidir
      ok.onclick = () => manda({ tipo: 'permitir', id: p.id })
      acoes.appendChild(ok)
    } else {
      const ab = el('button', 'principal', 'Abrir no app')
      ab.onclick = () => manda({ tipo: 'abrir', id: p.id })
      acoes.appendChild(ab)
    }
    const no = el('button', '', 'Recusar')
    no.disabled = !p.podeDecidir
    no.onclick = () => manda({ tipo: 'recusar', id: p.id })
    acoes.appendChild(no)
    l.appendChild(acoes)
    return l
  }

  // o cartão da direita (288 × 98): os agentes em pílulas, duas colunas, até seis
  function cartaoAgentes(time) {
    const k = el('section', 'cartao cartaoAgentes')
    const grade = el('div', 'pilulas')
    const cabem = time.length > MAX_PILULAS ? MAX_PILULAS - 1 : time.length
    for (const a of time.slice(0, cabem)) {
      const p = el('span', `pilula ${ESTADOS[a.estado] || 'dormindo'}`)
      p.appendChild(carinha(a, 10))
      p.appendChild(el('span', 'pilulaNome', a.nome))
      grade.appendChild(p)
    }
    if (time.length > cabem) grade.appendChild(el('span', 'pilula mais', `+${time.length - cabem}`))
    k.appendChild(grade)
    return k
  }

  function aberto(c, mov) {
    const corpo = el('div', 'corpo duas')
    const esq = el('div', 'colunaEsquerda')
    if (c.pedidos.length === 0 && c.execucoes.length === 0) {
      esq.appendChild(vazio(mov))
    } else {
      if (c.pedidos.length > 0) {
        const k = cartao('Pede você', c.pedidos.length, 'pedeVoce')
        for (const p of c.pedidos.slice(0, MAX_PEDIDOS)) k.appendChild(pedido(p, mov))
        esq.appendChild(k)
      }
      if (c.execucoes.length > 0) {
        const k = cartao('Trabalhando', c.execucoes.length)
        for (const x of c.execucoes.slice(0, MAX_EXECUCOES)) {
          const l = el('div', 'execucao')
          l.appendChild(el('span', 'ponto'))
          l.appendChild(el('span', 'nome', x.agente))
          l.appendChild(el('span', 'texto', x.passo))
          k.appendChild(l)
        }
        esq.appendChild(k)
      }
      const mais =
        Math.max(0, c.pedidos.length - MAX_PEDIDOS) + Math.max(0, c.execucoes.length - MAX_EXECUCOES)
      if (mais > 0) {
        const m = el('button', 'maisNoApp', `+${mais} no app`)
        m.onclick = () => manda({ tipo: 'abrir', id: null })
        esq.appendChild(m)
      }
      // com um cartão só, ele ocupa a coluna inteira (98 pt no mínimo)
      const cartoes = esq.querySelectorAll('.cartao')
      if (cartoes.length === 1 && esq.children.length === 1) cartoes[0].classList.add('unico')
      // o clique fora dos botões leva ao app
      esq.onclick = (e) => {
        if (!(e.target instanceof HTMLButtonElement)) manda({ tipo: 'abrir', id: null })
      }
    }
    corpo.appendChild(esq)
    corpo.appendChild(cartaoAgentes(c.time))
    return corpo
  }

  // ---- Broto vivo (#788): humor, olhos, piscar, cutucar, tonto, cumprimento ----
  // Guarda o que a cena redesenhada não pode perder. A regra está em vivo.js (testada).
  const V = window.brotoVivo
  const vivo = (() => {
    const agora = () => Date.now()
    const cut = V.criarCutucadas()
    const e = {
      mouse: null, // { x, y } em pontos do painel, eixo y para baixo
      mouseMexeuEm: agora(),
      ultimaAtividade: agora(),
      assinatura: '',
      terminouAte: 0,
      erroAte: 0,
      vistos: new Set(),
      cumprimentoDe: 0,
      cumprimentoDia: '',
      repouso: false,
      emote: null, // { humor, ate }
      proximaPisca: 0,
      piscaDe: 0,
      proximoPulinho: 0,
      pulandoAte: 0,
      ultimoOlhar: 0,
      comeco: agora(),
      vistaAntes: '',
      humor: 'ocioso',
    }
    const prefs = { segueMouse: true, reacoes: 'todas' }
    const reduzido = () => !!cena && cena.reduz === true
    const congelado = () => !!cena && cena.movimento.tipo === 'parado' && !reduzido()
    const hoje = () => {
      const d = new Date()
      return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
    }
    const brotos = (papel) => Array.from(ilha.querySelectorAll(`broto-pet[data-papel="${papel}"]`))

    function mouseLonge() {
      const b = brotos('global')[0] || brotos('vazio')[0]
      if (!b || !e.mouse) return true
      const r = b.getBoundingClientRect()
      const o = V.olhar(r.left + r.width / 2, r.top + r.height / 2, e.mouse.x, e.mouse.y, 1)
      return Math.hypot(o.x, o.y) > V.C.DORME_MOUSE_PT
    }

    function humorAgora() {
      const t = agora()
      if (e.emote && t < e.emote.ate && V.humorPermitido(e.emote.humor, prefs.reacoes)) return e.emote.humor
      if (cut.tonto(t) && V.humorPermitido('tonto', prefs.reacoes)) return 'tonto'
      if (
        e.cumprimentoDe &&
        t - e.cumprimentoDe < V.C.CUMPRIMENTO_MS &&
        V.humorPermitido('cumprimento', prefs.reacoes)
      )
        return 'cumprimento'
      return V.humorDaCena(cena, {
        agora: t,
        ultimaAtividade: e.ultimaAtividade,
        mouseLonge: mouseLonge(),
        terminouAte: V.humorPermitido('terminou', prefs.reacoes) ? e.terminouAte : 0,
        erroAte: e.erroAte,
      })
    }

    // a cena mudou: o que é evento acorda o Broto e interrompe o cumprimento
    function novaCena() {
      const t = agora()
      const sig = JSON.stringify([
        cena.pedidos.map((p) => p.id),
        cena.execucoes.map((x) => x.id + x.passo),
        cena.time.map((a) => a.id + a.estado),
        cena.aviso ? cena.aviso.agente + cena.aviso.reacao + cena.aviso.texto : '',
      ])
      if (sig !== e.assinatura) {
        if (e.assinatura !== '') {
          e.ultimaAtividade = t
          e.cumprimentoDe = 0
        }
        e.assinatura = sig
      }
      const r = V.reacaoDoAviso(cena.aviso)
      if (r && !e.vistos.has(r.chave)) {
        e.vistos.add(r.chave)
        if (r.humor === 'terminou') e.terminouAte = t + V.C.TERMINOU_MS
        if (r.humor === 'erro') e.erroAte = t + 3600000
        pisca(2)
      }
      // ser visto ou aberto limpa o erro
      if (cena.vista === 'aberto') e.erroAte = 0
      // cumprimento: ao abrir o app e ao abrir a ilha pela primeira vez no dia
      const dia = hoje()
      const primeira = e.vistaAntes === ''
      if (
        (primeira || (cena.vista === 'aberto' && e.vistaAntes !== 'aberto')) &&
        V.deveCumprimentar(e.cumprimentoDia, dia) !== false
      ) {
        if (cena.pedidos.length === 0 && V.humorPermitido('cumprimento', prefs.reacoes)) {
          e.cumprimentoDe = t
          e.cumprimentoDia = dia
          pisca(2)
        }
      }
      e.vistaAntes = cena.vista
    }

    function pisca(vezes) {
      e.piscaDe = agora()
      e.piscasFaltam = (vezes || 1) - 1
    }

    function poseNos(el, humor) {
      const p = V.poseDoHumor(humor)
      const set = (k, v) => {
        if (el.getAttribute(k) !== v) el.setAttribute(k, v)
      }
      set('state', p.state)
      set('expression', p.expression)
      el.dataset.humor = humor
    }

    function olharNo(el, humor) {
      const r = el.getBoundingClientRect()
      const fixo = V.olharFixo({
        humor,
        reduzido: reduzido() || congelado(),
        desligado: !prefs.segueMouse,
        recolhido: !!cena && cena.vista === 'recolhido',
        mouseParadoMs: agora() - e.mouseMexeuEm,
        repouso: e.repouso,
      })
      let o = { x: 0, y: 0 }
      if (!fixo && e.mouse) o = V.olhar(r.left + r.width / 2, r.top + r.height / 2, e.mouse.x, e.mouse.y)
      const p = V.POSE[humor] || {}
      if (p.varre) o = { x: Math.sin((agora() / 2400) * 2 * Math.PI) * 0.8, y: 0 }
      else if (p.olharLado) o = { x: 0.35, y: 0.05 }
      const v = `${o.x.toFixed(2)},${o.y.toFixed(2)}`
      if (el.getAttribute('look') !== v) el.setAttribute('look', v)
    }

    function animaPulo(el, altura, ms) {
      if (!el.animate) return
      el.animate(
        [
          { transform: 'translateY(0)' },
          { transform: `translateY(-${altura}px)` },
          { transform: 'translateY(0)' },
        ],
        { duration: ms, easing: 'cubic-bezier(.3,1.6,.5,1)' },
      )
    }

    function tick() {
      if (!cena || e.repouso) return
      const t = agora()
      const humor = humorAgora()
      e.humor = humor
      const todos = ilha.querySelectorAll('broto-pet')
      for (const el of todos) {
        const papel = el.dataset.papel
        const h =
          papel === 'pedido'
            ? humor === 'pedidoAlto'
              ? 'pedidoAlto'
              : 'pedido'
            : papel === 'vazio'
              ? 'dormindo'
              : humor
        if (el.dataset.humor !== h) poseNos(el, h)
        if (congelado()) continue
        olharNo(el, h)
        if (reduzido()) continue
        const p = V.POSE[h] || {}
        // respirar só no ocioso e dormindo; o sono é mais lento
        if (p.respira && !el.dataset.cutucando) {
          const k = V.respiracao((t - e.comeco) * (h === 'dormindo' ? 0.6 : 1), false)
          el.style.transform = `scaleY(${k.toFixed(4)})`
          el.style.transformOrigin = '50% 100%'
        } else if (!el.dataset.cutucando) {
          el.style.transform = ''
        }
      }
      if (congelado()) return
      // piscar (a cada 1,5 s + 0 a 2 s; no reduzido, a cada 5 a 8 s)
      if (t >= e.proximaPisca) {
        e.proximaPisca =
          t + V.proximaPiscada(Math.random, reduzido()) + V.C.PISCA_FECHA_MS + V.C.PISCA_ABRE_MS
        pisca(1)
      }
      // o mascote já pisca sozinho com movimento cheio; no reduzido a piscada é nossa (5 a 8 s)
      const f = V.fechamento(t - e.piscaDe)
      if (reduzido()) {
        for (const el of ilha.querySelectorAll('broto-pet')) {
          if (f > 0.5 && el.dataset.humor !== 'dormindo') el.setAttribute('expression', 'somnolent')
          else if (el.dataset.humor) poseNos(el, el.dataset.humor)
        }
      }
      if (e.piscasFaltam > 0 && t - e.piscaDe > V.C.PISCA_FECHA_MS + V.C.PISCA_ABRE_MS + 120) {
        e.piscasFaltam -= 1
        e.piscaDe = t
      }
      if (reduzido()) return
      // pedido esperando: pulinho a cada 2,2 a 3,4 s (risco alto fica sério, sem pulinho)
      if (humor === 'pedido' && t >= e.proximoPulinho) {
        e.proximoPulinho = t + V.C.PULINHO_MIN_MS + Math.random() * (V.C.PULINHO_MAX_MS - V.C.PULINHO_MIN_MS)
        for (const el of brotos('global').concat(brotos('pedido'))) animaPulo(el, 4, 380)
      }
      // cumprimento: o pulinho de 6% no começo
      if (humor === 'cumprimento' && t - e.cumprimentoDe < 40)
        for (const el of brotos('global')) animaPulo(el, el.offsetHeight * V.C.CUMPRIMENTO_PULO, 300)
      if (humor === 'terminou' && t >= e.pulandoAte && e.terminouAte - t > V.C.TERMINOU_MS - 60) {
        e.pulandoAte = t + 400
        for (const el of brotos('global')) animaPulo(el, el.offsetHeight * 0.3, 400)
      }
    }

    // clique no corpo cutuca; fora do corpo o clique segue para a ilha
    function clique(ev, el) {
      const r = el.getBoundingClientRect()
      if (!V.noCorpo(ev.clientX, ev.clientY, r)) return
      ev.stopPropagation()
      e.cumprimentoDe = 0
      e.ultimaAtividade = agora()
      if (!V.humorPermitido('bravo', prefs.reacoes)) return
      setTimeout(() => cutuca(el), V.C.DUPLO_CLIQUE_MS)
    }

    function cutuca(el) {
      if (!el.isConnected) el = brotos('global')[0] || el
      const r = cut.cutuca(agora())
      if (r === 'ignora' || congelado()) return
      if (r === 'tonto') {
        el.dataset.cutucando = '1'
        if (!reduzido() && el.animate)
          el.animate(
            [{ transform: 'rotate(-7deg)' }, { transform: 'rotate(7deg)' }, { transform: 'rotate(-7deg)' }],
            { duration: 600, iterations: Math.ceil(V.C.TONTO_MS / 600) },
          )
        setTimeout(() => delete el.dataset.cutucando, V.C.TONTO_MS)
        return
      }
      e.emote = { humor: 'bravo', ate: agora() + V.C.CUTUCA_BRAVO_MS }
      if (reduzido() || !el.animate) return
      const lado = Math.random() < 0.5 ? -1 : 1
      el.dataset.cutucando = '1'
      const a = el.animate(
        [
          { transform: `translateX(0) scale(1, 1)` },
          {
            transform: `translateX(${3 * lado}px) scale(${V.C.CUTUCA_LARGURA}, ${V.C.CUTUCA_ALTURA})`,
            offset: 0.25,
          },
          { transform: 'translateX(0) scale(1, 1)' },
        ],
        { duration: V.C.CUTUCA_VOLTA_MS, easing: 'cubic-bezier(.3,1.6,.5,1)' },
      )
      a.onfinish = () => delete el.dataset.cutucando
    }

    setInterval(tick, V.C.OLHAR_INTERVALO_MS)
    // o olhar também segue o mouse dentro da página (o Swift manda o resto, fora dela)
    document.addEventListener('mousemove', (ev) => vivo.mouse(ev.clientX, ev.clientY))
    return {
      novaCena,
      clique,
      mouse(x, y) {
        e.mouse = { x, y }
        e.mouseMexeuEm = agora()
      },
      repouso(r) {
        e.repouso = !!r
        if (!r) e.ultimaAtividade = agora()
      },
      prefs(p) {
        Object.assign(prefs, p)
      },
      // para o app e para a prévia dos ajustes: toca um humor por um tempo
      emote(humor, ms) {
        e.emote = { humor, ate: agora() + limitaMs(ms) }
      },
      estado: () => ({ ...e, humor: e.humor }),
    }
  })()
  function limitaMs(ms) {
    return Math.min(2000, Math.max(500, ms || 1000))
  }

  function desenha() {
    if (!cena || !geo) return
    const { area, temNotch } = geo
    // só o recolhido é pílula; aviso e aberto são cartões de cantos de 14 pt
    const forma = !temNotch && cena.vista === 'recolhido' ? 'pilula' : temNotch ? 'com-notch' : 'cartao'
    ilha.className =
      forma +
      (cena.vista === 'aberto' ? ' aberta' : '') +
      (cena.movimento.tipo === 'parado' ? ' sem-movimento' : '')
    ilha.style.left = `${area.x}px`
    ilha.style.width = `${area.w}px`
    ilha.style.height = `${area.h}px`
    ilha.replaceChildren()
    ilha.appendChild(faixa(cena, geo, cena.movimento, cena.vista === 'aberto'))
    if (cena.vista === 'aviso' && cena.aviso) ilha.appendChild(aviso(cena))
    if (cena.vista === 'aberto') {
      const corpo = aberto(cena, cena.movimento)
      const alta = geo.ilha ? geo.ilha.h : geo.notch ? geo.notch.h : 24
      ilha.appendChild(cabecalho())
      corpo.style.height = `${Math.max(0, area.h - alta - CABECALHO)}px`
      ilha.appendChild(corpo)
    }
    ritmo(cena.movimento)
    vivo.novaCena()
  }

  // o que o ajudante chama
  window.brotoNotch = {
    aplica(c, g) {
      cena = c
      // preferências do Broto que vieram do servidor (#788)
      if (c.prefs) {
        vivo.prefs({ segueMouse: c.prefs.olhosSeguem !== false, reacoes: c.prefs.reacoes })
      }
      geo = g
      desenha()
    },
    // o Swift manda o mouse (pontos do painel, y para baixo) a 30 quadros por segundo no máximo
    mouse(x, y) {
      vivo.mouse(x, y)
    },
    // tela em repouso ou bloqueada: o Broto para
    repouso(r) {
      vivo.repouso(r)
    },
    prefs(p) {
      vivo.prefs(p)
    },
    emote(humor, ms) {
      vivo.emote(humor, ms)
    },
  }
})()
