import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { connect, type Socket } from 'node:net'
import { join } from 'node:path'
import { type Subprocess, spawn, spawnSync } from 'bun'
import { preparaVisual, Sessao, temAreaCompleta } from './areaDeTrabalho'
import { ligaCompartilhada } from './arquivos'
import { preparaDownloads } from './baixados'
import { acharNavegador } from './computador'
import {
  type AcaoPagina,
  argsSemTela,
  eventosDoMouse,
  eventosDoTeclado,
  lancaNavegador,
  type MouseNaPagina,
  type Navegador,
  naPagina,
} from './pagina'

/**
 * A área de trabalho de cada agente: um Xtigervnc (servidor X e VNC num processo só) com a área de
 * trabalho completa (barra, doca, arquivos, terminal) quando instalada, ou só um gerenciador de
 * janelas, e o navegador do agente. O VNC escuta só num socket de arquivo, que só este programa
 * abre; quem assiste passa pelo servidor do broto.chat.
 */

const LARGURA = 1280
const ALTURA = 800

export { tem } from './areaDeTrabalho'

import { tem } from './areaDeTrabalho'

/** Os programas que a tela precisa; sem eles a máquina trabalha só com comandos. */
export function recursos() {
  // no Mac e no Windows o Chrome fica fora do PATH: acharNavegador olha onde ele é instalado
  const navegador = acharNavegador()
  return {
    tela: tem('Xtigervnc') && tem('xdotool') && tem('import'),
    navegador,
    janelas: ['openbox', 'xfwm4', 'fluxbox'].find(tem) ?? null,
    areaCompleta: temAreaCompleta(),
  }
}

interface Desktop {
  display: number
  socket: string
  x: Subprocess
  janelas: Subprocess | null
  sessao: Sessao | null
  navegador: Navegador | null
}

/** Largura e altura de um PNG em base64, lidas do cabeçalho; null se não for PNG. */
export function tamanhoDoPng(base64: string): { largura: number; altura: number } | null {
  const b = Buffer.from(base64.slice(0, 64), 'base64')
  if (b.length < 24 || b.toString('ascii', 1, 4) !== 'PNG') return null
  return { largura: b.readUInt32BE(16), altura: b.readUInt32BE(20) }
}

export class Telas {
  private telas = new Map<string, Desktop>()
  /** o navegador sem janela de cada agente, quando a máquina não tem área de trabalho */
  private semTela = new Map<string, Navegador>()
  private proximo = 40
  private nomes = new Map<string, string>()
  /** pastas de agente com o link da compartilhada já conferido nesta vida do programa */
  private ligadas = new Set<string>()
  constructor(private raiz: string) {}

  pasta(agente: string) {
    const p = join(this.raiz, 'agentes', agente.replace(/[^a-zA-Z0-9_-]/g, ''))
    mkdirSync(p, { recursive: true })
    if (!this.ligadas.has(p)) {
      ligaCompartilhada(this.raiz, p)
      this.ligadas.add(p)
    }
    return p
  }

  display(agente: string) {
    return this.telas.get(agente)?.display ?? null
  }

  /** Liga a tela do agente na primeira vez que alguém (ele ou uma pessoa) precisa dela. */
  async garante(agente: string): Promise<Desktop> {
    const ja = this.telas.get(agente)
    if (ja && ja.x.exitCode === null) return ja
    const r = recursos()
    if (!r.tela) throw new Error('esta máquina não tem tela (instale Xtigervnc, xdotool e ImageMagick)')
    let display = this.proximo++
    while (existsSync(`/tmp/.X11-unix/X${display}`) || existsSync(`/tmp/.X${display}-lock`))
      display = this.proximo++
    const socket = join(this.raiz, 'telas', `${agente.replace(/[^a-zA-Z0-9_-]/g, '')}.sock`)
    mkdirSync(join(this.raiz, 'telas'), { recursive: true })
    rmSync(socket, { force: true })
    const x = spawn(
      [
        'Xtigervnc',
        `:${display}`,
        '-geometry',
        `${LARGURA}x${ALTURA}`,
        '-depth',
        '24',
        '-rfbport',
        '-1',
        '-rfbunixpath',
        socket,
        '-rfbunixmode',
        '0600',
        '-SecurityTypes',
        'None',
        '-AlwaysShared',
        '-nolisten',
        'tcp',
        '-desktop',
        'broto',
      ],
      { stdout: 'ignore', stderr: 'ignore' },
    )
    for (let i = 0; i < 50 && !existsSync(socket); i++) await Bun.sleep(100)
    if (!existsSync(socket)) {
      x.kill()
      throw new Error('a tela não ligou')
    }
    const home = this.pasta(agente)
    const env = { ...process.env, DISPLAY: `:${display}`, HOME: home }
    if (tem('xsetroot')) spawnSync(['xsetroot', '-solid', '#14171c'], { env })
    let sessao: Sessao | null = null
    let janelas: Subprocess | null = null
    if (r.areaCompleta) {
      preparaVisual({
        home,
        nome: this.nomes.get(agente) ?? 'agente',
        navegador: r.navegador,
        perfil: join(home, '.navegador'),
        largura: LARGURA,
        altura: ALTURA,
      })
      sessao = new Sessao(env)
      await sessao.liga()
    } else if (r.janelas) janelas = spawn([r.janelas], { env, stdout: 'ignore', stderr: 'ignore' })
    const d: Desktop = { display, socket, x, janelas, sessao, navegador: null }
    this.telas.set(agente, d)
    return d
  }

