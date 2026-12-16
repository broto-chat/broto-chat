/**
 * O notch no Windows: uma janela sem borda, transparente e sempre na frente, no topo de cada tela
 * escolhida (todas, por padrão), com a mesma página do notch do Mac (`notch-web`). O ajudante (`notchAjudante.ts`) roda
 * dentro do app e fala a mesma ponte; para a `PonteNotch`, ele é só mais um processo.
 *
 * - Fora da ilha, o clique atravessa a janela; dentro dela, a página recebe o mouse.
 * - A janela não pega o foco: só a da ilha aberta, e só enquanto a pessoa está no campo de texto do braço direito.
 * - Sem rede: a página só abre arquivos da própria pasta; navegar ou abrir janela é recusado.
 */

import { join } from 'node:path'
import { BrowserWindow, ipcMain, screen, systemPreferences } from 'electron'
import type { ProcessoNotch } from './notch'
import { AjudanteNotch, lePedidoDaPagina, MEDIDAS_FLUTUANTE } from './notchAjudante'

/** O notch flutuante como processo da ponte: escreve no ajudante, lê o que ele responde. */
export function processoDaJanela(pastaWeb: string, preload: string): ProcessoNotch {
  let leitor: (pedaco: string) => void = () => {}
  let aoSair: () => void = () => {}
  let saiu = false
  const pendentes: string[] = []
  const saida = (linha: string) => {
    if (saiu) return
    pendentes.push(linha)
    queueMicrotask(() => {
      while (pendentes.length) leitor(pendentes.shift() as string)
    })
  }

  const { w, h } = MEDIDAS_FLUTUANTE.janela
  /** uma ilha por tela, pelo número da tela no sistema */
  const ilhas = new Map<string, Ilha>()
  interface Ilha {
    janela: BrowserWindow
    carregada: boolean
    teclado: boolean
    ultima: string | null
  }

  const desenhaEm = (quem: string) => {
    const i = ilhas.get(quem)
    if (!i || i.janela.isDestroyed()) return
    i.ultima = `window.brotoNotch && window.brotoNotch.aplica(${JSON.stringify(ajudante.cena(quem))}, ${JSON.stringify(ajudante.geo(quem))})`
    if (i.carregada) void i.janela.webContents.executeJavaScript(i.ultima, true).catch(() => {})
    const teclado = ajudante.teclado(quem)
    if (teclado !== i.teclado) {
      i.teclado = teclado
      i.janela.setFocusable(teclado)
      if (teclado) i.janela.focus()
      else i.janela.blur()
    }
  }

  const ajudante = new AjudanteNotch({
    saida,
    muda: () => {
      for (const quem of ilhas.keys()) desenhaEm(quem)
    },
    telas: () => refaz(),
  })

  const criaIlha = (quem: string) => {
    const janela = new BrowserWindow({
      width: w,
      height: h,
      show: false,
      frame: false,
      transparent: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      hasShadow: false,
      focusable: false,
      alwaysOnTop: true,
      backgroundColor: '#00000000',
      webPreferences: {
        preload,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        spellcheck: false,
        // nada fica em disco
        partition: 'notch',
      },
    })
    janela.setAlwaysOnTop(true, 'screen-saver')
    janela.setIgnoreMouseEvents(true, { forward: true })
    janela.webContents.on('will-navigate', (e) => e.preventDefault())
    janela.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    const ilha: Ilha = { janela, carregada: false, teclado: false, ultima: null }
    ilhas.set(quem, ilha)
    janela.webContents.once('did-finish-load', () => {
      ilha.carregada = true
      desenhaEm(quem)
      janela.showInactive()
    })
    janela.on('closed', () => {
      if (ilhas.get(quem) === ilha) ilhas.delete(quem)
    })
    void janela.loadFile(join(pastaWeb, 'notch.html'))
  }

  // o mouse dentro da ilha: a página recebe o clique; fora, ele atravessa
  const recebe = (e: Electron.IpcMainEvent, m: unknown) => {
    const quem = [...ilhas].find(([, i]) => !i.janela.isDestroyed() && i.janela.webContents === e.sender)?.[0]
    if (quem === undefined) return
    const p = lePedidoDaPagina(m)
    if (!p) return
    const janela = (ilhas.get(quem) as Ilha).janela
    if (p.tipo === 'mouse') janela.setIgnoreMouseEvents(!p.dentro, { forward: true })
    ajudante.age(p, quem)
  }
  ipcMain.on('broto:notch:acao', recebe)

  // uma ilha no topo de cada tela escolhida (todas, se a pessoa não escolheu)
  const refaz = () => {
    if (saiu) return
    const escolhidas = ajudante.telas
    const telas = screen.getAllDisplays().filter((d) => escolhidas === null || escolhidas.includes(d.id))
    const querem = new Set(telas.map((d) => String(d.id)))
    for (const [quem, i] of ilhas)
      if (!querem.has(quem)) {
        ilhas.delete(quem)
        if (!i.janela.isDestroyed()) i.janela.close()
      }
    for (const d of telas) {
      const quem = String(d.id)
      if (!ilhas.has(quem)) criaIlha(quem)
      const { janela } = ilhas.get(quem) as Ilha
      const area = d.workArea
      janela.setBounds({ x: Math.round(area.x + (area.width - w) / 2), y: area.y, width: w, height: h })
    }
  }
  refaz()
  screen.on('display-metrics-changed', refaz)
  screen.on('display-added', refaz)
  screen.on('display-removed', refaz)

  // movimento reduzido do sistema: o Broto só troca de pose
  const reduz = () =>
    ajudante.mudaReduz(systemPreferences.getAnimationSettings().prefersReducedMotion === true)

  const fechaTudo = () => {
    for (const i of ilhas.values()) if (!i.janela.isDestroyed()) i.janela.close()
    ilhas.clear()
  }
  const sai = () => {
    if (saiu) return
    saiu = true
    ipcMain.removeListener('broto:notch:acao', recebe)
    screen.removeListener('display-metrics-changed', refaz)
    screen.removeListener('display-added', refaz)
    screen.removeListener('display-removed', refaz)
    fechaTudo()
    aoSair()
  }

  queueMicrotask(() => {
    reduz()
    ajudante.inicio()
  })

  return {
    escreve: (texto) => {
      for (const linha of texto.split('\n')) {
        ajudante.recebe(linha)
        if (ajudante.encerrado) sai()
      }
    },
    aoLer: (fn) => {
      leitor = fn
    },
    aoSair: (fn) => {
      aoSair = fn
      if (saiu) fn()
    },
    encerra: sai,
  }
}
