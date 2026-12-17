import { useState } from 'react'
import { api } from '../cliente/api'
import { useCarrega } from '../ganchos/carga'
import { pedeBilhete } from './EntrarNesteComputador'

type Info = Awaited<ReturnType<typeof api.infoServidor>>
type Estado = { tipo: 'carregando' } | { tipo: 'ok'; info: Info } | { tipo: 'fora' }

export function maquinaDe(noApp: boolean) {
  return noApp ? 'Este computador (app)' : 'Navegador'
}

/** Só é "Online" quando o /api/health respondeu de verdade (um proxy pode devolver HTML com 200). */
export function infoValida(info: unknown): info is Info {
  if (!info || typeof info !== 'object') return false
  const i = info as Record<string, unknown>
  return i.ok === true && typeof i.app === 'string' && i.app !== ''
}

/** Host de um endereço público ("https://x.dev/" vira "x.dev"), para comparar com location.host. */
export function hostDe(endereco: string) {
  try {
    return new URL(endereco).host
  } catch {
    return endereco
  }
}

export function PainelServidorVista({
  estado,
  endereco,
  noApp,
}: {
  estado: Estado
  endereco: string
  noApp: boolean
}) {
  const online = estado.tipo === 'ok' && infoValida(estado.info)
  const info = online && estado.tipo === 'ok' ? estado.info : null
  const fora = !online && estado.tipo !== 'carregando'
  const texto = online ? 'Online' : fora ? 'Sem resposta' : 'Verificando…'
  const versao = info ? [info.app, info.versao].filter(Boolean).join(' ') : 'broto.chat'
  const publico = info?.publico && hostDe(info.publico) !== endereco ? info.publico : null
  // uma linha só: online, versão e endereço; o resto em "detalhes". Sem resposta, abre sozinho
  return (
    <details className="painel-servidor-resumo" open={fora || undefined}>
      <summary>
        <span className={`estado${online ? ' ok' : fora ? ' fora' : ''}`}>{texto}</span>
        <span className="painel-servidor-linha">
          {versao}
          {endereco ? ` · ${endereco}` : ''}
        </span>
      </summary>
      <PainelServidorLista
        versao={versao}
        noApp={noApp}
        online={online}
        fora={fora}
        texto={texto}
        endereco={endereco}
        publico={publico}
      />
    </details>
  )
}

function PainelServidorLista({
  versao,
  noApp,
  online,
  fora,
  texto,
  endereco,
  publico,
}: {
  versao: string
  noApp: boolean
  online: boolean
  fora: boolean
  texto: string
  endereco: string
  publico: string | null
}) {
  return (
    <dl className="painel-servidor" aria-label="Servidor e máquina">
      <dt>Servidor</dt>
      <dd>{versao}</dd>
      <dt>Máquina</dt>
      <dd>{maquinaDe(noApp)}</dd>
      <dt>Estado</dt>
      <dd role="status" className={`estado${online ? ' ok' : fora ? ' fora' : ''}`}>
        {texto}
      </dd>
      <dt>Endereço</dt>
      {endereco ? (
        <dd className="endereco" title={endereco}>
          {endereco}
        </dd>
      ) : (
        <dd className="endereco suave">Este computador</dd>
      )}
      {publico && (
        <>
          <dt>Público</dt>
          <dd className="endereco" title={publico}>
            {publico}
          </dd>
        </>
      )}
    </dl>
  )
}

/** Mostra, antes do login, com qual servidor e máquina a pessoa está falando (dados reais do /api/health). */
export function PainelServidor() {
  const [estado, setEstado] = useState<Estado>({ tipo: 'carregando' })
  useCarrega(
    (vivo) =>
      api
        .infoServidor()
        .then((info) => vivo() && setEstado(infoValida(info) ? { tipo: 'ok', info } : { tipo: 'fora' }))
        .catch(() => vivo() && setEstado({ tipo: 'fora' })),
    [],
  )
  return <PainelServidorVista estado={estado} endereco={location.host} noApp={!!pedeBilhete()} />
}
