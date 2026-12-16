/**
 * A ponte da página do notch fora do Mac: a página só manda o que a pessoa fez, e o processo
 * principal confere tudo antes de usar. Sem Node, sem sessão, sem rede.
 */
import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('brotoNotchPonte', {
  manda: (m: unknown) => ipcRenderer.send('broto:notch:acao', m),
})
