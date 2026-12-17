/**
 * A ponte das boas-vindas (a página local que aparece antes de escolher onde o broto.chat roda).
 */
import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('brotoInicio', {
  plataforma: process.platform,
  info: () => ipcRenderer.invoke('broto:inicio:info'),
  comando: (jeito: string, dominio: string) => ipcRenderer.invoke('broto:inicio:comando', jeito, dominio),
  usaAqui: () => ipcRenderer.invoke('broto:inicio:local'),
  entra: (endereco: string) => ipcRenderer.invoke('broto:inicio:entra', endereco),
  nuvem: () => ipcRenderer.invoke('broto:inicio:nuvem'),
  nuvemAberta: () => ipcRenderer.invoke('broto:inicio:nuvem-aberta'),
  procura: () => ipcRenderer.invoke('broto:inicio:procura'),
  copia: (t: string) => ipcRenderer.invoke('broto:inicio:copia', t),
  abreLink: (url: string) => ipcRenderer.invoke('broto:inicio:link', url),
  progresso: (f: (passo: string) => void) => {
    ipcRenderer.on('broto:inicio:progresso', (_e, p: string) => f(p))
  },
})