  private env(d: Desktop, agente: string) {
    return d.sessao?.env ?? { ...process.env, DISPLAY: `:${d.display}`, HOME: this.pasta(agente) }
  }

  /** O nome que aparece na área de trabalho ("Computador de Lia"). */
  nomeia(agente: string, nome: string) {
    this.nomes.set(agente, nome)
  }

  /** A tela já está ligada (a miniatura nunca liga uma tela só para se mostrar). */
  ligada(agente: string) {
    const d = this.telas.get(agente)
    return Boolean(d && d.x.exitCode === null) || Boolean(this.semTela.get(agente)?.aberto)
  }

  /** O navegador sem janela do agente, se a máquina não tem tela e ele está aberto. */
  private soPagina(agente: string) {
    const n = this.semTela.get(agente)
    return n?.aberto ? n : null
  }

  /** Sem área de trabalho, a foto, o mouse e o teclado só existem dentro da página aberta. */
  private exigePagina(agente: string) {
    const n = this.soPagina(agente)
    if (n) return n
    throw new Error(
      'esta máquina não tem área de trabalho: abra uma página com navegador_abrir e a foto, o mouse e o teclado passam a agir dentro dela',
    )
  }

  /** Uma miniatura leve (JPEG reduzido) da tela que já está ligada; null quando está desligada. */
  async miniatura(agente: string, largura = 480) {
    const n = this.soPagina(agente)
    if (n) {
      const metricas = await n
        .naAba<{ cssLayoutViewport: { clientWidth: number; clientHeight: number } }>('Page.getLayoutMetrics')
        .catch(() => null)
      const v = metricas?.cssLayoutViewport
      if (!v?.clientWidth || !v.clientHeight) return null
      const escala = largura / v.clientWidth
      const r = await n
        .naAba<{ data: string }>('Page.captureScreenshot', {
          format: 'jpeg',
          quality: 72,
          clip: { x: 0, y: 0, width: v.clientWidth, height: v.clientHeight, scale: escala },
        })
        .catch(() => null)
      return r ? { jpg: r.data, largura, altura: Math.round(v.clientHeight * escala) } : null
    }
    const d = this.telas.get(agente)
    if (!d || d.x.exitCode !== null) return null
    const p = spawnSync(
      [
        'import',
        '-display',
        `:${d.display}`,
        '-window',
        'root',
        '-resize',
        `${largura}x`,
        '-quality',
        '72',
        'jpeg:-',
      ],
      { env: this.env(d, agente) },
    )
    if (p.exitCode !== 0) return null
    const altura = Math.round((ALTURA * largura) / LARGURA)
    return { jpg: Buffer.from(p.stdout).toString('base64'), largura, altura }
  }

  /** Foto da tela, em PNG. */
  async foto(agente: string) {
    if (!recursos().tela) {
      const r = await this.exigePagina(agente).naAba<{ data: string }>('Page.captureScreenshot', {
        format: 'png',
      })
      // o Chrome sem janela desconta a barra dele da altura: vale o tamanho da foto, que é onde o
      // mouse clica
      return { png: r.data, ...(tamanhoDoPng(r.data) ?? { largura: LARGURA, altura: ALTURA }) }
    }
    const d = await this.garante(agente)
    const p = spawnSync(['import', '-display', `:${d.display}`, '-window', 'root', 'png:-'], {
      env: this.env(d, agente),
    })
    if (p.exitCode !== 0) throw new Error(`não deu para ver a tela: ${p.stderr.toString().slice(0, 200)}`)
    return { png: Buffer.from(p.stdout).toString('base64'), largura: LARGURA, altura: ALTURA }
  }

  private xdo(d: Desktop, agente: string, args: string[]) {
    const p = spawnSync(['xdotool', ...args], { env: this.env(d, agente) })
    if (p.exitCode !== 0) throw new Error(p.stderr.toString().slice(0, 200) || 'xdotool falhou')
  }

