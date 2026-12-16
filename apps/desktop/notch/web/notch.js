// A página do notch: só o braço direito. Desenha a cena que o ajudante manda e devolve o
// que a pessoa fez pela ponte do WKWebView. Sem rede, sem armazenamento, sem segredo. Texto de gente
// entra por textContent, nunca como HTML.
//
// Os elementos nascem uma vez e só mudam de classe, posição e texto: o campo de texto não perde o
// foco nem o que foi digitado quando uma cena nova chega.
;(() => {
  const raiz = document.getElementById('ilha')
  let cena = null
  let geo = null
  let relogio = null

  const el = (tag, cls, texto) => {
    const e = document.createElement(tag)
    if (cls) e.className = cls
    if (texto !== undefined) e.textContent = texto
    return e
  }
  // no Mac, o WKWebView do ajudante; no Windows, a janela do app
  const manda = (msg) => {
    const p = window.webkit?.messageHandlers?.acao
    if (p) p.postMessage(msg)
    else window.brotoNotchPonte?.manda(msg)
  }
  const semMovimento = () => !cena || cena.movimento.tipo === 'parado' || cena.reduz === true
  const texto = (e, t) => {
    if (e.textContent !== t) e.textContent = t
  }
  const attr = (e, k, v) => {
    if (v === null || v === undefined) {
      if (e.hasAttribute(k)) e.removeAttribute(k)
    } else if (e.getAttribute(k) !== v) e.setAttribute(k, v)
  }
  const comArtigo = (nome) => (nome === 'Seiva' ? 'a Seiva' : nome)

  // A mesma regra "parece segredo" do app (packages/tipos, segredo.ts), só para avisar antes de
  // enviar. Quem decide é o app, que confere de novo.
  const SEGREDOS = [
    /\bsk-ant-[A-Za-z0-9_-]{8,}/,
    /\bsk-[A-Za-z0-9_-]{16,}/,
    /\bgh[pousr]_[A-Za-z0-9]{16,}/,
    /\bgithub_pat_[A-Za-z0-9_]{16,}/,
    /\bxox[abprs]-[A-Za-z0-9-]{8,}/,
    /\bAKIA[0-9A-Z]{12,}/,
    /\bAIza[0-9A-Za-z_-]{20,}/,
    /\b(authorization\s*:|bearer\s+[A-Za-z0-9._~+/=-]{8,})/i,
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    /\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}/,
    /\b(senha|password|passwd|token|chave|secret|api[ _-]?key)\s*[:=]\s*\S+/i,
    /\b(minha senha|a senha|my password|the password)\s+(é|e|eh|is)\s+\S+/i,
  ]
  function pareceSegredo(t) {
    if (SEGREDOS.some((r) => r.test(t))) return true
    for (const m of t.matchAll(/\d[\d -]{11,}\d/g)) {
      const d = m[0].replace(/[ -]/g, '')
      if (d.length < 13 || d.length > 19) continue
      let soma = 0
      let dobra = false
      for (let i = d.length - 1; i >= 0; i--) {
        let n = d.charCodeAt(i) - 48
        if (dobra) {
          n *= 2
          if (n > 9) n -= 9
        }
        soma += n
        dobra = !dobra
      }
      if (soma % 10 === 0) return true
    }
    for (const m of t.matchAll(/[A-Za-z0-9_+/=-]{32,}/g)) {
      const p = m[0]
      if (/^(ag|ok|ex)_/.test(p)) continue
      const classes =
        Number(/[A-Z]/.test(p)) + Number(/[a-z]/.test(p)) + Number(/\d/.test(p)) + Number(/[_+/=-]/.test(p))
      if (classes >= 3) return true
    }
    return false
  }

  // ---- ícones de traço, desenhados aqui (nada de arquivo de fora) ----
  const SVG = 'http://www.w3.org/2000/svg'
  function icone(formas, tam = 15, cheio = false) {
    const s = document.createElementNS(SVG, 'svg')
    s.setAttribute('viewBox', '0 0 24 24')
    s.setAttribute('width', String(tam))
    s.setAttribute('height', String(tam))
    s.setAttribute('aria-hidden', 'true')
    s.setAttribute('fill', cheio ? 'currentColor' : 'none')
    if (!cheio) {
      s.setAttribute('stroke', 'currentColor')
      s.setAttribute('stroke-width', '2')
      s.setAttribute('stroke-linecap', 'round')
      s.setAttribute('stroke-linejoin', 'round')
    }
    for (const d of formas) {
      const p = document.createElementNS(SVG, 'path')
      p.setAttribute('d', d)
      s.appendChild(p)
    }
    return s
  }
  const CAIXA = ['M4 13l2.5-7h11L20 13v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z', 'M4 13h4.5l1 2h5l1-2H20']
  const BALAO = [
    'M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.6 3.7A.9.9 0 0 1 4 19V5.5z',
  ]
  const SOBE = ['M6 15l6-6 6 6']
  const ENVIA = ['M12 19V5M6 11l6-6 6 6']

  function broto(cor, tam, papel) {
    const b = document.createElement('broto-pet')
    b.setAttribute('color', cor || 'ouro')
    b.setAttribute('size', String(tam))
    b.setAttribute('state', 'idle')
    b.setAttribute('semente', `notch-${papel}`)
    b.dataset.papel = papel
    return b
  }

  // ---- a ilha: nasce uma vez ----
  const recorte = el('div', 'recorte')
  raiz.appendChild(recorte)

  // o braço direito: um ator só, que viaja da orelha do notch para o cartão
  const seiva = el('div', 'seiva')
  const brilho = el('div', 'brilho')
  const botaoSeiva = el('button', 'botaoSeiva')
  botaoSeiva.type = 'button'
  const petSeiva = broto('ouro', 96, 'braco')
  botaoSeiva.appendChild(petSeiva)
  const selo = el('span', 'selo')
  seiva.append(brilho, botaoSeiva, selo)
  recorte.appendChild(seiva)

  const conta = el('span', 'conta')
  recorte.appendChild(conta)

  const aviso = el('div', 'aviso')
  const avisoNome = el('span', 'avisoNome')
  const avisoTexto = el('span', 'avisoTexto')
  aviso.append(avisoNome, avisoTexto)
  recorte.appendChild(aviso)

  // a faixa do aberto: as duas abas à esquerda do notch, "trabalhando" e fechar à direita
  const topo = el('div', 'topo')
  const abas = el('div', 'abas')
  const abaPede = el('button', 'aba')
  abaPede.type = 'button'
  abaPede.setAttribute('aria-label', 'Pede você')
  abaPede.appendChild(icone(CAIXA))
  const abaConversa = el('button', 'aba')
  abaConversa.type = 'button'
  abaConversa.appendChild(icone(BALAO, 15, true))
  abas.append(abaPede, abaConversa)
  const direita = el('div', 'topoDireita')
  const trabalhando = el('span', 'trabalhando')
  const fecha = el('button', 'fecha')
  fecha.type = 'button'
  fecha.setAttribute('aria-label', 'Fechar')
  fecha.appendChild(icone(SOBE, 14))
  direita.append(trabalhando, fecha)
  topo.append(abas, direita)
  recorte.appendChild(topo)

  // sem notch (Windows), não há faixa em cima: as abas e o fechar ficam embaixo do braço direito
  const comandos = el('div', 'comandos')
  const abaPede2 = abaPede.cloneNode(true)
  const abaConversa2 = abaConversa.cloneNode(true)
  const fecha2 = fecha.cloneNode(true)
  comandos.append(abaPede2, abaConversa2, fecha2)
  recorte.appendChild(comandos)

  // a aba "pede você": o pedido da vez, a fila de quem pede e o "tudo em dia"
  const vistaPede = el('div', 'vista')
  const cartaoPede = el('div', 'cartao')
  const atual = el('div', 'atual')
  const linhaQuem = el('div', 'quem')
  const petQuem = broto('gris', 20, 'quem')
  const nomeQuem = el('span', 'nomeQuem')
  const tipoQuem = el('span', 'tipoQuem')
  const posicao = el('span', 'posicao')
  linhaQuem.append(petQuem, nomeQuem, tipoQuem, posicao)
  const titulo = el('div', 'titulo')
  const resultado = el('div', 'resultado')
  const botoes = el('div', 'botoes')
  atual.append(linhaQuem, titulo, resultado, botoes)
  const vazio = el('div', 'vazio')
  vazio.append(el('div', 'tudoEmDia', 'Tudo em dia.'))
  const subVazio = el('div', 'subVazio')
  vazio.appendChild(subVazio)
  cartaoPede.append(atual, vazio)
  const fila = el('div', 'fila')
  vistaPede.append(cartaoPede, fila)
  recorte.appendChild(vistaPede)

  // a aba da conversa: as falas desta sessão e o campo
  const vistaConversa = el('div', 'vista')
  const cartaoConversa = el('div', 'cartao conversa')
  const falas = el('div', 'falas')
  cartaoConversa.appendChild(falas)
  vistaConversa.appendChild(cartaoConversa)
  recorte.appendChild(vistaConversa)

  // o campo de texto: o mesmo texto nos dois lugares (o "tudo em dia" e a conversa)
  let digitado = ''
  const campos = []
  function campo(id, rotulo) {
    const f = el('form', 'campo')
    const l = el('label', 'soLeitor', rotulo)
    l.htmlFor = id
    const i = el('input')
    i.id = id
    i.type = 'text'
    i.autocomplete = 'off'
    i.spellcheck = false
    i.maxLength = 1000
    const b = el('button', 'envia')
    b.type = 'submit'
    b.appendChild(icone(ENVIA, 16))
    const nota = el('div', 'nota')
    f.append(l, i, b, nota)
    i.addEventListener('pointerdown', () => manda({ tipo: 'foco', sim: true }))
    i.addEventListener('focus', () => manda({ tipo: 'foco', sim: true }))
    i.addEventListener('blur', () => {
      // trocar de um campo para o outro não larga o teclado
      requestAnimationFrame(() => {
        if (!campos.some((c) => c.input === document.activeElement)) manda({ tipo: 'foco', sim: false })
      })
    })
    i.addEventListener('input', () => {
      digitado = i.value
      for (const c of campos) if (c.input !== i) c.input.value = digitado
      avisaTexto()
      atualizaCampos()
    })
    f.addEventListener('submit', (e) => {
      e.preventDefault()
      const t = digitado.trim()
      if (!t || pareceSegredo(t) || cena?.falando || !cena?.braco) return
      manda({ tipo: 'falar', texto: t })
      digitado = ''
      for (const c of campos) c.input.value = ''
      avisaTexto()
      atualizaCampos()
    })
    const c = { form: f, input: i, botao: b, nota }
    campos.push(c)
    return c
  }
  // com texto escrito, o notch não recolhe quando o mouse sai (o texto se perderia); vazio, recolhe
  let temTexto = false
  function avisaTexto() {
    const tem = digitado.trim() !== ''
    if (tem === temTexto) return
    temTexto = tem
    manda({ tipo: 'texto', tem })
  }
  const campoVazio = campo('pedirVazio', 'Pedir algo para o braço direito')
  const campoConversa = campo('pedirConversa', 'Mensagem para o braço direito')
  vazio.appendChild(campoVazio.form)
  cartaoConversa.appendChild(campoConversa.form)

  function atualizaCampos() {
    const nome = cena?.braco?.nome || 'Seiva'
    const segredo = pareceSegredo(digitado)
    const ocupado = !!cena?.falando
    for (const c of campos) {
      attr(c.input, 'placeholder', `Pedir algo para ${comArtigo(nome)}`)
      c.input.disabled = ocupado || !cena?.braco
      c.botao.disabled = ocupado || !digitado.trim() || segredo || !cena?.braco
      attr(c.botao, 'aria-label', `Enviar para ${comArtigo(nome)}`)
      c.form.classList.toggle('segredo', segredo)
      texto(
        c.nota,
        segredo
          ? 'Isso parece uma senha ou chave e não vai ser enviado.'
          : 'Não digite senhas nem chaves aqui. Segredos ficam no cofre.',
      )
    }
  }

  // ---- o pedido da vez ----
  let atualId = null
  let comemorandoAte = 0
  const ROTULO_TIPO = { aprovacao: 'pede aprovação', pergunta: 'pergunta', abrir: 'pede revisão' }
  const SELO = { aprovacao: '!', pergunta: '?', abrir: '✓' }
  const RESULTADO = { mudou: 'O pedido mudou. Confira de novo.', erro: 'Não deu daqui; abrindo no app.' }

  function pilula(a) {
    const b = el('button', `pilula${a.principal ? ' principal' : ''}`)
    b.type = 'button'
    b.appendChild(el('span', '', a.rotulo))
    if (a.tecla) b.appendChild(el('span', 'tecla', a.tecla))
    b.disabled = !!a.desligado
    b.onclick = a.faz
    return b
  }

  // as ações de cada pedido, com as teclas que valem com o painel em foco
  function acoesDe(p) {
    const tipo = p.tipo || 'aprovacao'
    const abre = {
      rotulo: 'Abrir no app',
      tecla: '↵',
      principal: true,
      faz: () => manda({ tipo: 'abrir', id: p.id }),
    }
    const recusa = {
      rotulo: 'Recusar',
      tecla: 'N',
      faz: () => manda({ tipo: 'recusar', id: p.id }),
      desligado: !p.podeDecidir,
    }
    if (tipo === 'pergunta')
      return (p.opcoes || []).map((o, k) => ({
        rotulo: o,
        tecla: String(k + 1),
        faz: () => manda({ tipo: 'responder', id: p.id, opcao: k }),
        desligado: !p.podeDecidir,
      }))
    if (tipo === 'abrir') return [abre]
    if (!p.podePermitir) return [abre, recusa]
    return [
      recusa,
      {
        rotulo: 'Aprovar',
        tecla: 'Y',
        principal: true,
        faz: () => manda({ tipo: 'permitir', id: p.id }),
        desligado: !p.podeDecidir,
      },
    ]
  }

  function pedidoDaVez() {
    const lista = cena?.pedidos || []
    return lista.find((p) => p.id === atualId) || lista[0] || null
  }

  let assinaturaPedido = ''
  function desenhaPedidos() {
    const lista = cena.pedidos || []
    const p = pedidoDaVez()
    atualId = p ? p.id : null
    vazio.hidden = !!p
    atual.hidden = !p
    cartaoPede.classList.toggle('comFila', lista.length > 0)
    fila.hidden = lista.length === 0
    texto(
      subVazio,
      `Nada esperando por você. Quer pedir algo para ${comArtigo(cena.braco?.nome || 'Seiva')}?`,
    )
    cartaoPede.dataset.tipo = p ? p.tipo || 'aprovacao' : 'vazio'
    if (p) {
      attr(petQuem, 'color', p.cor || 'gris')
      texto(nomeQuem, p.agente)
      texto(tipoQuem, ROTULO_TIPO[p.tipo || 'aprovacao'])
      texto(posicao, lista.length > 1 ? `${lista.indexOf(p) + 1} de ${lista.length}` : '')
      texto(titulo, p.texto)
      titulo.title = p.texto
      const r = cena.resultado && cena.resultado.id === p.id ? RESULTADO[cena.resultado.resultado] || '' : ''
      texto(resultado, r)
      resultado.hidden = !r
      // os botões só são refeitos quando o pedido ou o que dá para fazer muda
      const assinatura = JSON.stringify([p.id, p.tipo, p.opcoes, p.podePermitir, p.podeDecidir])
      if (assinatura !== assinaturaPedido) {
        assinaturaPedido = assinatura
        botoes.replaceChildren(...acoesDe(p).map(pilula))
      }
    } else assinaturaPedido = ''
    // a fila: um Broto pequeno por pedido, na cor de quem pede; o da vez aceso
    const visiveis = lista.slice(0, 7)
    const chaves = visiveis.map((x) => x.id).join('|')
    if (fila.dataset.chaves !== chaves) {
      fila.dataset.chaves = chaves
      fila.replaceChildren(
        ...visiveis.map((x) => {
          const b = el('button', 'mini')
          b.type = 'button'
          b.dataset.id = x.id
          b.setAttribute('aria-label', `${x.agente}: ${x.texto}`)
          b.appendChild(broto(x.cor || 'gris', 26, `fila-${x.agente}`))
          b.onclick = () => {
            atualId = x.id
            desenha()
          }
          return b
        }),
      )
    }
    for (const b of fila.children) b.classList.toggle('on', b.dataset.id === atualId)
  }

  // ---- a conversa ----
  function desenhaConversa() {
    const lista = cena.conversa || []
    const nome = cena.braco?.nome || 'Seiva'
    const chave = JSON.stringify([lista, cena.falando, cena.falha, nome])
    if (falas.dataset.chave === chave) return
    falas.dataset.chave = chave
    const linhas = []
    if (!lista.length && !cena.falando)
      linhas.push(el('div', 'fala dela', `Oi. Aqui é ${comArtigo(nome)}. Do que você precisa?`))
    for (const f of lista) linhas.push(el('div', `fala ${f.eu ? 'minha' : 'dela'}`, f.texto))
    if (cena.falando) {
      const d = el('div', 'fala dela pensando')
      d.setAttribute('aria-label', `${nome} está respondendo`)
      d.append(el('span'), el('span'), el('span'))
      linhas.push(d)
    }
    if (cena.falha === 'recusada')
      linhas.push(el('div', 'avisoFala', 'Isso parecia uma senha ou chave e não foi enviado.'))
    if (cena.falha === 'erro') {
      const d = el('div', 'avisoFala')
      d.append(el('span', '', 'Não deu para enviar daqui. '))
      const b = el('button', 'link', 'Abrir no app')
      b.type = 'button'
      b.onclick = () => manda({ tipo: 'abrir', id: null })
      d.appendChild(b)
      linhas.push(d)
    }
    falas.replaceChildren(...linhas)
    falas.scrollTop = falas.scrollHeight
  }

  // ---- movimento: poucos quadros por segundo congelam o Broto num instante que avança ----
  let movimentoAntes = ''
  function ritmo(mov) {
    const chave = JSON.stringify(mov)
    if (chave === movimentoAntes && raiz.querySelectorAll('broto-pet:not([data-visto])').length === 0) return
    movimentoAntes = chave
    for (const b of raiz.querySelectorAll('broto-pet')) {
      b.dataset.visto = '1'
      if (mov.tipo === 'cheio') attr(b, 'frozen', null)
      else if (!b.hasAttribute('frozen')) b.setAttribute('frozen', '0')
    }
    if (relogio) {
      clearInterval(relogio)
      relogio = null
    }
    if (mov.tipo !== 'quadros') return
    const inicio = performance.now()
    relogio = setInterval(
      () => {
        const t = ((performance.now() - inicio) / 1000).toFixed(2)
        for (const b of raiz.querySelectorAll('broto-pet')) b.setAttribute('frozen', t)
      },
      Math.max(50, Math.round(1000 / (mov.fps || 4))),
    )
  }

  // ---- o olhar segue o mouse (a pessoa pode desligar) ----
  const ALCANCE_PT = 320
  let mouse = null
  let repouso = false
  function olha() {
    const livre = repouso || !mouse || cena?.prefs?.olhosSeguem === false || cena?.vista === 'recolhido'
    for (const b of raiz.querySelectorAll('broto-pet')) {
      if (livre) {
        attr(b, 'look', null)
        continue
      }
      const r = b.getBoundingClientRect()
      const lim = (v) => Math.max(-1, Math.min(1, v))
      const x = lim((mouse.x - (r.left + r.width / 2)) / ALCANCE_PT)
      const y = lim((mouse.y - (r.top + r.height / 2)) / ALCANCE_PT)
      attr(b, 'look', `${x.toFixed(2)},${y.toFixed(2)}`)
    }
  }
  document.addEventListener('mousemove', (e) => {
    mouse = { x: e.clientX, y: e.clientY }
    olha()
  })

  // ---- teclado: só chega aqui com o painel em foco ----
  document.addEventListener('keydown', (e) => {
    if (cena?.vista !== 'aberto') return
    if (e.key === 'Escape') {
      e.preventDefault()
      manda({ tipo: 'fechar' })
      return
    }
    if (e.target instanceof HTMLInputElement || cena.aba === 'conversa') return
    const p = pedidoDaVez()
    if (!p) return
    const tecla = e.key === 'Enter' ? '↵' : e.key.toUpperCase()
    const a = acoesDe(p).find((x) => x.tecla === tecla && !x.desligado)
    if (a) {
      e.preventDefault()
      a.faz()
    }
  })

  // ---- gestos: só do catálogo do mascote, e a pessoa escolhe quantos ----
  const GESTO_DO_AVISO = { pedido: 'percebe-alerta', entrega: 'orgulhoso', falha: 'murcha' }
  // com movimento reduzido só ficam os gestos de olhar
  const CALMOS = new Set(['percebe-alerta', 'espera-resposta', 'varre-sala', 'piscada-dupla'])
  function gesto(b, nome, deAviso) {
    const nivel = cena?.prefs?.reacoes || 'todas'
    if (repouso || nivel === 'nenhuma' || (nivel === 'poucas' && !deAviso)) return
    if ((semMovimento() || cena?.reduz) && !CALMOS.has(nome)) return
    if (typeof b.reage === 'function') b.reage(nome)
  }
  let avisoVisto = ''
  function gestosDaCena(abriu) {
    const a = cena.aviso
    const chave = a ? `${a.reacao}|${a.texto}` : ''
    if (cena.vista === 'aviso' && a && chave !== avisoVisto) gesto(petSeiva, GESTO_DO_AVISO[a.reacao], true)
    avisoVisto = chave
    if (!abriu) return
    // abriu: sem nada pedindo, ele olha a sala; com pedido, quem pede espera a resposta
    if (!(cena.pedidos || []).length) gesto(petSeiva, 'varre-sala')
    else gesto(petQuem, 'espera-resposta', true)
  }
  // um clique no corpo: piscada dupla; três seguidos: bravo
  let cliques = []
  // a ilha fechada abre com um clique, sem esperar o mouse parar em cima
  raiz.addEventListener('click', (e) => {
    if (cena && cena.vista !== 'aberto' && !(e.target instanceof HTMLInputElement))
      manda({ tipo: 'abreNotch' })
  })
  botaoSeiva.addEventListener('click', () => {
    const t = Date.now()
    cliques = [...cliques.filter((x) => t - x < 1700), t]
    if (cliques.length >= 3) {
      cliques = []
      gesto(petSeiva, 'bravo')
    } else if (cliques.length === 1) gesto(petSeiva, 'piscada-dupla')
  })

  for (const b of [abaPede, abaPede2]) b.onclick = () => manda({ tipo: 'aba', aba: 'pede' })
  for (const b of [abaConversa, abaConversa2]) b.onclick = () => manda({ tipo: 'aba', aba: 'conversa' })
  for (const b of [fecha, fecha2]) b.onclick = () => manda({ tipo: 'fechar' })

  // sem notch, quem diz que o mouse entrou na ilha é a página (no Mac, o ajudante mede sozinho)
  raiz.addEventListener('mouseenter', () => {
    if (geo?.solta) manda({ tipo: 'mouse', dentro: true })
  })
  raiz.addEventListener('mouseleave', () => {
    if (geo?.solta) manda({ tipo: 'mouse', dentro: false })
  })

  // ---- a cena ----
  let vistaAntes = null
  let pedidosAntes = new Set()
  let areaAntes = 0

  function desenha() {
    if (!cena || !geo) return
    const { area } = geo
    const temNotch = !!geo.temNotch
    const vista = cena.vista
    const aberta = vista === 'aberto'
    const solta = !!geo.solta
    // flutuando, não há faixa de notch: o conteúdo começa logo no topo da ilha
    const faixa = solta ? 6 : geo.ilha ? geo.ilha.h : 32
    const naConversa = cena.aba === 'conversa'
    const lista = cena.pedidos || []
    const nome = cena.braco?.nome || 'Seiva'

    // comemora quando um pedido decidido daqui sai da lista
    const agora = new Set(lista.map((p) => p.id))
    const r = cena.resultado
    if (r?.resultado === 'feita' && pedidosAntes.has(r.id) && !agora.has(r.id))
      comemorandoAte = Date.now() + 1400
    pedidosAntes = agora
    const feliz = Date.now() < comemorandoAte

    // crescer é com mola; encolher, direto e mais rápido
    const tamanho = area.w * area.h
    const rumo = tamanho >= areaAntes ? 'cresce' : 'encolhe'
    areaAntes = tamanho
    const forma = temNotch ? 'comNotch' : vista === 'recolhido' ? 'pilula' : 'solta'
    raiz.className = `${forma} ${vista} ${rumo}${solta ? ' flutua' : ''}${semMovimento() ? ' semMovimento' : ''}`
    raiz.style.top = `${solta ? area.y : 0}px`
    raiz.style.left = `${area.x}px`
    raiz.style.width = `${area.w}px`
    raiz.style.height = `${area.h}px`
    raiz.style.setProperty('--faixa', `${faixa}px`)

    // o braço direito: na orelha esquerda, abaixo do notch no aviso, no cartão quando abre
    let x
    let y
    let lado
    if (aberta) {
      const cartao = area.h - faixa - 4 - 10
      x = 44
      y = faixa + 4 + Math.max(0, (cartao - 96) / 2)
      lado = 96
    } else if (vista === 'aviso') {
      lado = 34
      x = 16
      y = faixa + (area.h - faixa - lado) / 2
    } else {
      const alto = solta ? area.h : faixa
      lado = Math.max(14, Math.min(24, alto - 8))
      x = temNotch ? 12 : solta ? 10 : 8
      y = (alto - lado) / 2
    }
    seiva.style.transform = `translate(${x}px, ${y}px) scale(${lado / 96})`
    const p = pedidoDaVez()
    const tipo = p ? p.tipo || 'aprovacao' : ''
    const atento = aberta && !naConversa && !!p
    attr(petSeiva, 'color', cena.braco?.cor || 'ouro')
    attr(petSeiva, 'state', feliz ? 'respondeu' : 'idle')
    attr(petSeiva, 'expression', feliz ? 'heureux' : atento ? 'attentif' : 'neutre')
    botaoSeiva.setAttribute('aria-label', aberta ? nome : `Abrir o notch de ${nome}`)
    seiva.dataset.tom = feliz ? 'feliz' : atento ? tipo : 'calmo'
    selo.hidden = !atento || feliz
    texto(selo, p ? SELO[tipo] : '')
    selo.dataset.tipo = tipo

    // recolhido: o número do "pede você" na orelha direita
    conta.hidden = !(vista === 'recolhido' && cena.pedeVoce > 0)
    texto(conta, String(cena.pedeVoce || 0))
    conta.setAttribute('aria-label', cena.pedeVoce === 1 ? '1 pede você' : `${cena.pedeVoce} pedem você`)

    // aviso: só o braço direito fala, logo abaixo do notch
    aviso.hidden = !(vista === 'aviso' && cena.aviso)
    if (cena.aviso) {
      texto(avisoNome, nome)
      texto(avisoTexto, cena.aviso.texto)
      avisoTexto.title = cena.aviso.texto
      aviso.dataset.reacao = cena.aviso.reacao
    }

    // aberto: abas, "trabalhando" e as duas vistas
    for (const b of [abaPede, abaPede2]) b.classList.toggle('on', !naConversa)
    for (const b of [abaConversa, abaConversa2]) b.classList.toggle('on', naConversa)
    abaConversa2.setAttribute('aria-label', `Conversa com ${comArtigo(nome)}`)
    comandos.inert = !(aberta && solta)
    abaPede.setAttribute('aria-pressed', String(!naConversa))
    abaConversa.setAttribute('aria-pressed', String(naConversa))
    abaConversa.setAttribute('aria-label', `Conversa com ${comArtigo(nome)}`)
    const n = cena.braco?.trabalhando || 0
    texto(trabalhando, n ? `${n} trabalhando` : '')
    vistaPede.classList.toggle('on', aberta && !naConversa)
    vistaConversa.classList.toggle('on', aberta && naConversa)
    vistaPede.inert = !(aberta && !naConversa)
    vistaConversa.inert = !(aberta && naConversa)
    topo.inert = !aberta

    desenhaPedidos()
    desenhaConversa()
    // recolhido: o texto digitado não fica para depois
    if (vista === 'recolhido' && vistaAntes !== 'recolhido') {
      digitado = ''
      temTexto = false
      for (const c of campos) {
        c.input.value = ''
        c.input.blur()
      }
    }
    atualizaCampos()
    // o elemento pode ter acabado de mudar: o gesto vem no quadro seguinte
    const abriu = aberta && vistaAntes !== 'aberto'
    requestAnimationFrame(() => gestosDaCena(abriu))
    vistaAntes = vista
    ritmo(cena.movimento)
    olha()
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
      mouse = { x, y }
      olha()
    },
    // tela em repouso ou bloqueada: o Broto para
    repouso(r) {
      repouso = !!r
      if (repouso) for (const b of raiz.querySelectorAll('broto-pet')) b.setAttribute('frozen', '0')
      else if (cena) {
        movimentoAntes = ''
        ritmo(cena.movimento)
      }
    },
    // um gesto do catálogo do mascote no braço direito (o app pode pedir)
    reage(gesto) {
      if (typeof petSeiva.reage === 'function' && cena?.prefs?.reacoes !== 'nenhuma') petSeiva.reage(gesto)
    },
  }
})()
