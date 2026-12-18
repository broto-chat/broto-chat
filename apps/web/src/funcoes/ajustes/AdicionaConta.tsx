import type { ContaIa } from '@broto/tipos'
import { type FormEvent, useRef, useState } from 'react'
import { api } from '../../cliente/api'
import { useCancelaEntradaAoSair } from '../../ganchos/contas'
import { Botao, Campo, Segmentado } from '../../primitivas/base'
import { Icone } from '../../primitivas/Icone'
import { Logo } from '../../primitivas/Logo'
import { Modal } from '../../primitivas/Modal'
import { AdicionaContaCodex } from './AdicionaContaCodex'

type Tipo = 'claude' | 'codex' | 'anthropic' | 'openai' | 'compativel' | 'local'

const VERDE_OPENAI = '#10a37f'

const TIPOS: { id: Tipo; nome: string; texto: string; logo: string; letra: string; cor: string }[] = [
  {
    id: 'claude',
    nome: 'Conta Claude',
    texto: 'Seu plano Pro ou Max, pelo login da Anthropic',
    logo: 'claude',
    letra: 'C',
    cor: '#d97757',
  },
  {
    id: 'codex',
    nome: 'Conta Codex',
    texto: 'Seu plano do ChatGPT ou uma chave da OpenAI, pelo Codex',
    logo: 'openai',
    letra: 'X',
    cor: VERDE_OPENAI,
  },
  {
    id: 'anthropic',
    nome: 'Chave da Anthropic',
    texto: 'API paga por uso (sk-ant-…)',
    logo: 'anthropic',
    letra: 'A',
    cor: '#d97757',
  },
  {
    id: 'openai',
    nome: 'Chave da OpenAI',
    texto: 'API paga por uso, modelos GPT',
    logo: 'openai',
    letra: 'O',
    cor: VERDE_OPENAI,
  },
  {
    id: 'compativel',
    nome: 'Compatível com OpenAI',
    texto: 'OpenRouter, Groq e outros, por endereço https',
    logo: 'openrouter',
    letra: 'R',
    cor: '#6467f2',
  },
  {
    id: 'local',
    nome: 'Modelo local',
    texto: 'Ollama ou LM Studio nesta máquina, sem nuvem',
    logo: 'ollama',
    letra: 'L',
    cor: '#a3a3a3',
  },
]