  async mouse(agente: string, o: MouseNaPagina) {
    if (!recursos().tela) {
      const n = this.exigePagina(agente)
      for (const c of eventosDoMouse(o)) await n.naAba(c.metodo, c.params)
      return { ok: true }
    }
    const d = await this.garante(agente)
    const vai = (x?: number, y?: number) =>
      x !== undefined && y !== undefined
        ? ['mousemove', '--sync', String(Math.round(x)), String(Math.round(y))]
        : []
    const v = vai(o.x, o.y)
    if (o.acao === 'mover') this.xdo(d, agente, v)
    else if (o.acao === 'clicar') this.xdo(d, agente, [...v, ...(v.length ? [] : []), 'click', '1'])
    else if (o.acao === 'duplo') this.xdo(d, agente, [...v, 'click', '--repeat', '2', '1'])
    else if (o.acao === 'direito') this.xdo(d, agente, [...v, 'click', '3'])
    else if (o.acao === 'arrastar' && o.ate)
      this.xdo(d, agente, [...v, 'mousedown', '1', ...vai(o.ate.x, o.ate.y), 'mouseup', '1'])
    else if (o.acao === 'rolar') {
      const botao = { cima: '4', baixo: '5', esquerda: '6', direita: '7' }[o.direcao ?? 'baixo'] ?? '5'
      this.xdo(d, agente, [
        ...v,
        'click',
        '--repeat',
        String(Math.min(30, Math.max(1, o.quantidade ?? 5))),
        botao,
      ])
    } else throw new Error(`ação de mouse desconhecida: ${o.acao}`)
    return { ok: true }
  }

  async teclado(agente: string, o: { texto?: string | undefined; teclas?: string | undefined }) {
    if (!recursos().tela) {
      const n = this.exigePagina(agente)
      // confere as teclas antes de digitar o texto: tecla errada não deixa meio caminho feito
      const teclas = o.teclas ? eventosDoTeclado(o.teclas) : []
      if (o.texto) await n.naAba('Input.insertText', { text: o.texto })
      for (const c of teclas) await n.naAba(c.metodo, c.params)
      return { ok: true }
    }
    const d = await this.garante(agente)
    if (o.texto) this.xdo(d, agente, ['type', '--delay', '8', '--', o.texto])
    if (o.teclas) this.xdo(d, agente, ['key', '--', ...o.teclas.split(/\s+/).filter(Boolean)])
    return { ok: true }
  }

