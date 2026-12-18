import type { Acesso } from '@broto/tipos'
import { type FormEvent, useState } from 'react'
import { api } from '../../../cliente/api'
import { vai } from '../../../cliente/rota'
import { useEstado } from '../../../cliente/store'
import { avisa } from '../../../primitivas/Avisos'
import { Broto } from '../../../primitivas/Broto'
import { Botao, Etiqueta, Interruptor, quando, Segmentado } from '../../../primitivas/base'
import { IconeApp } from '../../../primitivas/IconeApp'
import { Menu } from '../../../primitivas/Menu'
import { ConectarApp, ESTADO, ListaFerramentas } from '../Apps'
import { AtividadeDaConexao } from './Atividade'
import { chaveDe, OPCOES_ACESSO, ondeRoda, Voltar } from './Hub'
import { RotinaSugerida } from './RotinaSugerida'

export function DetalheConexao({ id, voltar }: { id: string; voltar: () => void }) {
  const ws = useEstado((e) => e.ws) as string
  const c = useEstado((e) => e.painel?.conexoes.find((x) => x.id === id))
  const agentes = useEstado((e) => e.painel?.agentes) ?? []
  const [entrar, setEntrar] = useState('')
  const [apagar, setApagar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [janela, setJanela] = useState<'reconectar' | 'outra' | null>(null)
  const [renomeando, setRenomeando] = useState<string | null>(null)
  const [erroNome, setErroNome] = useState('')
  if (!c)
    return (
      <>
        <Voltar voltar={voltar} />
        <p className="discreto">Essa conexão não existe mais.</p>
      </>
    )
  const info = ESTADO[c.estado]
  const testa = async () => {
    setOcupado(true)
    try {
      const r = await api.testaConexao(ws, c.id)
      if (r.entrar) {
        setEntrar(r.entrar)
        try {
          window.open(r.entrar, '_blank', 'noopener')
        } catch {}
      }
    } finally {
      setOcupado(false)
    }
  }
  const remove = async () => {
    if (!apagar) return setApagar(true)
    try {
      await api.apagaConexao(ws, c.id)
      voltar()
    } catch (e) {
      setApagar(false)
      avisa((e as Error).message, { erro: true })
    }
  }
  const renomeia = async (e: FormEvent) => {
    e.preventDefault()
    const novo = (renomeando ?? '').trim()
    if (!novo || novo === c.nome) return setRenomeando(null)
    try {
      await api.mudaConexao(ws, c.id, { nome: novo })
      setRenomeando(null)
      setErroNome('')
    } catch (x) {
      setErroNome((x as Error).message)
    }
  }
  return (
    <>
      <Voltar voltar={voltar} />
      <header className="detalhe-app-topo">
        <IconeApp app={c.app} nome={c.nome} tamanho={56} />
        <div className="item-textos">
          {renomeando === null ? (
            <h2>{c.nome}</h2>
          ) : (
            <form className="renomear-conexao" onSubmit={renomeia}>
              <input
                aria-label="Nome da conexão"
                value={renomeando}
                maxLength={60}
                onChange={(e) => setRenomeando(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && setRenomeando(null)}
              />
              <Botao pequeno tipo="principal" type="submit">
                Salvar
              </Botao>
              <Botao pequeno tipo="fantasma" onClick={() => setRenomeando(null)}>
                Cancelar
              </Botao>
            </form>
          )}
          {erroNome && <span className="erro-texto">{erroNome}</span>}
          <span className="item-sub">
            <Etiqueta papel={info.papel}>{info.texto}</Etiqueta> {ondeRoda(c)} · desde {quando(c.criadoEm)}
          </span>
          {c.cabecalhos.length > 0 && (
            <span className="item-sub">
              Envia também: <code>{c.cabecalhos.join(', ')}</code>. Para mudar, use Reconectar.
            </span>
          )}
        </div>
        <span className="espaco" />
        <Botao
          pequeno
          icone={c.estado === 'precisa-entrar' ? 'link' : 'ok'}
          onClick={testa}
          disabled={ocupado}
        >
          {c.estado === 'precisa-entrar' ? 'Entrar' : ocupado ? 'Testando…' : 'Testar'}
        </Botao>
        <Interruptor
          rotulo={`${c.nome} ligado`}
          ligado={c.estado !== 'desligada'}
          muda={(v) => api.mudaConexao(ws, c.id, { ligada: v })}
        />
        <Menu
          rotulo={`Mais ações de ${c.nome}`}
          itens={[
            ...(c.autenticacao === 'github-app'
              ? []
              : [{ rotulo: 'Reconectar', icone: 'reiniciar', faz: () => setJanela('reconectar') }]),
            { rotulo: 'Renomear', icone: 'lapis', faz: () => setRenomeando(c.nome) },
            ...(c.autenticacao === 'github-app'
              ? []
              : [
                  {
                    rotulo: `Adicionar outra conta do ${c.nome}`,
                    icone: 'mais',
                    faz: () => setJanela('outra'),
                  },
                ]),
            {
              rotulo: 'Desconectar',
              icone: 'lixo',
              perigo: true,
              separa: true,
              faz: () => {
                setApagar(true)
                requestAnimationFrame(() =>
                  document.getElementById('remover-conexao')?.scrollIntoView({ block: 'center' }),
                )
              },
            },
          ]}
        />
      </header>
      {janela === 'reconectar' && <ConectarApp app={c.app} reconectar={c} fecha={() => setJanela(null)} />}
      {janela === 'outra' && <ConectarApp app={c.app} base={c} fecha={() => setJanela(null)} />}
      {c.erro && c.estado !== 'ligada' && <p className="papel-texto-erro">{c.erro}</p>}
      <RotinaSugerida conexao={c} />
      {entrar && (
        <p>
          <a href={entrar} target="_blank" rel="noreferrer">
            Abrir a página de entrada
          </a>
        </p>
      )}
      {c.autenticacao === 'github-app' && (
        <p className="discreto pequeno">
          Usa o app do GitHub deste servidor.{' '}
          <button type="button" className="link-botao" onClick={() => vai(`/w/${ws}/ajustes/apps/github`)}>
            Gerenciar o app
          </button>
        </p>
      )}

      <section className="grupo-apps">
        <h3>Quem usa</h3>
        <ul className="lista-acessos">
          {agentes.map((a) => (
            <li key={a.id}>
              <Broto cor={a.cor} agenteId={a.id} expressao={a.expressao} tamanho={26} />
              <span className="item-textos">
                <span className="item-nome">{a.nome}</span>
                {a.funcao && <span className="item-sub">{a.funcao}</span>}
              </span>
              <Segmentado<Acesso>
                rotulo={`Acesso de ${a.nome} ao ${c.nome}`}
                valor={a.acessos[chaveDe(c)] ?? 'nenhum'}
                opcoes={OPCOES_ACESSO.map((o) => ({ valor: o.valor, texto: o.rotulo }))}
                muda={(v) =>
                  void api
                    .mudaAgente(ws, a.id, { acessos: { ...a.acessos, [chaveDe(c)]: v } })
                    .catch((e) => avisa((e as Error).message, { erro: true }))
                }
              />
            </li>
          ))}
        </ul>
      </section>

      <AtividadeDaConexao conexao={c} />

      <section className="grupo-apps">
        <h3>
          {c.ferramentas.length} {c.ferramentas.length === 1 ? 'ferramenta' : 'ferramentas'}
        </h3>
        {c.ferramentas.length ? (
          <ListaFerramentas conexao={c} />
        ) : (
          <p className="discreto">Teste a conexão para ver as ferramentas.</p>
        )}
      </section>

      <section className="grupo-apps" id="remover-conexao">
        <Botao pequeno tipo={apagar ? 'perigo' : 'fantasma'} icone="lixo" onClick={remove}>
          {apagar ? `Confirmar: remover ${c.nome}` : 'Remover a conexão'}
        </Botao>
      </section>
    </>
  )
}
