import { ehCodigoErroConta, erroAntigoLegivel, textoErroConta } from '@broto/tipos'
import { useState } from 'react'
import { api } from '../api'
import { vai } from '../rota'
import { useEstado } from '../store'
import { Botao } from './base'
import { Icone } from './Icone'

/** Onde a mensagem do erro mora, para "Tentar de novo" reenviar o último pedido da pessoa. */
export interface OndeErro {
  conversaId: string
  threadId: string | null
  /** quando a mensagem do erro chegou: o pedido a repetir é o último antes dela */
  em: number
}

/**
 * Erro do agente no chat: uma frase curta e, quando é da conta de IA, o botão que resolve. Erro sem
 * código (ou de antes do código) mostra a primeira linha legível, sem botão.
 */
export function ErroConta({
  texto,
  codigo,
  conta,
  voltaEm,
  agente,
  onde,
  compacto,
}: {
  texto: string
  codigo?: string
  conta?: string
  voltaEm?: number
  agente?: string
  onde?: OndeErro
  compacto?: boolean
}) {
  const ws = useEstado((e) => e.ws) as string
  const podeContas = useEstado((e) => e.painel?.permissoes.includes('chaves.ia') ?? false)
  const fuso = useEstado((e) => e.painel?.workspace.ajustes.fuso)
  const eu = useEstado((e) => e.conta?.pessoa?.id)
  const [enviando, setEnviando] = useState(false)

  const t = ehCodigoErroConta(codigo)
    ? textoErroConta(
        { codigo, ...(conta ? { conta } : {}), ...(voltaEm ? { voltaEm } : {}) },
        { ...(agente ? { agente } : {}), ...(fuso ? { fuso } : {}), podeContas },
      )
    : { titulo: 'Não consegui terminar.', apoio: erroAntigoLegivel(texto), acao: null, rotulo: null }

  const tentaDeNovo = async () => {
    if (!onde || !eu) return
    setEnviando(true)
    try {
      const msgs = await api.mensagens(ws, onde.conversaId, onde.threadId ?? undefined)
      const pedido = msgs
        .filter((m) => m.autorTipo === 'pessoa' && m.autorId === eu && m.criadoEm < onde.em)
        .at(-1)
      if (pedido?.texto.trim()) await api.envia(ws, onde.conversaId, pedido.texto, onde.threadId)
    } catch {
      // sem rede: o botão volta e a pessoa tenta de novo
    } finally {
      setEnviando(false)
    }
  }

  const botao =
    t.acao === null || !t.rotulo ? null : t.acao === 'tentar_de_novo' ? (
      onde && eu ? (
        <Botao pequeno tipo="secundario" disabled={enviando} onClick={tentaDeNovo}>
          {enviando ? 'Enviando…' : t.rotulo}
        </Botao>
      ) : null
    ) : (
      <Botao pequeno tipo="secundario" onClick={() => vai(`/w/${ws}/ajustes/ia`)}>
        {t.rotulo}
      </Botao>
    )

  return (
    <div className={`${compacto ? 'bolha-erro' : 'cartao-erro'} erro-conta`} role="status">
      <Icone nome="aviso" tamanho={compacto ? 14 : 16} />
      <div className="erro-conta-miolo">
        <span className="erro-conta-titulo">{t.titulo}</span>
        {t.apoio && <span className="erro-conta-apoio">{t.apoio}</span>}
        {botao && <span className="erro-conta-acao">{botao}</span>}
      </div>
    </div>
  )
}
