/**
 * A ponte entre a página do broto e o app de computador. A página não ganha acesso ao Node: só
 * o número do ícone e a seção "Este computador" (permissões, alcance, cópias, máquinas), cada
 * pedido passando pelo processo principal, que confere o que chega.
 */
import { contextBridge, ipcRenderer } from 'electron'

const pede =
  (canal: string) =>
  (...args: unknown[]) =>
    ipcRenderer.invoke(`broto:pc:${canal}`, ...args)

contextBridge.exposeInMainWorld('brotoApp', {
  plataforma: process.platform,
  marca: (n: number) => ipcRenderer.send('broto:marca', n),
  /** a reunião que a página grava, para o notch mostrar; o processo principal confere */
  reuniao: {
    estado: (e: unknown) => ipcRenderer.send('broto:reuniao:estado', e),
  },
  servidor: {
    lista: pede('servidores') as () => Promise<{ atual: string | null; lista: string[] }>,
    troca: pede('troca-servidor') as (alvo: string) => Promise<{ ok: boolean; erro?: string }>,
  },
  /** o som do sistema das reuniões (Mac): o ajudante captura e refaz a captura sozinho */
  som: {
    comeca: () => ipcRenderer.invoke('broto:som:comeca') as Promise<boolean>,
    para: () => ipcRenderer.invoke('broto:som:para') as Promise<void>,
    aoEstado: (f: (e: unknown) => void) => {
      const h = (_: unknown, e: unknown) => f(e)
      ipcRenderer.on('broto:som:estado', h)
      return () => ipcRenderer.removeListener('broto:som:estado', h)
    },
    aoAudio: (f: (ms: number, pcm: Uint8Array) => void) => {
      const h = (_: unknown, ms: number, pcm: Uint8Array) => f(ms, pcm)
      ipcRenderer.on('broto:som:audio', h)
      return () => ipcRenderer.removeListener('broto:som:audio', h)
    },
  },
  entradaLocal: {
    bilhete: pede('entrada-local-bilhete') as () => Promise<string | null>,
  },
  computador: {
    estado: pede('estado'),
    ouve: (f: () => void) => {
      const h = () => f()
      ipcRenderer.on('broto:pc:mudou', h)
      return () => ipcRenderer.removeListener('broto:pc:mudou', h)
    },
    pedePermissao: pede('permissao'),
    abreAjustesDoSistema: pede('ajustes-sistema'),
    muda: pede('muda'),
    alcance: pede('alcance'),
    copiaAgora: pede('copia'),
    restaura: pede('restaura'),
    escolheOutraPasta: pede('outra-pasta'),
    procuraAtualizacao: pede('procura-atualizacao'),
    atualizaAgora: pede('atualiza'),
    tentaAtualizacaoDeNovo: pede('tenta-de-novo'),
    reinicia: pede('reinicia'),
    ligaMaquina: pede('liga-maquina'),
    esqueceMaquina: pede('esquece-maquina'),
    paraTodas: pede('para-todas'),
    trocaModo: pede('troca-modo'),
    abre: pede('abre'),
  },
})

window.addEventListener('DOMContentLoaded', () => {
  document.documentElement.dataset.app = process.platform === 'darwin' ? 'mac' : 'desktop'
})
