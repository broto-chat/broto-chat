import type { ContaIa } from '@broto/tipos'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { Botao, Campo, Segmentado } from '../ui/base'
import { Icone } from '../ui/Icone'
import { Modal } from '../ui/Modal'

type Tipo = 'claude' | 'anthropic' | 'openai'

/**
 * Adicionar uma conta de IA. A conta Claude entra pelo login da própria Anthropic: o broto abre a
 * página, a pessoa entra com a conta dela e cola o código que a página mostra. Quem guarda o login
 * é o Claude Code, numa pasta só desta conta. Chave de API vai para o cofre.
 * Com `reentra`, é a mesma conta Claude entrando de novo.
 */
export function AdicionaConta({
  ws,
  fecha,
  pronta,
  reentra,
}: {
  ws: string
  fecha: () => void
  pronta: (c: ContaIa) => void
  reentra?: ContaIa
}) {
  const [tipo, setTipo] = useState<Tipo>('claude')
  const [apelido, setApelido] = useState('')
  const [chave, setChave] = useState('')
  const [codigo, setCodigo] = useState('')
  const [entrada, setEntrada] = useState<{ id: string; url: string } | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  // a entrada aberta e não usada é cancelada ao fechar a janela
  const aberta = useRef<string | null>(null)
  useEffect(
    () => () => {
      if (aberta.current) void api.cancelaEntradaClaude(ws, aberta.current).catch(() => {})
    },
    [ws],
  )

  const abre = async () => {
    setErro('')
    setOcupado(true)
    try {
      const e = await api.entraClaude(ws, reentra?.id)
      aberta.current = e.id
      setEntrada(e)
      window.open(e.url, '_blank', 'noopener,noreferrer')
    } catch (x) {
      setErro((x as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  const envia = async (ev: FormEvent) => {
    ev.preventDefault()
    setErro('')
    setOcupado(true)
    try {
      let conta: ContaIa
      if (tipo === 'claude') {
        if (!entrada) return
        conta = await api.codigoClaude(ws, entrada.id, codigo.trim(), apelido.trim() || undefined)
        aberta.current = null
      } else {
        conta = await api.criaContaIa(ws, {
          provedor: tipo,
          apelido: apelido.trim() || (tipo === 'anthropic' ? 'Anthropic' : 'OpenAI'),
          credencial: chave.trim(),
        })
      }
      pronta(conta)
      fecha()
    } catch (x) {
      setErro((x as Error).message)
      // código recusado: a entrada acabou, começa outra
      if (tipo === 'claude') {
        aberta.current = null
        setEntrada(null)
        setCodigo('')
      }
    } finally {
      setOcupado(false)
    }
  }

  const claude = tipo === 'claude'
  const podeEnviar = claude ? Boolean(entrada && codigo.trim()) : Boolean(chave.trim())
  return (
    <Modal
      titulo={reentra ? `Entrar de novo em ${reentra.apelido}` : 'Adicionar conta'}
      texto={
        reentra
          ? undefined
          : 'Os agentes usam as contas na ordem da lista e passam para a próxima quando uma fica sem limite.'
      }
      fecha={fecha}
      largura="medio"
      rodape={
        <>
          <Botao tipo="fantasma" onClick={fecha}>
            Cancelar
          </Botao>
          <Botao tipo="principal" type="submit" form="adiciona-conta" disabled={!podeEnviar || ocupado}>
            {ocupado ? 'Conferindo…' : 'Conectar'}
          </Botao>
        </>
      }
    >
      <form id="adiciona-conta" className="pilha" onSubmit={envia}>
        {!reentra && (
          <div>
            <p className="campo-rotulo">Tipo de conta</p>
            <Segmentado
              rotulo="Tipo de conta"
              valor={tipo}
              opcoes={[
                { valor: 'claude', texto: 'Conta Claude' },
                { valor: 'anthropic', texto: 'Chave da Anthropic' },
                { valor: 'openai', texto: 'Chave da OpenAI' },
              ]}
              muda={(t) => {
                setTipo(t)
                setErro('')
              }}
            />
          </div>
        )}
        {!reentra && (
          <Campo rotulo="Nome" dica="Como a conta aparece na lista. Opcional.">
            <input
              value={apelido}
              maxLength={80}
              onChange={(e) => setApelido(e.target.value)}
              placeholder={claude ? 'Claude do trabalho' : 'Chave do time'}
            />
          </Campo>
        )}
        {claude ? (
          <>
            <ol className="passos-entrada">
              <li>
                <span>Entre com a sua conta Claude (Pro ou Max) na página da Anthropic.</span>
                <Botao pequeno icone="externo" onClick={abre} disabled={ocupado}>
                  {entrada ? 'Abrir de novo' : 'Abrir a página'}
                </Botao>
                {entrada && (
                  <a className="pequeno discreto quebra" href={entrada.url} target="_blank" rel="noreferrer">
                    Não abriu? Use este link.
                  </a>
                )}
              </li>
              <li>
                <span>Copie o código que a página mostra no fim e cole aqui.</span>
                <input
                  aria-label="Código da Anthropic"
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value)}
                  disabled={!entrada}
                  autoComplete="off"
                  spellCheck={false}
                  className="mono"
                  maxLength={2000}
                />
              </li>
            </ol>
            <p className="discreto pequeno">
              <Icone nome="cadeado" tamanho={12} className="inline" /> O login fica com o Claude Code, numa
              pasta só desta conta neste servidor. O broto não guarda nem vê o token.
            </p>
          </>
        ) : (
          <Campo
            rotulo="Chave"
            dica={
              tipo === 'anthropic'
                ? 'Do console da Anthropic, começa com sk-ant-.'
                : 'Da plataforma da OpenAI.'
            }
          >
            <input
              value={chave}
              onChange={(e) => setChave(e.target.value)}
              type="password"
              autoComplete="off"
              className="mono"
              required
            />
          </Campo>
        )}
        {erro && (
          <p className="erro-texto" role="alert">
            {erro}
          </p>
        )}
      </form>
    </Modal>
  )
}