const enderecoCurto = (u: string) => u.replace(/^https?:\/\//, '').replace(/\/.*$/, '') || 'Compatível'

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
  const [tipo, setTipo] = useState<Tipo | null>(
    reentra ? (reentra.provedor === 'codex' ? 'codex' : 'claude') : null,
  )
  const [endereco, setEndereco] = useState('')
  const [runtime, setRuntime] = useState<'ollama' | 'lmstudio'>('ollama')
  const [modelo, setModelo] = useState('')
  const [apelido, setApelido] = useState('')
  const [chave, setChave] = useState('')
  const [codigo, setCodigo] = useState('')
  const [entrada, setEntrada] = useState<{ id: string; url: string } | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const aberta = useRef<string | null>(null)
  useCancelaEntradaAoSair(ws, (w) => {
    if (aberta.current) void api.cancelaEntradaClaude(w, aberta.current).catch(() => {})
  })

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
      } else if (tipo === 'local') {
        conta = await api.criaContaIa(ws, {
          provedor: 'ollama',
          apelido: apelido.trim() || (runtime === 'lmstudio' ? 'LM Studio' : 'Ollama'),
          runtime,
          enderecoBase:
            endereco.trim() ||
            (runtime === 'lmstudio' ? 'http://localhost:1234/v1' : 'http://localhost:11434/v1'),
          ...(modelo.trim() ? { modelo: modelo.trim() } : {}),
          ...(chave.trim() ? { credencial: chave.trim() } : {}),
        })
      } else if (tipo) {
        conta = await api.criaContaIa(ws, {
          provedor: tipo === 'anthropic' ? 'anthropic' : 'openai',
          apelido:
            apelido.trim() ||
            (tipo === 'anthropic' ? 'Anthropic' : tipo === 'openai' ? 'OpenAI' : enderecoCurto(endereco)),
          credencial: chave.trim(),
          ...(tipo === 'compativel' ? { enderecoBase: endereco.trim() } : {}),
        })
      } else return
      pronta(conta)
      fecha()
    } catch (x) {
      setErro((x as Error).message)
      if (tipo === 'claude') {
        aberta.current = null
        setEntrada(null)
        setCodigo('')
      }
    } finally {
      setOcupado(false)
    }
  }

  if (tipo === 'codex')
    return (
      <AdicionaContaCodex
        ws={ws}
        fecha={fecha}
        pronta={pronta}
        reentra={reentra}
        volta={reentra ? undefined : () => setTipo(null)}
      />
    )
  const claude = tipo === 'claude'
  const podeEnviar = claude
    ? Boolean(entrada && codigo.trim())
    : tipo === 'local'
      ? true
      : tipo === 'compativel'
        ? Boolean(chave.trim() && endereco.trim())
        : Boolean(chave.trim())
  const escolhido = TIPOS.find((t) => t.id === tipo)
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
          {tipo && !reentra ? (
            <Botao
              tipo="fantasma"
              onClick={() => {
                setTipo(null)
                setErro('')
              }}
            >
              Voltar
            </Botao>
          ) : (
            <Botao tipo="fantasma" onClick={fecha}>
              Cancelar
            </Botao>
          )}
          {tipo && (
            <Botao tipo="principal" type="submit" form="adiciona-conta" disabled={!podeEnviar || ocupado}>
              {ocupado ? 'Conferindo…' : 'Conectar'}
            </Botao>
          )}
        </>
      }
    >
      {!tipo ? (
        <ul className="tipos-conta">
          {TIPOS.map((t) => (
            <li key={t.id}>
              <button type="button" className="linha-app" onClick={() => setTipo(t.id)}>
                <span
                  className="icone-app"
                  style={{ width: 38, height: 38, '--cor-app': t.cor } as never}
                  aria-hidden="true"
                >
                  {Logo({ id: t.logo, tamanho: 20 }) ?? t.letra}
                </span>
                <span className="item-textos">
                  <span className="item-nome">{t.nome}</span>
                  <span className="item-sub">{t.texto}</span>
                </span>
                <Icone nome="direita" tamanho={16} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <form id="adiciona-conta" className="pilha" onSubmit={envia}>
          {escolhido && !reentra && (
            <p className="tipo-escolhido">
              <span
                className="icone-app"
                style={{ width: 28, height: 28, '--cor-app': escolhido.cor } as never}
                aria-hidden="true"
              >
                {Logo({ id: escolhido.logo, tamanho: 15 }) ?? escolhido.letra}
              </span>
              <strong>{escolhido.nome}</strong>
            </p>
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
                    <a
                      className="pequeno discreto quebra"
                      href={entrada.url}
                      target="_blank"
                      rel="noreferrer"
                    >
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
            <>
              {tipo === 'local' && (
                <div>
                  <p className="campo-rotulo">Onde roda</p>
                  <Segmentado
                    rotulo="Onde roda"
                    valor={runtime}
                    opcoes={[
                      { valor: 'ollama', texto: 'Ollama' },
                      { valor: 'lmstudio', texto: 'LM Studio' },
                    ]}
                    muda={setRuntime}
                  />
                </div>
              )}
              {(tipo === 'compativel' || tipo === 'local') && (
                <Campo
                  rotulo="Endereço"
                  dica={
                    tipo === 'local'
                      ? 'Endereço compatível com OpenAI. Em branco, o padrão do programa nesta máquina.'
                      : 'O endereço da API, com https. Ex.: https://openrouter.ai/api/v1'
                  }
                >
                  <input
                    value={endereco}
                    onChange={(e) => setEndereco(e.target.value)}
                    className="mono"
                    placeholder={
                      tipo === 'local'
                        ? runtime === 'lmstudio'
                          ? 'http://localhost:1234/v1'
                          : 'http://localhost:11434/v1'
                        : 'https://'
                    }
                    required={tipo === 'compativel'}
                  />
                </Campo>
              )}
              {tipo === 'local' && (
                <Campo rotulo="Modelo" dica="Um modelo já baixado. Opcional.">
                  <input
                    value={modelo}
                    onChange={(e) => setModelo(e.target.value)}
                    className="mono"
                    placeholder="llama3.2"
                  />
                </Campo>
              )}
              <Campo
                rotulo={tipo === 'local' ? 'Chave (opcional)' : 'Chave'}
                dica={
                  tipo === 'anthropic'
                    ? 'Do console da Anthropic, começa com sk-ant-.'
                    : tipo === 'openai'
                      ? 'Da plataforma da OpenAI.'
                      : tipo === 'compativel'
                        ? 'A chave do serviço. Fica cifrada no cofre.'
                        : 'Só se o programa local pedir.'
                }
              >
                <input
                  value={chave}
                  onChange={(e) => setChave(e.target.value)}
                  type="password"
                  autoComplete="off"
                  className="mono"
                  required={tipo !== 'local'}
                />
              </Campo>
            </>
          )}
          {erro && (
            <p className="erro-texto" role="alert">
              {erro}
            </p>
          )}
        </form>
      )}
    </Modal>
  )
}
