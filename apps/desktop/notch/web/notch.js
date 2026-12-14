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
    // 'global' é o Broto do time; 'pedido' e 'vazio' são os do cartão. Cada papel tem a sua agenda.
    b.dataset.papel = papel || 'global'
    b.setAttribute('semente', `notch-${b.dataset.papel}`)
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

  // ---- O Broto do notch: o mesmo <broto-pet> e os mesmos gestos do broto-chat-mascot ----
  // O motor do mascote já respira, pisca, olha em volta e tem a agenda própria (semente). Aqui só
  // se escolhe para onde ele olha (o mouse fora da página vem do Swift) e qual gesto do catálogo
  // tocar quando algo acontece. Nada de animação própria.
  const vivo = (() => {
    // a distância (pt) em que o olhar chega ao limite; recolhido e mouse parado: olhar livre
    const ALCANCE_PT = 320
    const PARADO_MS = 5000
    // cliques seguidos no Broto: ele fica bravo
    const BRAVO_CLIQUES = 3
    const BRAVO_JANELA_MS = 1000
    // o aviso que chega vira um gesto do catálogo
    const GESTO_DO_AVISO = { pedido: 'percebe-alerta', entrega: 'orgulhoso', falha: 'murcha' }
    // com movimento reduzido só ficam os gestos de olhar e de plataforma
    const CALMOS = new Set(['percebe-alerta', 'espera-resposta', 'varre-sala'])
    const e = { mouse: null, mexeuEm: 0, repouso: false, vistos: new Set(), vistaAntes: '', cliques: [] }
    const brotos = (papel) => Array.from(ilha.querySelectorAll(`broto-pet[data-papel="${papel}"]`))
    const reduzido = () => !!cena && cena.reduz === true

    function toca(papel, gesto) {
      if (e.repouso || (reduzido() && !CALMOS.has(gesto))) return
      // o elemento acabou de ser desenhado: espera ele montar
      setTimeout(() => {
        for (const b of brotos(papel)) if (typeof b.reage === 'function') b.reage(gesto)
      }, 80)
    }

    function olha() {
      const livre = !e.mouse || (cena && cena.vista === 'recolhido' && Date.now() - e.mexeuEm > PARADO_MS)
      for (const b of ilha.querySelectorAll('broto-pet')) {
        if (livre) {
          if (b.hasAttribute('look')) b.removeAttribute('look')
          continue
        }
        const r = b.getBoundingClientRect()
        const lim = (v) => Math.max(-1, Math.min(1, v))
        const x = lim((e.mouse.x - (r.left + r.width / 2)) / ALCANCE_PT)
        const y = lim((e.mouse.y - (r.top + r.height / 2)) / ALCANCE_PT)
        const v = `${x.toFixed(2)},${y.toFixed(2)}`
        if (b.getAttribute('look') !== v) b.setAttribute('look', v)
      }
    }

    function novaCena() {
      const a = cena.aviso
      if (a) {
        const chave = `${a.agente}|${a.reacao}|${a.texto}`
        if (!e.vistos.has(chave)) {
          if (e.vistos.size > 200) e.vistos.clear()
          e.vistos.add(chave)
          const g = GESTO_DO_AVISO[a.reacao]
          if (g) toca('global', g)
        }
      }
      // abriu a ilha: quem está no vazio olha a sala; quem pede espera a resposta
      if (cena.vista === 'aberto' && e.vistaAntes !== 'aberto') {
        toca('vazio', 'varre-sala')
        toca('pedido', 'espera-resposta')
      }
      e.vistaAntes = cena.vista
      olha()
    }

    // clique no corpo conta; fora do corpo o clique segue para a ilha
    function clique(ev, b) {
      const r = b.getBoundingClientRect()
      const dx = ev.clientX - (r.left + r.width / 2)
      const dy = ev.clientY - (r.top + r.height / 2)
      if (Math.hypot(dx, dy) > r.width * 0.3) return
      ev.stopPropagation()
      const t = Date.now()
      e.cliques = [...e.cliques.filter((x) => t - x < BRAVO_JANELA_MS), t]
      if (e.cliques.length >= BRAVO_CLIQUES) {
        e.cliques = []
        if (!reduzido() && typeof b.reage === 'function') b.reage('bravo')
      }
    }

    // o mouse parado devolve o olhar ao motor
    setInterval(olha, 1000)
    // o olhar também segue o mouse dentro da página (o Swift manda o resto, fora dela)
    document.addEventListener('mousemove', (ev) => vivo.mouse(ev.clientX, ev.clientY))
    return {
      novaCena,
      clique,
      toca,
      mouse(x, y) {
        e.mouse = { x, y }
        e.mexeuEm = Date.now()
        olha()
      },
      repouso(r) {
        const antes = e.repouso
        e.repouso = !!r
        for (const b of ilha.querySelectorAll('broto-pet')) if (e.repouso) b.setAttribute('frozen', '0')
        if (antes && !e.repouso) desenha()
      },
    }
  })()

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
    // um gesto do catálogo do mascote no Broto do time (o app pode pedir)
    reage(gesto) {
      vivo.toca('global', gesto)
    },
  }
})()
