import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('brotoNotchPonte', {
  manda: (m: unknown) => ipcRenderer.send('broto:notch:acao', m),
})
