import type { Aprovacao } from '@broto/tipos'
import { useState } from 'react'
import { api, erroDaDecisao } from '../cliente/api'
import { recarrega, useEstado } from '../cliente/store'
import { aprovo } from '../telas/equipe/comum'
import { maquinaDoAgente } from '../telas/maquinas/comum'
import { Broto } from './Broto'
import { Botao } from './base'
import { TelaAoVivo } from './TelaAoVivo'

const atualiza = () => recarrega().catch(() => {})

/**
 * O agente pediu a mão da pessoa na tela (ADR 0059): ela abre a tela dele aqui mesmo, no controle,
 * faz o que ele pediu e devolve com um recado. O agente segue de onde ela deixou.
 */
export function FormAjudaTela({ aprovacao }: { aprovacao: Aprovacao }) {
  const ws = useEstado((e) => e.ws) as string
  const painel = useEstado((e) => e.painel)
  const eu = useEstado((e) => e.conta?.pessoa?.id) ?? ''
  const agente = painel?.agentes.find((a) => a.id === aprovacao.agenteId)
  const [aberta, setAberta] = useState(false)
  const [recado, setRecado] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  if (!painel || !agente) return null
  const maquinaId = maquinaDoAgente(agente, painel.workspace)
  const m = painel.maquinas.find((x) => x.id === maquinaId)
  const podeAssumir = painel.permissoes.includes('maquinas.gerenciar') || aprovo(painel, eu, agente)
  const detalhe = String(aprovacao.argumentos.detalhe ?? '').trim()

  // responde antes de fechar a tela: o agente espera a tela ficar livre para olhar de novo
  const pronto = async () => {
    setOcupado(true)
    setErro('')
    try {
      await api.responde(ws, aprovacao.id, recado.trim() || 'feito', aprovacao.versao)
      setAberta(false)
    } catch (e) {
      setErro(erroDaDecisao(e, atualiza, (e as Error).message))
    } finally {
      setOcupado(false)
    }
  }
  const naoDa = async () => {
    setOcupado(true)
    setErro('')
    try {
      await api.decide(ws, aprovacao.id, 'recusada', false, undefined, aprovacao.versao)
      setAberta(false)
    } catch (e) {
      setErro(erroDaDecisao(e, atualiza, (e as Error).message))
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="form-ajuda-tela">
      {detalhe && <p className="discreto ajuda-tela-detalhe">{detalhe}</p>}
      {!m || m.estado !== 'ligada' ? (
        <p className="discreto pequeno">A máquina de {agente.nome} está desligada agora.</p>
      ) : null}
      <div className="linha">
        <Botao
          pequeno
          tipo="principal"
          icone="computador"
          disabled={!m || m.estado !== 'ligada' || !podeAssumir || ocupado}
          title={podeAssumir ? undefined : `Só quem cuida de ${agente.nome} assume a tela`}
          onClick={() => setAberta(true)}
        >
          Abrir a tela de {agente.nome}
        </Botao>
        <Botao pequeno disabled={ocupado} onClick={pronto}>
          Já fiz
        </Botao>
        <span className="espaco" />
        <Botao pequeno tipo="fantasma" disabled={ocupado} onClick={naoDa}>
          Não consigo agora
        </Botao>
      </div>
      {erro && <p className="erro-texto">{erro}</p>}
      {aberta && m && (
        <div className="fundo-modal">
          <div className="tela-grande ajuda" role="dialog" aria-label={`Tela de ${agente.nome}`}>
            <div className="linha tela-grande-topo">
              <Broto
                cor={agente.cor}
                agenteId={agente.id}
                estado={agente.estado}
                expressao={agente.expressao}
                tamanho={24}
              />
              <strong>Tela de {agente.nome}</strong>
              <span className="discreto pequeno">· você está no controle</span>
            </div>
            <p className="ajuda-tela-pedido">{aprovacao.titulo}</p>
            <TelaAoVivo maquinaId={m.id} agenteId={agente.id} assumir aoCair={(t) => setErro(t)} />
            <div className="linha ajuda-tela-acoes">
              <input
                className="campo"
                placeholder={`Recado para ${agente.nome} (opcional)`}
                aria-label={`Recado para ${agente.nome}`}
                value={recado}
                maxLength={500}
                onChange={(e) => setRecado(e.target.value)}
              />
              <Botao pequeno tipo="principal" icone="desfazer" disabled={ocupado} onClick={pronto}>
                Pronto, devolver
              </Botao>
              <Botao pequeno tipo="fantasma" disabled={ocupado} onClick={naoDa}>
                Não consigo
              </Botao>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
