/**
 * O notch no Windows: uma janela sem borda, transparente e sempre na frente, no topo da tela
 * principal, com a mesma página do notch do Mac (`notch-web`). O ajudante (`notchAjudante.ts`) roda
 * dentro do app e fala a mesma ponte; para a `PonteNotch`, ele é só mais um processo.
 *
 * - Fora da ilha, o clique atravessa a janela; dentro dela, a página recebe o mouse.
 * - A janela não pega o foco: só enquanto a pessoa está no campo de texto do braço direito.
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

  let carregada = false
  let ultima: string | null = null
  const desenha = (cena: Record<string, unknown>, geo: Record<string, unknown>) => {
    ultima = `window.brotoNotch && window.brotoNotch.aplica(${JSON.stringify(cena)}, ${JSON.stringify(geo)})`
    if (carregada && !janela.isDestroyed())
      void janela.webContents.executeJavaScript(ultima, true).catch(() => {})
  }

  let teclado = false
  const ajudante = new AjudanteNotch({
    saida,
    desenha,
    area: (_a, _vista, digitando) => {
      if (digitando === teclado || janela.isDestroyed()) return
      teclado = digitando
      janela.setFocusable(digitando)
      if (digitando) janela.focus()
      else janela.blur()
    },
  })

  // o mouse dentro da ilha: a página recebe o clique; fora, ele atravessa
  const recebe = (e: Electron.IpcMainEvent, m: unknown) => {
    if (e.sender !== janela.webContents) return
    const p = lePedidoDaPagina(m)
    if (!p) return
    if (p.tipo === 'mouse' && !janela.isDestroyed()) janela.setIgnoreMouseEvents(!p.dentro, { forward: true })
    ajudante.age(p)
  }
  ipcMain.on('broto:notch:acao', recebe)

  const posiciona = () => {
    if (janela.isDestroyed()) return
    const area = screen.getPrimaryDisplay().workArea
    janela.setBounds({ x: Math.round(area.x + (area.width - w) / 2), y: area.y, width: w, height: h })
  }
  posiciona()
  screen.on('display-metrics-changed', posiciona)
  screen.on('display-added', posiciona)
  screen.on('display-removed', posiciona)

  // movimento reduzido do sistema: o Broto só troca de pose
  const reduz = () =>
    ajudante.mudaReduz(systemPreferences.getAnimationSettings().prefersReducedMotion === true)
  janela.webContents.once('did-finish-load', () => {
    carregada = true
    if (ultima) void janela.webContents.executeJavaScript(ultima, true).catch(() => {})
    janela.showInactive()
  })
  void janela.loadFile(join(pastaWeb, 'notch.html'))

  const sai = () => {
    if (saiu) return
    saiu = true
    ipcMain.removeListener('broto:notch:acao', recebe)
    screen.removeListener('display-metrics-changed', posiciona)
    screen.removeListener('display-added', posiciona)
    screen.removeListener('display-removed', posiciona)
    aoSair()
  }
  janela.on('closed', sai)

  queueMicrotask(() => {
    reduz()
    ajudante.inicio()
  })

  return {
    escreve: (texto) => {
      for (const linha of texto.split('\n')) {
        ajudante.recebe(linha)
        if (ajudante.encerrado && !janela.isDestroyed()) janela.close()
      }
    },
    aoLer: (fn) => {
      leitor = fn
    },
    aoSair: (fn) => {
      aoSair = fn
      if (saiu) fn()
    },
    encerra: () => {
      if (!janela.isDestroyed()) janela.close()
    },
  }
}
