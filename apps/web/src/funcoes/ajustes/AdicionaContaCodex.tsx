import type { ContaIa } from '@broto/tipos'
import { type FormEvent, useRef, useState } from 'react'
import { codex, type EntradaCodex } from '../../cliente/codex'
import { useCancelaEntradaAoSair } from '../../ganchos/contas'
import { useIntervalo } from '../../ganchos/tempo'
import { Botao, Campo, Segmentado } from '../../primitivas/base'
import { Icone } from '../../primitivas/Icone'
import { Modal } from '../../primitivas/Modal'

type Modo = 'chatgpt' | 'chave'

export function AdicionaContaCodex({
  ws,
  fecha,
  pronta,
  reentra,
  volta,
}: {
  ws: string
  fecha: () => void
  pronta: (c: ContaIa) => void
  reentra?: ContaIa | undefined
  volta?: (() => void) | undefined
}) {
  const [modo, setModo] = useState<Modo>('chatgpt')
  const [apelido, setApelido] = useState('')
  const [chave, setChave] = useState('')
  const [entrada, setEntrada] = useState<EntradaCodex | null>(null)
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const aberta = useRef<string | null>(null)
  useCancelaEntradaAoSair(ws, (w) => {
    if (aberta.current) void codex.cancela(w, aberta.current).catch(() => {})
  })
  useIntervalo(
    () =>
      entrada &&
      codex
        .entrada(ws, entrada.id)
        .then((e) => {
          setEntrada(e)
          if (e.estado === 'falhou' || e.estado === 'expirou') {
            aberta.current = null
            setErro(e.erro ?? 'A entrada não deu certo. Comece de novo.')
          }
        })
        .catch(() => {}),
    entrada?.estado === 'esperando' ? 2000 : null,
  )

  const pegaCodigo = async () => {
    setErro('')
    setOcupado(true)
    try {
      const e = await codex.entra(ws, reentra?.id)
      aberta.current = e.id
      setEntrada(e)
      window.open(e.url, '_blank', 'noopener')
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }
  const copia = async () => {
    if (!entrada) return
    await navigator.clipboard.writeText(entrada.codigo).catch(() => {})
    setCopiado(true)
  }
  const envia = async (ev: FormEvent) => {
    ev.preventDefault()
    setErro('')
    setOcupado(true)
    try {
      let conta: ContaIa
      if (modo === 'chave') conta = await codex.criaPorChave(ws, apelido.trim() || 'Codex', chave.trim())
      else {
        if (!entrada) return
        conta = await codex.conclui(ws, entrada.id, apelido.trim() || undefined)
        aberta.current = null
      }
      pronta(conta)
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }
  const entrou = entrada?.estado === 'pronta'
  const podeEnviar = modo === 'chave' ? Boolean(chave.trim()) : entrou
  return (
    <Modal
      titulo={reentra ? `Entrar de novo em ${reentra.apelido}` : 'Conta Codex'}
      texto={
        reentra
          ? undefined
          : 'O Codex é o agente de código da OpenAI. Os agentes usam o seu plano do ChatGPT ou uma chave.'
      }
      fecha={fecha}
      largura="medio"
      rodape={
        <>
          <Botao tipo="fantasma" onClick={volta ?? fecha}>
            {volta ? 'Voltar' : 'Cancelar'}
          </Botao>
          <Botao tipo="principal" type="submit" form="adiciona-codex" disabled={!podeEnviar || ocupado}>
            {ocupado ? 'Conferindo…' : 'Conectar'}
          </Botao>
        </>
      }
    >
      <form id="adiciona-codex" className="pilha" onSubmit={envia}>
        {!reentra && (
          <Segmentado
            rotulo="Como entrar"
            valor={modo}
            opcoes={[
              { valor: 'chatgpt', texto: 'Plano do ChatGPT' },
              { valor: 'chave', texto: 'Chave da OpenAI' },
            ]}
            muda={(v) => {
              setModo(v)
              setErro('')
            }}
          />
        )}
        {!reentra && (
          <Campo rotulo="Nome" dica="Como a conta aparece na lista. Opcional.">
            <input
              value={apelido}
              maxLength={80}
              onChange={(e) => setApelido(e.target.value)}
              placeholder="Codex do time"
            />
          </Campo>
        )}
        {modo === 'chave' ? (
          <Campo rotulo="Chave da OpenAI" dica="Paga por uso. Fica cifrada neste servidor.">
            <input
              type="password"
              value={chave}
              autoComplete="off"
              onChange={(e) => setChave(e.target.value)}
              placeholder="sk-…"
            />
          </Campo>
        ) : (
          <ol className="passos-entrada">
            <li>
              <span>Peça um código e entre com a sua conta do ChatGPT na página da OpenAI.</span>
              <Botao pequeno onClick={pegaCodigo} disabled={ocupado || entrou}>
                {entrada ? 'Pegar outro código' : 'Pegar o código'}
              </Botao>
            </li>
            {entrada && (
              <li>
                <span>Digite este código na página. Ele vale por 15 minutos.</span>
                <span className="codigo-entrada">
                  <strong>{entrada.codigo}</strong>
                  <Botao pequeno tipo="fantasma" onClick={copia}>
                    {copiado ? 'Copiado' : 'Copiar'}
                  </Botao>
                  <a href={entrada.url} target="_blank" rel="noopener noreferrer" className="link-botao">
                    Abrir a página
                  </a>
                </span>
              </li>
            )}
            {entrada && (
              <li role="status">
                {entrou ? (
                  <span>
                    <Icone nome="ok" tamanho={14} /> Entrou. Agora é só conectar.
                  </span>
                ) : (
                  <span className="discreto">
                    <span className="girando pequeno" aria-hidden="true" /> Esperando você entrar na página…
                  </span>
                )}
              </li>
            )}
          </ol>
        )}
        <p className="discreto pequeno">
          <Icone nome="cadeado" tamanho={12} /> O login fica com o Codex, numa pasta só desta conta neste
          servidor. O broto não guarda nem vê o token.
        </p>
        {erro && (
          <p className="erro-texto pequeno" role="alert">
            {erro}
          </p>
        )}
      </form>
    </Modal>
  )
}