  /** Abre um endereço no navegador do agente (um perfil só dele, que guarda os logins). */
  async navegador(agente: string, url: string) {
    const r = recursos()
    if (!r.navegador)
      throw new Error('esta máquina não tem navegador (instale o Google Chrome ou o Chromium)')
    if (!r.tela) return this.navegadorSemTela(agente, url, r.navegador)
    const d = await this.garante(agente)
    const perfil = join(this.pasta(agente), '.navegador')
    const args = [
      `--user-data-dir=${perfil}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-dev-shm-usage',
      '--password-store=basic',
      '--test-type',
      '--disable-background-networking',
      '--disable-component-update',
      // a depuração vai por pipe (lancaNavegador): não abre porta de rede
      ...(d.sessao ? ['--start-maximized'] : ['--window-position=0,0', `--window-size=${LARGURA},${ALTURA}`]),
      ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []),
      url,
    ]
    if (d.navegador?.aberto) {
      // já aberto: abre o endereço numa aba nova da mesma janela. Travado (não respondeu), fecha e
      // abre outro com o mesmo perfil: os logins ficam
      try {
        await d.navegador.abre(url)
        return { ok: true }
      } catch {
        d.navegador.kill()
        d.navegador = null
        await Bun.sleep(500)
      }
    }
    // a pessoa pode ter aberto o navegador pela doca: com o mesmo perfil, o novo só repassaria o
    // endereço e sairia, sem controle. Fecha o dela (os logins ficam no perfil) e abre o do agente
    spawnSync(['pkill', '-f', '--', `--user-data-dir=${perfil}`])
    preparaDownloads(perfil, this.pasta(agente))
    d.navegador = lancaNavegador(r.navegador, args, this.env(d, agente))
    await Bun.sleep(1500)
    return { ok: true }
  }

  /**
   * Sem área de trabalho: o Chrome do agente roda sem janela, com o perfil dele. Nada aparece na
   * tela de quem está no computador, e a página continua lida e clicada por dentro.
   */
  private async navegadorSemTela(agente: string, url: string, bin: string) {
    const aberto = this.semTela.get(agente)
    if (aberto?.aberto) {
      try {
        await aberto.abre(url)
        return { ok: true }
      } catch {
        aberto.kill()
        this.semTela.delete(agente)
        await Bun.sleep(500)
      }
    }
    const perfil = join(this.pasta(agente), '.navegador')
    if (process.platform !== 'win32') spawnSync(['pkill', '-f', '--', `--user-data-dir=${perfil}`])
    preparaDownloads(perfil, this.pasta(agente))
    const args = argsSemTela(perfil, url, LARGURA, ALTURA, process.getuid?.() === 0)
    this.semTela.set(agente, lancaNavegador(bin, args))
    await Bun.sleep(1500)
    return { ok: true }
  }

  /** Fecha o navegador do agente; o perfil (e os logins) fica para o próximo. */
  async fechaNavegador(agente: string) {
    const sem = this.semTela.get(agente)
    if (sem) {
      sem.kill()
      this.semTela.delete(agente)
      await Bun.sleep(500)
    }
    const d = this.telas.get(agente)
    if (d?.navegador) {
      d.navegador.kill()
      d.navegador = null
      await Bun.sleep(500)
    }
    return { ok: true }
  }

  /** Lê a página aberta no navegador do agente, ou clica e preenche por dentro dela. */
  async pagina(agente: string, a: AcaoPagina) {
    const nav = this.soPagina(agente) ?? this.telas.get(agente)?.navegador
    if (!nav?.aberto)
      throw new Error('o navegador não está aberto: abra uma página antes com navegador_abrir')
    return naPagina(nav, a)
  }

  /** Um canal para o VNC do agente: quem assiste lê a tela; quem assumiu também manda teclado e mouse. */
  async abreVnc(agente: string): Promise<Socket> {
    const d = await this.garante(agente)
    return await new Promise((ok, falha) => {
      const s = connect(d.socket)
      s.once('connect', () => ok(s))
      s.once('error', falha)
    })
  }

  desliga(agente: string) {
    this.semTela.get(agente)?.kill()
    this.semTela.delete(agente)
    const d = this.telas.get(agente)
    if (!d) return
    d.navegador?.kill()
    d.janelas?.kill()
    d.sessao?.desliga()
    d.x.kill()
    this.telas.delete(agente)
  }

  /** Quantos agentes estão com a tela ligada agora. */
  abertas() {
    const soNavegador = [...this.semTela.keys()].filter((a) => !this.telas.has(a)).length
    return this.telas.size + soNavegador
  }

  desligaTudo() {
    for (const a of new Set([...this.telas.keys(), ...this.semTela.keys()])) this.desliga(a)
  }
}

/**
 * Filtro do que vai de quem assiste para o VNC: no modo só ver, deixa passar o que pede a tela e
 * descarta teclado, mouse e área de transferência. Entende o começo da conversa RFB 3.8 sem
 * senha (versão, tipo de segurança, ClientInit) e depois mensagem por mensagem.
 */
/** O que quem só assiste pode mandar: formato, codificações, pedidos de tela e controle de fluxo. */
const VER = new Set([0, 2, 3, 150, 248])

export function filtroSomenteVer() {
  let inicio = 12 + 1 + 1
  let resto = Buffer.alloc(0)
  return (pedaco: Buffer): Buffer => {
    let buf = Buffer.concat([resto, pedaco])
    const sai: Buffer[] = []
    if (inicio > 0) {
      const n = Math.min(inicio, buf.length)
      sai.push(buf.subarray(0, n))
      buf = buf.subarray(n)
      inicio -= n
    }
    while (buf.length > 0) {
      const tipo = buf[0] as number
      let tam = 0
      if (tipo === 0)
        tam = 20 // SetPixelFormat
      else if (tipo === 2) {
        // SetEncodings
        if (buf.length < 4) break
        tam = 4 + 4 * buf.readUInt16BE(2)
      } else if (tipo === 3)
        tam = 10 // FramebufferUpdateRequest
      else if (tipo === 4)
        tam = 8 // KeyEvent
      else if (tipo === 5)
        tam = 6 // PointerEvent
      else if (tipo === 6) {
        // ClientCutText
        if (buf.length < 8) break
        tam = 8 + buf.readUInt32BE(4)
      } else if (tipo === 150)
        tam = 10 // EnableContinuousUpdates
      else if (tipo === 248) {
        // ClientFence
        if (buf.length < 9) break
        tam = 9 + (buf[8] as number)
      } else if (tipo === 251) {
        // SetDesktopSize
        if (buf.length < 7) break
        tam = 8 + 16 * (buf[6] as number)
      } else if (tipo === 250)
        tam = 4 // xvp
      else if (tipo === 255)
        tam = 12 // QEMU: tecla estendida
      else {
        // mensagem que não conhecemos: corta a conversa em vez de arriscar deixar passar algo
        return Buffer.concat(sai)
      }
      if (buf.length < tam) break
      // só ver: tela sim; teclado, mouse, área de transferência, tamanho da tela e afins não
      if (VER.has(tipo)) sai.push(buf.subarray(0, tam))
      buf = buf.subarray(tam)
    }
    resto = Buffer.from(buf)
    return Buffer.concat(sai)
  }
}
