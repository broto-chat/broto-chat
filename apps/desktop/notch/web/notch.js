// A página do notch: só desenha a cena que o ajudante manda e devolve cliques pela ponte do
// WKWebView. Sem rede, sem armazenamento, sem segredo. Texto de gente entra por textContent,
// nunca como HTML.
//
// Como a ilha se mexe:
// - a ilha cresce com mola (passa um pouco e volta) e encolhe sem passar, mais rápido;
// - o conteúdo fica centrado no notch e no tamanho final, para não escorregar enquanto a ilha cresce;
// - trocar de vista apaga o conteúdo velho (esmaece, desfoca, encolhe um pouco) e o novo entra
//   logo depois que a ilha começou a crescer; o cabeçalho, por último;
// - os Brotos são atores: ficam numa camada própria e deslizam de uma vista para a outra, sem
//   remontar a cada cena (o do time vai da aba do notch para o cartão vazio, crescendo).
;(() => {
  const ilha = document.getElementById('ilha')
  let cena = null
  let geo = null
  let relogio = null
  let vistaAntes = null
  let areaAntes = 0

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
  const semMovimento = () => !cena || cena.movimento.tipo === 'parado' || cena.reduz === true

  // o chapéu da época, só no Broto do time: bruxa em outubro, gorro em dezembro até o Natal
  function chapeuDaEpoca(d = new Date()) {
    const m = d.getMonth() + 1
    const dia = d.getDate()
    if (m === 10 || (m === 11 && dia === 1)) return 'bruxa'
    if (m === 12 && dia <= 26) return 'natal'
    return ''
  }

  // ---- os atores: os <broto-pet>, numa camada que não é refeita a cada cena ----
  const camada = el('div', 'atores')
  const atores = new Map()

  function criaBroto(papel) {
    const b = document.createElement('broto-pet')
    // 'global' é o Broto do time; 'pedido' é o do cartão. Cada papel tem a sua agenda.
    b.dataset.papel = papel
    b.setAttribute('semente', `notch-${papel}`)
    b.addEventListener('click', (e) => vivo.clique(e, b))
    b.addEventListener('pointerenter', () => vivo.entra(b))
    b.addEventListener('pointerleave', () => vivo.sai(b))
    return b
  }

  function atualizaBroto(b, v, mov) {
    const muda = (k, val) => {
      if (val === null) {
        if (b.hasAttribute(k)) b.removeAttribute(k)
      } else if (b.getAttribute(k) !== val) b.setAttribute(k, val)
    }
    muda('state', ESTADOS[v.estado] || 'idle')
    muda('size', String(v.tamanho))
    const chapeu = v.papel === 'global' ? chapeuDaEpoca() : ''
    muda('acessorio', chapeu || null)
    if (mov.tipo !== 'cheio') {
      if (!b.hasAttribute('frozen')) b.setAttribute('frozen', '0')
    } else muda('frozen', null)
    b.dataset.parado = mov.tipo === 'parado' ? '1' : ''
    b.dataset.quadros = mov.tipo === 'quadros' ? '1' : ''
  }

  // o lugar de um Broto no conteúdo: o ator vem para cá
  function vaga(chave, papel, estado, tamanho, halo) {
    const v = el('span', `vaga${halo ? ` halo halo-${ESTADOS[estado] || 'dormindo'}` : ''}`)
    v.style.width = `${tamanho}px`
    v.style.height = `${tamanho}px`
    Object.assign(v.dataset, { chave, papel, estado, tamanho: String(tamanho) })
    return v
  }

  // posição de um elemento dentro do conteúdo, sem as transformações das animações
  function dentroDe(e, raiz) {
    let x = 0
    let y = 0
    let n = e
    while (n && n !== raiz) {
      x += n.offsetLeft
      y += n.offsetTop
      n = n.offsetParent
    }
    return { x, y }
  }

  function poeAtores(conteudo, largura, mov) {
    const vistos = new Set()
    for (const v of conteudo.querySelectorAll('.vaga')) {
      const t = Number(v.dataset.tamanho)
      const p = dentroDe(v, conteudo)
      // a camada fica no centro da ilha: x a partir do meio
      const x = p.x - largura / 2
      const y = p.y
      let a = atores.get(v.dataset.chave)
      const novo = !a
      if (novo) {
        a = { el: criaBroto(v.dataset.papel), t }
        a.el.classList.add('ator', 'nasce')
        atores.set(v.dataset.chave, a)
        camada.appendChild(a.el)
      }
      const antes = a.t
      atualizaBroto(a.el, { ...v.dataset, tamanho: t }, mov)
      a.el.style.width = `${t}px`
      a.el.style.height = `${t}px`
      a.el.style.transform = `translate(${x}px, ${y}px)`
      // mudou de tamanho: começa do tamanho velho e cresce junto com o deslize (só a caixa do ator;
      // o corpo do Broto é do motor do mascote)
      if (!novo && antes !== t && !semMovimento()) {
        const caixa = a.el
        caixa.style.transition = 'none'
        caixa.style.scale = String(antes / t)
        caixa.getBoundingClientRect()
        caixa.style.transition = ''
        caixa.style.scale = '1'
      }
      if (novo) {
        const nasce = a.el
        requestAnimationFrame(() => requestAnimationFrame(() => nasce.classList.remove('nasce')))
      }
      a.t = t
      vistos.add(v.dataset.chave)
    }
    for (const [k, a] of atores) {
      if (vistos.has(k)) continue
      atores.delete(k)
      a.el.classList.add('some')
      setTimeout(() => a.el.remove(), semMovimento() ? 0 : 180)
    }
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

  function faixa(c, g, aberto) {
    const f = el('div', 'faixa')
    const altura = g.ilha ? g.ilha.h : g.notch ? g.notch.h : 24
    f.style.height = `${altura}px`
    const esq = el('div', 'aba')
    // aberto: a faixa só guarda o lugar do notch; o Broto do time desce para o cartão
    if (!aberto) esq.appendChild(vaga('global', 'global', estadoGeral(c), Math.min(20, altura - 6)))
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
      c.time.slice(0, 4).forEach((a, i) => {
        const k = carinha(a, tam)
        k.style.setProperty('--i', String(i))
        grade.appendChild(k)
      })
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

  // ---- o aviso: 3 s com a cor do que aconteceu e um traço que conta o tempo ----
  const DURACAO_AVISO_MS = 3000
  const avisoVisto = new Map()
  const COR_DO_AVISO = { entrega: 'pronto', falha: 'erro', pedido: 'atencao' }

  function aviso(c) {
    const a = c.aviso
    const tipo = COR_DO_AVISO[a.reacao] || 'neutro'
    const corpo = el('div', `corpo avisoCorpo veu veu-${tipo}`)
    const l = el('div', 'linha')
    l.appendChild(el('span', `marca marca-${tipo}`))
    l.appendChild(el('span', 'nome', a.agente))
    const classe = a.reacao === 'falha' ? 'falha' : a.reacao === 'entrega' ? 'entrega' : 'pedidoTag'
    const t = el('span', `texto ${classe}`, a.texto)
    t.title = a.texto
    l.appendChild(t)
    corpo.appendChild(l)
    // o traço some no tempo do aviso; uma cena nova no meio não o recomeça
    const chave = `${a.agente}|${a.reacao}|${a.texto}`
    if (!avisoVisto.has(chave)) {
      if (avisoVisto.size > 50) avisoVisto.clear()
      avisoVisto.set(chave, performance.now())
    }
    const tempo = el('span', 'tempoAviso')
    tempo.style.animationDuration = `${DURACAO_AVISO_MS}ms`
    tempo.style.animationDelay = `-${Math.round(performance.now() - avisoVisto.get(chave))}ms`
    corpo.appendChild(tempo)
    return corpo
  }

  // O aberto: cabeçalho de 34 pt e o corpo em duas colunas de cartões de raio 20 (322 + 288 de
  // largura, 640 no total). "Pede você" com até 2 pedidos de 44 pt (Broto 28 px), "Trabalhando"
  // com 1 execução de 32 pt e ponto ao vivo, o "+N no app" em linha própria e as pílulas dos
  // agentes no cartão da direita. A altura vem do Swift, por contagem: aqui só se desenha, e o
  // que passa do limite vira o "+N".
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

  function vazio(c) {
    const k = el('section', 'cartao vazioCartao veu veu-neutro')
    // o mesmo ator da aba do notch: o Broto do time desce para cá
    k.appendChild(vaga('global', 'global', estadoGeral(c), 40, true))
    const t = el('div', 'vazioTextos')
    t.appendChild(el('span', 'tudoEmDia', 'Tudo em dia'))
    t.appendChild(el('span', 'vazioSub', 'Ninguém espera você'))
    k.appendChild(t)
    return k
  }

  // o que o servidor fez com o último permitir ou recusar daqui
  const RESULTADO = { mudou: 'O pedido mudou. Confira de novo.', erro: 'Não deu daqui; abrindo no app.' }

  function pedido(p, c) {
    const l = el('div', 'pedido')
    l.appendChild(vaga(`pedido:${p.id}`, 'pedido', 'esperando', 28, true))
    const t = el('div', 'quem')
    const topo = el('span', 'topoPedido')
    topo.appendChild(el('span', 'nome', p.agente))
    if (p.risco === 'alto') topo.appendChild(el('span', 'risco', 'risco alto'))
    t.appendChild(topo)
    const r = c.resultado && c.resultado.id === p.id ? RESULTADO[c.resultado.resultado] : ''
    const tx = el('span', `texto${r ? ' resultado' : ''}`, r || p.texto)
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

  // ---- o fio da execução: o passo novo sobe e empurra o velho para cima ----
  const passoVisto = new Map()

  function execucao(x) {
    const l = el('div', 'execucao')
    l.appendChild(el('span', 'ponto'))
    l.appendChild(el('span', 'nome', x.agente))
    const janela = el('span', 'janelaPasso')
    const atual = el('span', 'passo brilho', x.passo)
    atual.title = x.passo
    const antes = passoVisto.get(x.id)
    if (antes && antes !== x.passo && !semMovimento()) {
      janela.appendChild(el('span', 'passo sai', antes))
      atual.classList.add('entra')
    }
    janela.appendChild(atual)
    l.appendChild(janela)
    passoVisto.set(x.id, x.passo)
    if (passoVisto.size > 100) passoVisto.delete(passoVisto.keys().next().value)
    return l
  }

  // o cartão da direita (288 × 98): os agentes em pílulas, duas colunas, até seis
  function cartaoAgentes(time) {
    const k = el('section', 'cartao cartaoAgentes')
    const grade = el('div', 'pilulas')
    const cabem = time.length > MAX_PILULAS ? MAX_PILULAS - 1 : time.length
    time.slice(0, cabem).forEach((a, i) => {
      const p = el('span', `pilula ${ESTADOS[a.estado] || 'dormindo'}`)
      p.style.setProperty('--i', String(i))
      p.style.setProperty('--cor-ag', a.cor ? `var(--agente-${a.cor})` : 'var(--notch-fraco)')
      p.appendChild(carinha(a, 10))
      p.appendChild(el('span', 'pilulaNome', a.nome))
      grade.appendChild(p)
    })
    if (time.length > cabem) {
      const m = el('span', 'pilula mais', `+${time.length - cabem}`)
      m.style.setProperty('--i', String(cabem))
      grade.appendChild(m)
    }
    k.appendChild(grade)
    return k
  }

  function aberto(c) {
    const corpo = el('div', 'corpo duas')
    const esq = el('div', 'colunaEsquerda')
    if (c.pedidos.length === 0 && c.execucoes.length === 0) {
      esq.appendChild(vazio(c))
    } else {
      if (c.pedidos.length > 0) {
        const k = cartao('Pede você', c.pedidos.length, 'pedeVoce veu veu-atencao')
        for (const p of c.pedidos.slice(0, MAX_PEDIDOS)) k.appendChild(pedido(p, c))
        esq.appendChild(k)
      }
      if (c.execucoes.length > 0) {
        const k = cartao('Trabalhando', c.execucoes.length, 'veu veu-acento')
        for (const x of c.execucoes.slice(0, MAX_EXECUCOES)) k.appendChild(execucao(x))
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
  // tocar quando algo acontece. Nada de animação própria no corpo dele.
  const vivo = (() => {
    // a distância (pt) em que o olhar chega ao limite; recolhido e mouse parado: olhar livre
    const ALCANCE_PT = 320
    const PARADO_MS = 5000
    // cliques seguidos no Broto: ele fica bravo
    const BRAVO_CLIQUES = 3
    const BRAVO_JANELA_MS = 1700
    // o ponteiro parado em cima do Broto: ele fica tímido
    const CARINHO_MS = 1900
    // o aviso que chega vira um gesto do catálogo
    const GESTO_DO_AVISO = { pedido: 'percebe-alerta', entrega: 'orgulhoso', falha: 'murcha' }
    // o time mudou de humor: o Broto do time conta
    const GESTO_DA_MUDANCA = {
      'dormindo>trabalhando': 'espreguica',
      'trabalhando>dormindo': 'pulinho',
      'esperando>trabalhando': 'concorda',
    }
    // com movimento reduzido só ficam os gestos de olhar e de plataforma
    const CALMOS = new Set(['percebe-alerta', 'espera-resposta', 'varre-sala', 'piscada-dupla'])
    const e = {
      mouse: null,
      mexeuEm: 0,
      repouso: false,
      vistos: new Set(),
      vistaAntes: '',
      humor: '',
      cliques: [],
      carinho: null,
    }
    const brotos = (papel) => Array.from(ilha.querySelectorAll(`broto-pet[data-papel="${papel}"]`))
    const reduzido = () => !!cena && cena.reduz === true
    // as reações do Broto da pessoa: todas, poucas (só os avisos) ou nenhuma
    const nivel = () => cena?.prefs?.reacoes || 'todas'
    const olhosSeguem = () => cena?.prefs?.olhosSeguem !== false

    function toca(papel, gesto, deAviso) {
      if (e.repouso || (reduzido() && !CALMOS.has(gesto))) return
      if (nivel() === 'nenhuma' || (nivel() === 'poucas' && !deAviso)) return
      // o elemento pode ter acabado de nascer: espera ele montar
      setTimeout(() => {
        for (const b of brotos(papel)) if (typeof b.reage === 'function') b.reage(gesto)
      }, 80)
    }

    function olha() {
      const livre =
        !olhosSeguem() ||
        !e.mouse ||
        (cena && cena.vista === 'recolhido' && Date.now() - e.mexeuEm > PARADO_MS)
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
          if (g) toca('global', g, true)
        }
      }
      const humor = estadoGeral(cena)
      const g = GESTO_DA_MUDANCA[`${e.humor}>${humor}`]
      if (g && !a) toca('global', g)
      e.humor = humor
      // abriu a ilha: o Broto do time pisca; quem pede espera a resposta
      if (cena.vista === 'aberto' && e.vistaAntes !== 'aberto') {
        // no cartão vazio ele olha a sala; com pedidos, quem pede espera a resposta
        if (cena.pedidos.length === 0 && cena.execucoes.length === 0) toca('global', 'varre-sala')
        toca('pedido', 'espera-resposta', true)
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
      const pode = nivel() === 'todas' && !e.repouso && typeof b.reage === 'function'
      if (e.cliques.length >= BRAVO_CLIQUES) {
        e.cliques = []
        if (pode && !reduzido()) b.reage('bravo')
      } else if (e.cliques.length === 1 && pode) b.reage('piscada-dupla')
    }

    function entra(b) {
      clearTimeout(e.carinho)
      e.carinho = setTimeout(() => {
        if (nivel() === 'todas' && !reduzido() && !e.repouso && typeof b.reage === 'function')
          b.reage('timido')
      }, CARINHO_MS)
    }
    function sai() {
      clearTimeout(e.carinho)
    }

    // o mouse parado devolve o olhar ao motor
    setInterval(olha, 1000)
    // o olhar também segue o mouse dentro da página (o Swift manda o resto, fora dela)
    document.addEventListener('mousemove', (ev) => vivo.mouse(ev.clientX, ev.clientY))
    return {
      novaCena,
      clique,
      entra,
      sai,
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

  // ---- as orelhas: duas curvas que fazem a ilha escorrer para dentro da borda da tela ----
  const ORELHA = 14
  const orelhas = [el('div', 'orelha esquerda'), el('div', 'orelha direita')]
  for (const o of orelhas) document.body.appendChild(o)

  function poeOrelhas(forma, area, aberta) {
    // só no notch, e só com espaço dos dois lados da ilha
    const mostra = forma === 'com-notch' && area.x >= ORELHA && !aberta
    for (const o of orelhas) o.hidden = !mostra
    if (!mostra) return
    orelhas[0].style.left = `${area.x - ORELHA}px`
    orelhas[1].style.left = `${area.x + area.w}px`
  }

  function desenha() {
    if (!cena || !geo) return
    const { area, temNotch } = geo
    const aberta = cena.vista === 'aberto'
    // só o recolhido é pílula; aviso e aberto são cartões de cantos de 14 pt
    const forma = !temNotch && cena.vista === 'recolhido' ? 'pilula' : temNotch ? 'com-notch' : 'cartao'
    // crescer é com mola; encolher, direto e mais rápido
    const tamanho = area.w * area.h
    const rumo = tamanho >= areaAntes ? 'cresce' : 'encolhe'
    areaAntes = tamanho
    for (const o of orelhas)
      o.className = `orelha ${o.classList.contains('esquerda') ? 'esquerda' : 'direita'} ${rumo}${semMovimento() ? ' sem-movimento' : ''}`
    ilha.className = `${forma}${aberta ? ' aberta' : ''}${semMovimento() ? ' sem-movimento' : ''} ${rumo}`
    ilha.style.left = `${area.x}px`
    ilha.style.width = `${area.w}px`
    ilha.style.height = `${area.h}px`
    poeOrelhas(forma, area, aberta)

    // o conteúdo novo, centrado e já no tamanho final
    const conteudo = el('div', 'conteudo')
    conteudo.style.width = `${area.w}px`
    conteudo.style.height = `${area.h}px`
    conteudo.style.marginLeft = `${-area.w / 2}px`
    conteudo.appendChild(faixa(cena, geo, aberta))
    if (cena.vista === 'aviso' && cena.aviso) conteudo.appendChild(aviso(cena))
    if (aberta) {
      const corpo = aberto(cena)
      const alta = geo.ilha ? geo.ilha.h : geo.notch ? geo.notch.h : 24
      conteudo.appendChild(cabecalho())
      corpo.style.height = `${Math.max(0, area.h - alta - CABECALHO)}px`
      conteudo.appendChild(corpo)
    }

    const trocou = vistaAntes !== null && vistaAntes !== cena.vista
    vistaAntes = cena.vista
    const velhos = Array.from(ilha.querySelectorAll(':scope > .conteudo'))
    if (trocou && !semMovimento()) {
      // o velho sai (160 ms) e o novo entra depois que a ilha começou a crescer
      for (const v of velhos) {
        v.classList.remove('entra')
        v.classList.add('sai')
        v.setAttribute('aria-hidden', 'true')
        v.inert = true
        setTimeout(() => v.remove(), 200)
      }
      conteudo.classList.add('entra')
    } else {
      for (const v of velhos) v.remove()
    }
    if (camada.parentNode !== ilha) ilha.appendChild(camada)
    ilha.insertBefore(conteudo, camada)
    poeAtores(conteudo, area.w, cena.movimento)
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
      vivo.toca('global', gesto, true)
    },
  }
})()
