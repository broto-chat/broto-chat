import { useEvento } from './evento'
import { useAoMontar, useSincroniza } from './interno'

export interface Endereco {
  busca: URLSearchParams
  hash: string
}

export function leVolta(trata: (e: Endereco) => boolean, endereco: Endereco) {
  return trata(endereco)
}

export function useVoltaNoEndereco(trata: (e: Endereco) => boolean) {
  useAoMontar(() => {
    if (leVolta(trata, { busca: new URLSearchParams(location.search), hash: location.hash }))
      history.replaceState(null, '', location.pathname)
  })
}

export function caminhoDaHash(hash: string, ws: string) {
  const h = decodeURIComponent(hash.slice(1))
  if (!h.startsWith('/')) return null
  return `/w/${ws}${h === '/' ? '' : h}`
}

export function useRotaPelaHash(ws: string, ligado: boolean, vai: (caminho: string) => void) {
  const segue = () => {
    const c = caminhoDaHash(location.hash, ws)
    if (c) vai(c)
  }
  useSincroniza(() => {
    if (ligado) segue()
  }, [ws])
  useEvento('janela', 'hashchange', segue, { ligado })
}
