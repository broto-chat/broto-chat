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
  const MIC = ['M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z', 'M5 11a7 7 0 0 0 14 0', 'M12 18v3']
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

  // gravando uma reunião: o ponto e as barrinhas na orelha esquerda, o tempo na direita
  const rec = el('div', 'rec')
  rec.setAttribute('aria-hidden', 'true')
  const recPonto = el('span', 'recPonto')
  const recBarras = el('span', 'barras')
  for (let i = 0; i < 4; i++) recBarras.appendChild(el('span'))
  rec.append(recPonto, recBarras)
  recorte.appendChild(rec)
  const tempoRec = el('span', 'tempoRec')
  recorte.appendChild(tempoRec)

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
  const abaReuniao = el('button', 'aba')
  abaReuniao.type = 'button'
  abaReuniao.setAttribute('aria-label', 'Reunião')
  abaReuniao.appendChild(icone(MIC))
  abas.append(abaPede, abaConversa, abaReuniao)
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
  const abaReuniao2 = abaReuniao.cloneNode(true)
  const fecha2 = fecha.cloneNode(true)
  comandos.append(abaPede2, abaConversa2, abaReuniao2, fecha2)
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

  // a aba da conversa: as falas desta sessão
  const vistaConversa = el('div', 'vista')
  const cartaoConversa = el('div', 'cartao conversa')
  const falas = el('div', 'falas')
  cartaoConversa.appendChild(falas)
  vistaConversa.appendChild(cartaoConversa)
  recorte.appendChild(vistaConversa)

  // a aba da reunião: gravando (tempo, som, as últimas falas), o convite para gravar, ou gravar uma nova
  const vistaReuniao = el('div', 'vista')
  const cartaoReuniao = el('div', 'cartao reuniao')
  const reuniaoCorpo = el('div', 'reuniaoCorpo')
  const reuniaoCabeca = el('div', 'reuniaoCabeca')
  const reuniaoPonto = el('span', 'recPonto')
  const reuniaoEstado = el('span', 'reuniaoEstado')
  const reuniaoTempo = el('span', 'reuniaoTempo')
  reuniaoCabeca.append(reuniaoPonto, reuniaoEstado, reuniaoTempo)
  const reuniaoTitulo = el('div', 'reuniaoTitulo')
  const ondas = el('div', 'barras grandes')
  ondas.setAttribute('aria-hidden', 'true')
  for (let i = 0; i < 14; i++) ondas.appendChild(el('span'))
  const reuniaoFalas = el('div', 'reuniaoFalas')
  reuniaoFalas.setAttribute('aria-live', 'polite')
  const reuniaoNota = el('div', 'reuniaoNota')
  const reuniaoBotoes = el('div', 'botoes')
  reuniaoCorpo.append(reuniaoCabeca, reuniaoTitulo, ondas, reuniaoFalas, reuniaoNota, reuniaoBotoes)
  cartaoReuniao.appendChild(reuniaoCorpo)
  vistaReuniao.appendChild(cartaoReuniao)
  recorte.appendChild(vistaReuniao)

  // o campo de pedir: um só, embaixo das duas abas, sempre à mão com o notch aberto
  const campo = el('form', 'campo')
  const rotuloCampo = el('label', 'soLeitor', 'Pedir algo para o braço direito')
  rotuloCampo.htmlFor = 'pedir'
  const entrada = el('input')
  entrada.id = 'pedir'
  entrada.type = 'text'
  entrada.autocomplete = 'off'
  entrada.spellcheck = false
  entrada.maxLength = 1000
  const envia = el('button', 'envia')
  envia.type = 'submit'
  envia.appendChild(icone(ENVIA, 16))
  const nota = el('div', 'nota')
  campo.append(rotuloCampo, entrada, envia, nota)
  recorte.appendChild(campo)
  entrada.addEventListener('pointerdown', () => manda({ tipo: 'foco', sim: true }))
  entrada.addEventListener('focus', () => manda({ tipo: 'foco', sim: true }))
  entrada.addEventListener('blur', () => manda({ tipo: 'foco', sim: false }))
  entrada.addEventListener('input', () => {
    avisaTexto()
    atualizaCampo()
  })
  campo.addEventListener('submit', (e) => {
    e.preventDefault()
    const t = entrada.value.trim()
    if (!t || pareceSegredo(t) || cena?.falando || !cena?.braco) return
    manda({ tipo: 'falar', texto: t })
    entrada.value = ''
    avisaTexto()
    atualizaCampo()
  })
  // com texto escrito, o notch não recolhe quando o mouse sai (o texto se perderia); vazio, recolhe
  let temTexto = false
  function avisaTexto() {
    const tem = entrada.value.trim() !== ''
    if (tem === temTexto) return
    temTexto = tem
    manda({ tipo: 'texto', tem })
  }
  function atualizaCampo() {
    const nome = cena?.braco?.nome || 'Seiva'
    const digitado = entrada.value
    const segredo = pareceSegredo(digitado)
    const ocupado = !!cena?.falando
    attr(entrada, 'placeholder', `Pedir algo para ${comArtigo(nome)}`)
    entrada.disabled = ocupado || !cena?.braco
    envia.disabled = ocupado || !digitado.trim() || segredo || !cena?.braco
    attr(envia, 'aria-label', `Enviar para ${comArtigo(nome)}`)
    campo.classList.toggle('segredo', segredo)
    texto(
      nota,
      segredo
        ? 'Isso parece uma senha ou chave e não vai ser enviado.'
        : 'Não digite senhas nem chaves aqui. Segredos ficam no cofre.',
    )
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
  // botão direito na ilha fechada tira o notch; ele volta em Ajustes › Este computador
  raiz.addEventListener('contextmenu', (e) => {
    e.preventDefault()
    if (cena && cena.vista !== 'aberto') manda({ tipo: 'esconder' })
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
  for (const b of [abaReuniao, abaReuniao2]) b.onclick = () => manda({ tipo: 'aba', aba: 'reuniao' })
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

  /** m:ss (ou h:mm:ss) de segundos */
  const tempoDe = (s) => {
    const h = Math.floor(s / 3600)
    const m = Math.floor((s % 3600) / 60)
    const ss = String(s % 60).padStart(2, '0')
    return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
  }
  // cada barra tem a sua altura em relação ao volume; a de agora vem do app (0 a 10)
  const PESOS = [0.5, 0.8, 1, 0.7, 0.45, 0.9, 0.6, 1, 0.75, 0.5, 0.85, 0.65, 0.95, 0.55]
  function barras(caixa, nivel) {
    const n = Math.max(0, Math.min(10, nivel || 0)) / 10
    caixa.childNodes.forEach((b, i) => {
      const peso = PESOS[(i + Math.floor(Date.now() / 300)) % PESOS.length]
      b.style.setProperty('--altura', String(Math.max(0.15, Math.min(1, n * peso * 1.6))))
    })
  }
  const ESTADO_REUNIAO = { gravando: 'Gravando', terminando: 'Terminando', escrevendo: 'Escrevendo as notas' }
  let assinaturaReuniao = ''
  function desenhaReuniao() {
    const r = cena.reuniao
    const c = cena.convite
    const modo = r ? 'gravando' : c ? 'convite' : 'nova'
    cartaoReuniao.dataset.modo = r ? r.estado : modo
    reuniaoCabeca.hidden = false
    reuniaoPonto.hidden = !r
    ondas.hidden = !r || r.estado !== 'gravando'
    reuniaoFalas.hidden = !r || !r.falas.length
    if (r) {
      texto(reuniaoEstado, ESTADO_REUNIAO[r.estado] || '')
      texto(reuniaoTempo, tempoDe(r.decorrido))
      texto(reuniaoTitulo, r.titulo)
      barras(ondas, r.nivel)
      texto(
        reuniaoNota,
        c?.motivo === 'fim'
          ? 'A chamada parece ter acabado. Paro de gravar em 30 s.'
          : r.estado === 'gravando' && !r.chamada
            ? 'Sem o som da chamada: só a sua voz entra.'
            : '',
      )
    } else if (c) {
      texto(reuniaoEstado, c.motivo === 'agenda' ? 'Na sua agenda' : 'Chamada identificada')
      texto(reuniaoTempo, '')
      texto(reuniaoTitulo, c.titulo)
      texto(
        reuniaoNota,
        c.detalhe || (c.motivo === 'chamada' ? 'O microfone está em uso. Quer transcrever?' : ''),
      )
    } else {
      texto(reuniaoEstado, 'Reuniões')
      texto(reuniaoTempo, '')
      texto(reuniaoTitulo, 'Gravar uma reunião')
      texto(reuniaoNota, 'O broto ouve você e o som da chamada, sem robô, e escreve as notas no fim.')
    }
    reuniaoNota.hidden = !reuniaoNota.textContent
    // as falas e os botões só mudam quando o que mostram muda
    const falasAgora = r ? r.falas.map((f) => `${f.eu ? 1 : 0}${f.texto}`).join('|') : ''
    const assinatura = `${modo}|${r?.estado || ''}|${c?.id || ''}|${c?.link || ''}|${c?.app || ''}|${falasAgora}`
    if (assinatura === assinaturaReuniao) return
    assinaturaReuniao = assinatura
    reuniaoFalas.replaceChildren(
      ...(r?.falas || []).map((f) => {
        const p = el('p', f.eu ? 'eu' : 'outros')
        p.append(el('span', 'quemFala', f.eu ? 'Você' : 'Outros'), document.createTextNode(f.texto))
        return p
      }),
    )
    const acoes = r
      ? [
          ...(c?.motivo === 'fim'
            ? [{ rotulo: 'Continuar gravando', faz: () => manda({ tipo: 'dispensar', id: c.id }) }]
            : [{ rotulo: 'Abrir notas', faz: () => manda({ tipo: 'abrirReuniao' }) }]),
          ...(r.estado === 'gravando'
            ? [{ rotulo: 'Terminar', principal: true, faz: () => manda({ tipo: 'terminar' }) }]
            : []),
        ]
      : c
        ? [
            ...(c.app
              ? [{ rotulo: `Não perguntar para ${c.app}`, faz: () => manda({ tipo: 'ignorar', id: c.id }) }]
              : []),
            { rotulo: 'Agora não', faz: () => manda({ tipo: 'dispensar', id: c.id }) },
            ...(c.link
              ? [
                  { rotulo: 'Só gravar', faz: () => manda({ tipo: 'gravar', id: c.id, entrar: false }) },
                  {
                    rotulo: 'Entrar e gravar',
                    principal: true,
                    faz: () => manda({ tipo: 'gravar', id: c.id, entrar: true }),
                  },
                ]
              : [
                  {
                    rotulo: 'Gravar',
                    principal: true,
                    faz: () => manda({ tipo: 'gravar', id: c.id, entrar: false }),
                  },
                ]),
          ]
        : [
            {
              rotulo: 'Gravar reunião',
              principal: true,
              faz: () => manda({ tipo: 'gravar', id: null, entrar: false }),
            },
          ]
    reuniaoBotoes.replaceChildren(...acoes.map(pilula))
  }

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
    const naReuniao = cena.aba === 'reuniao'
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
    const reu = cena.reuniao
    const gravando = !!reu
    raiz.className = `${forma} ${vista} ${rumo}${solta ? ' flutua' : ''}${semMovimento() ? ' semMovimento' : ''}${gravando ? ' gravando' : ''}`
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
    const atento = aberta && !naConversa && !naReuniao && !!p
    attr(petSeiva, 'color', cena.braco?.cor || 'ouro')
    attr(petSeiva, 'state', feliz ? 'respondeu' : 'idle')
    attr(petSeiva, 'expression', feliz ? 'heureux' : atento ? 'attentif' : 'neutre')
    botaoSeiva.setAttribute('aria-label', aberta ? nome : `Abrir o notch de ${nome}`)
    seiva.dataset.tom = feliz ? 'feliz' : atento ? tipo : 'calmo'
    selo.hidden = !atento || feliz
    texto(selo, p ? SELO[tipo] : '')
    selo.dataset.tipo = tipo

    // recolhido gravando: o ponto e as barrinhas no lugar do braço direito, o tempo no do "pede você"
    rec.hidden = !(vista === 'recolhido' && gravando)
    tempoRec.hidden = rec.hidden
    if (reu) {
      rec.dataset.estado = reu.estado
      barras(recBarras, reu.estado === 'gravando' ? reu.nivel : 0)
      texto(tempoRec, reu.estado === 'gravando' ? tempoDe(reu.decorrido) : 'notas…')
      tempoRec.setAttribute(
        'aria-label',
        `${ESTADO_REUNIAO[reu.estado] || ''} ${reu.titulo}, ${tempoDe(reu.decorrido)}`,
      )
    }
    // recolhido: o número do "pede você" na orelha direita
    conta.hidden = !(vista === 'recolhido' && cena.pedeVoce > 0 && !gravando)
    texto(conta, String(cena.pedeVoce || 0))
    conta.setAttribute('aria-label', cena.pedeVoce === 1 ? '1 pede você' : `${cena.pedeVoce} pedem você`)

    // aviso: só o braço direito fala, logo abaixo do notch; o convite para gravar fala por ele
    const c = cena.convite
    aviso.hidden = !(vista === 'aviso' && (cena.aviso || c))
    if (c) {
      texto(
        avisoNome,
        c.motivo === 'agenda'
          ? 'Na sua agenda · passe o mouse para gravar'
          : c.motivo === 'fim'
            ? 'A reunião acabou? · paro em 30 s'
            : 'Chamada identificada · gravar?',
      )
      const t = c.detalhe ? `${c.titulo} · ${c.detalhe}` : c.titulo
      texto(avisoTexto, t)
      avisoTexto.title = t
      aviso.dataset.reacao = 'convite'
    } else if (cena.aviso) {
      texto(avisoNome, nome)
      texto(avisoTexto, cena.aviso.texto)
      avisoTexto.title = cena.aviso.texto
      aviso.dataset.reacao = cena.aviso.reacao
    }

    // aberto: abas, "trabalhando" e as duas vistas
    for (const b of [abaPede, abaPede2]) b.classList.toggle('on', !naConversa && !naReuniao)
    for (const b of [abaConversa, abaConversa2]) b.classList.toggle('on', naConversa)
    for (const b of [abaReuniao, abaReuniao2]) {
      b.classList.toggle('on', naReuniao)
      b.classList.toggle('aoVivo', gravando)
    }
    abaReuniao.setAttribute('aria-pressed', String(naReuniao))
    abaConversa2.setAttribute('aria-label', `Conversa com ${comArtigo(nome)}`)
    comandos.inert = !(aberta && solta)
    abaPede.setAttribute('aria-pressed', String(!naConversa && !naReuniao))
    abaConversa.setAttribute('aria-pressed', String(naConversa))
    abaConversa.setAttribute('aria-label', `Conversa com ${comArtigo(nome)}`)
    const n = cena.braco?.trabalhando || 0
    texto(trabalhando, n ? `${n} trabalhando` : '')
    vistaPede.classList.toggle('on', aberta && !naConversa && !naReuniao)
    vistaConversa.classList.toggle('on', aberta && naConversa)
    vistaReuniao.classList.toggle('on', aberta && naReuniao)
    vistaPede.inert = !(aberta && !naConversa && !naReuniao)
    vistaConversa.inert = !(aberta && naConversa)
    vistaReuniao.inert = !(aberta && naReuniao)
    topo.inert = !aberta
    campo.inert = !aberta

    desenhaPedidos()
    desenhaConversa()
    desenhaReuniao()
    // recolhido: o texto digitado não fica para depois
    if (vista === 'recolhido' && vistaAntes !== 'recolhido') {
      entrada.value = ''
      temTexto = false
      entrada.blur()
    }
    atualizaCampo()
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
