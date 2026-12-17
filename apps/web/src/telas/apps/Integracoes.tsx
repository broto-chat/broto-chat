import type { Integracao } from '@broto/tipos'
import { useCallback, useState } from 'react'
import { api } from '../../cliente/api'
import { useEstado } from '../../cliente/store'
import { useCarrega } from '../../ganchos/carga'
import { avisa } from '../../primitivas/Avisos'
import { Broto } from '../../primitivas/Broto'
import { Botao, BotaoIcone, Campo, quando } from '../../primitivas/base'
import { Esqueleto, Falha } from '../../primitivas/Estados'
import { Icone } from '../../primitivas/Icone'
import { Menu } from '../../primitivas/Menu'
import { Modal } from '../../primitivas/Modal'
import { TelegramSecao } from './Telegram'

/** Copia e avisa. */
const copia = (t: string, o_que: string) => {
  navigator.clipboard?.writeText(t)
  avisa(`${o_que} copiado`)
}

/**
 * Configurações › Apps › Integrações (ADR 0057): apps de fora (robô de suporte, formulário, monitor)
 * que escrevem nos canais escolhidos como eles mesmos, com o próprio token, e marcam agentes com @.
 */
export function Integracoes() {
  const ws = useEstado((e) => e.ws) as string
  // o seletor devolve a lista do estado (mesma referência); o filtro fica fora, senão a tela re-renderiza sem fim
  const conversas = useEstado((e) => e.painel?.conversas)
  const canais = (conversas ?? []).filter((c) => c.tipo === 'canal' && !c.arquivada)
  const [lista, setLista] = useState<Integracao[] | null>(null)
  const [falhou, setFalhou] = useState(false)
  const [nova, setNova] = useState(false)
  const [editando, setEditando] = useState<Integracao | null>(null)
  const [publico, setPublico] = useState(location.origin)
  const carrega = useCallback(() => {
    setFalhou(false)
    api
      .integracoes(ws)
      .then(setLista)
      .catch(() => setFalhou(true))
  }, [ws])
  useCarrega(carrega, [carrega], { aviso: (a) => a.tipo === 'integracoes' })
  useCarrega(
    () =>
      fetch('/api/health')
        .then((r) => r.json())
        .then((j: { publico?: string }) => j.publico && setPublico(j.publico.replace(/\/$/, '')))
        .catch(() => {}),
    [carrega],
  )
  const endereco = `${publico}/api/v1`
  const nomeDoCanal = (id: string) => canais.find((c) => c.id === id)?.nome

  return (
    <>
      <TelegramSecao />
      <section className="onde-chamam">
        <p className="campo-rotulo">Onde os apps chamam</p>
        <div className="comando-copia">
          <code>{endereco}</code>
          <BotaoIcone icone="copiar" rotulo="Copiar o endereço" onClick={() => copia(endereco, 'Endereço')} />
        </div>
      </section>

      {falhou ? (
        <Falha nivel="h3" titulo="Não deu para carregar as integrações" aoTentar={carrega} />
      ) : !lista ? (
        <Esqueleto rotulo="Carregando as integrações" linhas={2} alturaMinima={100} />
      ) : lista.length === 0 ? (
        <div className="vazio-integracoes">
          <Broto cor="bleu" tamanho={72} estado="parado" />
          <h3>Nenhum app ainda</h3>
          <p className="discreto">
            Um robô de suporte, um formulário ou um monitor escreve aqui como ele mesmo, com o próprio token.
          </p>
          <Botao tipo="principal" icone="mais" onClick={() => setNova(true)}>
            Conectar um app
          </Botao>
        </div>
      ) : (
        <section className="grupo-apps">
          <div className="linha">
            <h3>Apps de fora</h3>
            <span className="espaco" />
            <Botao pequeno icone="mais" onClick={() => setNova(true)}>
              Conectar um app
            </Botao>
          </div>
          <ul className="lista-apps">
            {lista.map((i) => (
              <li key={i.id} className="linha-conta">
                <span className="icone-app" style={{ width: 34, height: 34 }} aria-hidden="true">
                  <Icone nome="tomada" tamanho={17} />
                </span>
                <span className="item-textos">
                  <span className="item-nome">{i.nome}</span>
                  <span className="item-sub">
                    {i.canais.length
                      ? `Escreve em ${i.canais
                          .map((c) => nomeDoCanal(c))
                          .filter(Boolean)
                          .map((n) => `#${n}`)
                          .join(', ')}`
                      : 'Sem canal: não escreve em lugar nenhum'}
                  </span>
                  <span className="item-sub">
                    {i.prefixo}… · {i.usadaEm ? `usado ${quando(i.usadaEm)}` : 'nunca usado'}
                  </span>
                </span>
                <Menu
                  rotulo={`Ações de ${i.nome}`}
                  itens={[
                    { rotulo: 'Canais', icone: 'hash', faz: () => setEditando(i) },
                    {
                      rotulo: 'Desconectar',
                      icone: 'lixo',
                      perigo: true,
                      separa: true,
                      faz: async () => {
                        await api
                          .removeIntegracao(ws, i.id)
                          .catch((e) => avisa((e as Error).message, { erro: true }))
                        carrega()
                      },
                    },
                  ]}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      <details className="como-conectar">
        <summary>Como conectar um robô de suporte</summary>
        <p className="discreto pequeno">
          Mande um POST com o token no cabeçalho. Marque um agente com @ para ele ler e responder no canal.
        </p>
        <pre className="mono">{`curl -X POST ${endereco}/mensagens \\
  -H "Authorization: Bearer brti_…" \\
  -H "Content-Type: application/json" \\
  -d '{"canal": "#suporte", "texto": "Chamado 42 aberto. @Seiva pode olhar?"}'`}</pre>
        <p className="discreto pequeno">
          <code>GET {endereco}/canais</code> lista os canais em que o app pode escrever. Até 60 mensagens por
          minuto.
        </p>
      </details>

      {(nova || editando) && (
        <JanelaIntegracao
          ws={ws}
          canais={canais.map((c) => ({ id: c.id, nome: c.nome }))}
          endereco={endereco}
          {...(editando ? { editando } : {})}
          fecha={() => {
            setNova(false)
            setEditando(null)
            carrega()
          }}
        />
      )}
    </>
  )
}

function JanelaIntegracao({
  ws,
  canais,
  endereco,
  editando,
  fecha,
}: {
  ws: string
  canais: { id: string; nome: string }[]
  endereco: string
  editando?: Integracao
  fecha: () => void
}) {
  const [nome, setNome] = useState(editando?.nome ?? '')
  const [escolhidos, setEscolhidos] = useState<string[]>(editando?.canais ?? [])
  const [token, setToken] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const salva = async () => {
    setErro('')
    setOcupado(true)
    try {
      if (editando) {
        await api.mudaIntegracao(ws, editando.id, { nome: nome.trim(), canais: escolhidos })
        fecha()
      } else {
        const r = await api.criaIntegracao(ws, { nome: nome.trim(), canais: escolhidos })
        setToken(r.token)
      }
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }
  return (
    <Modal
      titulo={token ? `${nome} está conectado` : editando ? `Canais de ${editando.nome}` : 'Conectar um app'}
      {...(token ? {} : { texto: 'O app escreve só nos canais que você escolher, com o nome dele.' })}
      fecha={fecha}
      largura="medio"
      rodape={
        token ? (
          <Botao tipo="principal" onClick={fecha}>
            Pronto
          </Botao>
        ) : (
          <>
            <Botao tipo="fantasma" onClick={fecha}>
              Cancelar
            </Botao>
            <Botao tipo="principal" disabled={!nome.trim() || ocupado} onClick={salva}>
              {editando ? 'Salvar' : 'Criar o token'}
            </Botao>
          </>
        )
      }
    >
      {token ? (
        <div className="pilha">
          <p className="discreto">Copie o token agora: ele não aparece de novo.</p>
          <div className="comando-copia">
            <code>{token}</code>
            <BotaoIcone icone="copiar" rotulo="Copiar o token" onClick={() => copia(token, 'Token')} />
          </div>
          <p className="discreto pequeno">Endereço: {endereco}</p>
        </div>
      ) : (
        <div className="pilha">
          {!editando && (
            <Campo rotulo="Nome" dica="Aparece nas mensagens do app, com a marca “app”.">
              <input
                value={nome}
                maxLength={60}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Robô de suporte"
              />
            </Campo>
          )}
          <div>
            <p className="campo-rotulo">Canais em que pode escrever</p>
            {canais.length === 0 ? (
              <p className="discreto pequeno">Crie um canal antes.</p>
            ) : (
              <div className="filtros">
                {canais.map((c) => {
                  const sel = escolhidos.includes(c.id)
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={sel}
                      className={`pilula ${sel ? 'sel' : ''}`}
                      onClick={() => setEscolhidos((x) => (sel ? x.filter((y) => y !== c.id) : [...x, c.id]))}
                    >
                      #{c.nome}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
          {erro && (
            <p className="erro-texto" role="alert">
              {erro}
            </p>
          )}
        </div>
      )}
    </Modal>
  )
}
