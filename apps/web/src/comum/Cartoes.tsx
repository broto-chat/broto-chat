import { type Aprovacao, contaEnquete, type Parte } from '@broto/tipos'
import { type CSSProperties, useState } from 'react'
import { api, erroDaDecisao } from '../cliente/api'
import { vai } from '../cliente/rota'
import { useEstado } from '../cliente/store'
import { BotaoAprovar, type ComoAprovou } from '../primitivas/BotaoAprovar'
import { Botao, Etiqueta, hora } from '../primitivas/base'
import { faltaPara } from '../primitivas/faltaPara'
import { Icone } from '../primitivas/Icone'
import { Texto } from '../primitivas/Texto'
import { FormAjudaTela } from './AjudaNaTela'
import { DesfazerMudanca } from './Gestao'
import { atualiza, RISCO } from './pecas'

export function FormSegredo({ aprovacao, compacto }: { aprovacao: Aprovacao; compacto?: boolean }) {
  const ws = useEstado((e) => e.ws) as string
  const args = aprovacao.argumentos as { tipo?: string; nome?: string; site?: string; motivo?: string }
  const login = args.tipo === 'login'
  const [usuario, setUsuario] = useState('')
  const [valor, setValor] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const guarda = async () => {
    if (!valor) return
    setOcupado(true)
    setErro('')
    try {
      await api.guardaSegredo(ws, aprovacao.id, valor, login ? usuario : undefined, aprovacao.versao)
      setValor('')
    } catch (e) {
      setErro(erroDaDecisao(e, atualiza, (e as Error).message))
    } finally {
      setOcupado(false)
    }
  }
  const recusa = async () => {
    setOcupado(true)
    await api
      .decide(ws, aprovacao.id, 'recusada', false, undefined, aprovacao.versao)
      .catch((e) => setErro(erroDaDecisao(e, atualiza, (e as Error).message)))
    setOcupado(false)
  }
  return (
    <form
      className={`form-segredo ${compacto ? 'compacto' : ''}`}
      onSubmit={(e) => {
        e.preventDefault()
        guarda()
      }}
    >
      {!compacto && (
        <p className="discreto pequeno">
          <Icone nome="cadeado" tamanho={12} /> {login ? 'Login' : 'Chave'} <code>{args.nome}</code>
          {args.site ? ` · ${args.site}` : ''}
          {args.motivo ? ` · ${args.motivo}` : ''}
        </p>
      )}
      <div className="linha form-segredo-campos">
        {login && (
          <input
            className="campo"
            placeholder="usuário"
            autoComplete="off"
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            aria-label="Usuário"
          />
        )}
        <input
          className="campo"
          type="password"
          placeholder={login ? 'senha' : 'valor da chave'}
          autoComplete="new-password"
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          aria-label={login ? 'Senha' : 'Valor da chave'}
        />
      </div>
      <div className="linha">
        <span className="discreto pequeno">Vai direto para o cofre; o agente nunca vê.</span>
        <span className="espaco" />
        <Botao pequeno tipo="fantasma" disabled={ocupado} onClick={recusa}>
          Recusar
        </Botao>
        <Botao pequeno tipo="principal" icone="cadeado" disabled={ocupado || !valor} type="submit">
          Guardar no cofre
        </Botao>
      </div>
      {erro && <p className="erro-texto">{erro}</p>}
    </form>
  )
}

export function CartaoEnquete({
  mensagemId,
  parte,
}: {
  mensagemId: string
  parte: Extract<Parte, { tipo: 'enquete' }>
}) {
  const ws = useEstado((e) => e.ws) as string
  const membros = useEstado((e) => e.painel?.membros) ?? []
  const eu = useEstado((e) => e.conta?.pessoa?.id) ?? ''
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const aberta = !parte.fechada && parte.fechaEm > Date.now()
  const { porOpcao, votantes } = contaEnquete(parte)
  const meus = parte.votos[eu] ?? []
  const maior = Math.max(1, ...porOpcao.map((x) => x.length))
  const nome = (id: string) => (id === eu ? 'você' : (membros.find((p) => p.id === id)?.nome ?? 'alguém'))
  const vota = async (i: number) => {
    if (!aberta || ocupado) return
    const marcado = meus.includes(i)
    const novos = parte.multipla ? (marcado ? meus.filter((x) => x !== i) : [...meus, i]) : marcado ? [] : [i]
    setOcupado(true)
    setErro('')
    try {
      await api.vota(ws, mensagemId, novos)
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }
  return (
    <fieldset className={`cartao-enquete ${aberta ? '' : 'fechada'}`}>
      <legend className="escolhas-pergunta">{parte.pergunta}</legend>
      <div className="enquete-opcoes">
        {parte.opcoes.map((o, i) => {
          const quem = porOpcao[i] ?? []
          const marcada = meus.includes(i)
          const venceu = !aberta && quem.length === maior && quem.length > 0
          return (
            <button
              key={o}
              type="button"
              className={`enquete-opcao ${marcada ? 'marcada' : ''} ${venceu ? 'venceu' : ''}`}
              disabled={!aberta || ocupado}
              aria-pressed={marcada}
              title={quem.length ? quem.map(nome).join(', ') : 'Ninguém ainda'}
              onClick={() => vota(i)}
              style={{ '--parte': `${(quem.length / maior) * 100}%` } as CSSProperties}
            >
              <span className="enquete-barra" aria-hidden="true" />
              <span className="enquete-marca" aria-hidden="true">
                {marcada && <Icone nome="ok" tamanho={12} />}
              </span>
              <span className="enquete-texto">{o}</span>
              <span className="enquete-conta">{quem.length}</span>
            </button>
          )
        })}
      </div>
      <p className="escolhas-rodape">
        {votantes} {votantes === 1 ? 'voto' : 'votos'}
        {parte.multipla ? ' · mais de uma opção' : ''} ·{' '}
        {aberta ? `fecha em ${faltaPara(parte.fechaEm)}` : 'encerrada; o resultado foi para o agente'}
      </p>
      {erro && <p className="erro-texto">{erro}</p>}
    </fieldset>
  )
}

export function CartaoEscolhas({
  mensagemId,
  parte,
}: {
  mensagemId: string
  parte: Extract<Parte, { tipo: 'escolhas' }>
}) {
  const ws = useEstado((e) => e.ws) as string
  const membros = useEstado((e) => e.painel?.membros) ?? []
  const eu = useEstado((e) => e.conta?.pessoa?.id)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const r = parte.resposta
  const escolhe = async (i: number) => {
    if (r || ocupado) return
    setOcupado(true)
    setErro('')
    try {
      await api.escolhe(ws, mensagemId, i)
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }
  const quem = r
    ? r.pessoaId === eu
      ? 'você'
      : (membros.find((p) => p.id === r.pessoaId)?.nome ?? 'alguém')
    : ''
  return (
    <fieldset
      className={`cartao-escolhas ${r ? 'respondido' : ''}`}
      onKeyDown={(e) => {
        const n = Number(e.key)
        if (!r && n >= 1 && n <= parte.opcoes.length && !e.metaKey && !e.ctrlKey && !e.altKey) {
          e.preventDefault()
          escolhe(n - 1)
        }
      }}
    >
      <legend className="escolhas-pergunta">{parte.pergunta}</legend>
      <div className="escolhas-opcoes">
        {parte.opcoes.map((o, i) => {
          const marcada = r?.opcao === i
          return (
            <button
              key={o}
              type="button"
              className={`escolha ${marcada ? 'marcada' : ''}`}
              disabled={Boolean(r) || ocupado}
              aria-pressed={r ? marcada : undefined}
              onClick={() => escolhe(i)}
            >
              <span className="escolha-numero" aria-hidden="true">
                {marcada ? <Icone nome="ok" tamanho={12} /> : i + 1}
              </span>
              <span>{o}</span>
            </button>
          )
        })}
      </div>
      {r ? (
        <p className="escolhas-rodape">
          Respondido por {quem} · {hora(r.em)}
        </p>
      ) : (
        <p className="escolhas-rodape">
          {ocupado ? 'Enviando…' : `Toque numa opção ou tecle 1–${parte.opcoes.length}`}
        </p>
      )}
      {erro && <p className="erro-texto">{erro}</p>}
    </fieldset>
  )
}

export function FormPergunta({ aprovacao }: { aprovacao: Aprovacao }) {
  const ws = useEstado((e) => e.ws) as string
  const args = aprovacao.argumentos as { opcoes?: unknown; outra?: unknown }
  const opcoes = Array.isArray(args.opcoes) ? args.opcoes.map(String).slice(0, 5) : []
  const livre = args.outra !== false
  const [texto, setTexto] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const responde = async (r: string) => {
    if (!r.trim()) return
    setOcupado(true)
    setErro('')
    try {
      await api.responde(ws, aprovacao.id, r.trim(), aprovacao.versao)
    } catch (e) {
      setErro(erroDaDecisao(e, atualiza, (e as Error).message))
    } finally {
      setOcupado(false)
    }
  }
  const pula = async () => {
    setOcupado(true)
    await api
      .decide(ws, aprovacao.id, 'recusada', false, undefined, aprovacao.versao)
      .catch((e) => setErro(erroDaDecisao(e, atualiza, (e as Error).message)))
    setOcupado(false)
  }
  return (
    <form
      className="form-pergunta"
      onSubmit={(e) => {
        e.preventDefault()
        responde(texto)
      }}
    >
      <div className="opcoes-pergunta">
        {opcoes.map((o) => (
          <Botao key={o} pequeno disabled={ocupado} onClick={() => responde(o)}>
            {o}
          </Botao>
        ))}
      </div>
      <div className="linha">
        {livre && (
          <input
            className="campo"
            placeholder="Ou escreva outra resposta"
            aria-label="Outra resposta"
            value={texto}
            maxLength={2000}
            onChange={(e) => setTexto(e.target.value)}
          />
        )}
        {livre && texto.trim() && (
          <Botao pequeno tipo="principal" type="submit" disabled={ocupado}>
            Responder
          </Botao>
        )}
        <span className="espaco" />
        <Botao pequeno tipo="fantasma" disabled={ocupado} onClick={pula}>
          Não responder
        </Botao>
      </div>
      {erro && <p className="erro-texto">{erro}</p>}
    </form>
  )
}

export function CartaoFala({ parte }: { parte: Extract<Parte, { tipo: 'fala' }> }) {
  const ws = useEstado((e) => e.ws) as string
  return (
    <button type="button" className="cartao-fala" onClick={() => vai(`/w/${ws}/c/${parte.conversaId}`)}>
      <Icone nome="conversa" tamanho={14} />
      <span>
        Falou {parte.onde.startsWith('#') ? 'em' : 'com'} <strong>{parte.onde}</strong>
      </span>
      <Icone nome="direita" tamanho={14} />
    </button>
  )
}

const FORMULARIO_PROPRIO = new Set(['cofre_pedir', 'perguntar', 'pedir_ajuda_na_tela'])

export function CartaoAprovacao({
  aprovacao,
  compacto,
  abrir,
}: {
  aprovacao: Aprovacao
  compacto?: boolean
  abrir?: (() => void) | undefined
}) {
  const ws = useEstado((e) => e.ws) as string
  const agente = useEstado((e) => e.painel?.agentes.find((a) => a.id === aprovacao.agenteId))
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const decide = async (d: 'aprovada' | 'recusada', sempre = false, como?: ComoAprovou, trabalho = false) => {
    setOcupado(true)
    setErro('')
    try {
      await api.decide(ws, aprovacao.id, d, sempre, como, aprovacao.versao, trabalho)
    } catch (e) {
      setErro(erroDaDecisao(e, atualiza, (e as Error).message))
    } finally {
      setOcupado(false)
    }
  }
  const decidida = aprovacao.estado !== 'pendente'
  return (
    <div className={`cartao-aprovacao ${decidida ? 'decidida' : ''} ${compacto ? 'compacto' : ''}`}>
      <div className="linha">
        {decidida ? (
          <Etiqueta
            papel={aprovacao.estado === 'aprovada' ? 'pronto' : 'erro'}
            icone={aprovacao.estado === 'aprovada' ? 'ok' : 'x'}
          >
            {aprovacao.ferramenta === 'perguntar'
              ? aprovacao.estado === 'aprovada'
                ? 'respondida'
                : 'sem resposta'
              : aprovacao.ferramenta === 'pedir_ajuda_na_tela'
                ? aprovacao.estado === 'aprovada'
                  ? 'feito'
                  : 'não deu'
                : aprovacao.estado === 'aprovada'
                  ? 'aprovado'
                  : 'recusado'}
          </Etiqueta>
        ) : aprovacao.ferramenta === 'perguntar' ? (
          <Etiqueta papel="ia">pergunta</Etiqueta>
        ) : aprovacao.ferramenta === 'pedir_ajuda_na_tela' ? (
          <Etiqueta papel="ia" icone="computador">
            precisa de você na tela
          </Etiqueta>
        ) : (
          <Etiqueta papel="risco" icone="cadeado">
            {RISCO[aprovacao.risco]}
          </Etiqueta>
        )}
        <span className="discreto">
          {agente?.nome ?? 'Agente'} · {hora(aprovacao.criadoEm)}
        </span>
        {abrir && (
          <>
            <span className="espaco" />
            <button type="button" className="link-botao pequeno" onClick={abrir}>
              Ver na conversa
            </button>
          </>
        )}
      </div>
      <p className="aprovacao-titulo">
        <Texto texto={aprovacao.titulo} />
      </p>
      {aprovacao.resumo && <p className="aprovacao-resumo">{aprovacao.resumo}</p>}
      {aprovacao.motivo && (
        <p className="pedido-motivo">
          <Icone nome="escudo" tamanho={12} /> Pediu porque: {aprovacao.motivo}
        </p>
      )}
      {!decidida && aprovacao.ferramenta === 'cofre_pedir' && <FormSegredo aprovacao={aprovacao} />}
      {!decidida && aprovacao.ferramenta === 'perguntar' && <FormPergunta aprovacao={aprovacao} />}
      {!decidida && aprovacao.ferramenta === 'pedir_ajuda_na_tela' && <FormAjudaTela aprovacao={aprovacao} />}
      {decidida && aprovacao.resposta && aprovacao.resposta !== 'feito' && (
        <p className="aprovacao-resumo">
          Resposta: <strong>{aprovacao.resposta}</strong>
        </p>
      )}
      {!decidida && !FORMULARIO_PROPRIO.has(aprovacao.ferramenta) && (
        <div className="linha">
          <BotaoAprovar
            pequeno
            irreversivel={aprovacao.irreversivel}
            disabled={ocupado}
            onAprova={(como) => decide('aprovada', false, como)}
          />
          <Botao pequeno disabled={ocupado} onClick={() => decide('recusada')}>
            Recusar
          </Botao>
          <span className="espaco" />
          {aprovacao.liberavel && !aprovacao.irreversivel && (
            <Botao
              tipo="fantasma"
              pequeno
              disabled={ocupado}
              onClick={() => decide('aprovada', false, undefined, true)}
              title="Aprova este pedido e o que vier deste mesmo trabalho e possa ser desfeito"
            >
              Aprovar o resto deste trabalho
            </Botao>
          )}
          {aprovacao.liberavel && !aprovacao.irreversivel && (
            <Botao
              tipo="fantasma"
              pequeno
              disabled={ocupado}
              onClick={() => decide('aprovada', true)}
              title="Esta ferramenta não pede mais aprovação para este agente"
            >
              Aprovar sempre
            </Botao>
          )}
        </div>
      )}
      {erro && <p className="erro-texto">{erro}</p>}
    </div>
  )
}

export function CartaoEntrega({ parte }: { parte: Extract<Parte, { tipo: 'entrega' }> }) {
  const ws = useEstado((e) => e.ws) as string
  return (
    <div className="cartao-entrega">
      <span className="entrega-icone">
        <Icone nome="arquivo" tamanho={20} />
      </span>
      <span className="entrega-textos">
        <span className="entrega-tipo">{parte.formato.toUpperCase()}</span>
        <span className="entrega-titulo">{parte.titulo}</span>
        {parte.resumo && <span className="entrega-resumo">{parte.resumo}</span>}
      </span>
      <a
        className="botao botao-secundario botao-p"
        href={api.urlEntrega(ws, parte.entregaId)}
        target="_blank"
        rel="noreferrer"
      >
        Abrir
      </a>
    </div>
  )
}

export function CartaoMemoria({ parte }: { parte: Extract<Parte, { tipo: 'memoria' }> }) {
  const ws = useEstado((e) => e.ws) as string
  const [esquecida, setEsquecida] = useState(false)
  return (
    <div className={`cartao-memoria ${esquecida ? 'esquecida' : ''}`}>
      <Icone nome="memoria" tamanho={15} />
      <span className="item-textos">
        <span className="memoria-rotulo">{esquecida ? 'Esqueci' : 'Guardei na memória'}</span>
        <span>{parte.texto}</span>
      </span>
      {!esquecida && (
        <button
          type="button"
          className="link-botao pequeno"
          onClick={async () => {
            await api.apagaMemoria(ws, parte.memoriaId).catch(() => {})
            setEsquecida(true)
          }}
        >
          Esquecer
        </button>
      )}
    </div>
  )
}

export function CartaoPagina({ parte }: { parte: Extract<Parte, { tipo: 'pagina' }> }) {
  const ws = useEstado((e) => e.ws) as string
  return (
    <button
      type="button"
      className="cartao-pagina"
      onClick={() => vai(`/w/${ws}/biblioteca/wiki/${parte.paginaId}`)}
    >
      <Icone nome="biblioteca" tamanho={15} />
      <span className="item-textos">
        <span className="memoria-rotulo">{parte.nova ? 'Nova nota no cérebro' : 'Atualizei o cérebro'}</span>
        <span>{parte.titulo}</span>
      </span>
      <Icone nome="direita" tamanho={14} />
    </button>
  )
}

export function CartaoMudanca({ parte }: { parte: Extract<Parte, { tipo: 'mudanca' }> }) {
  const [desfeita, setDesfeita] = useState(Boolean(parte.desfeita))
  return (
    <div className={`cartao-mudanca ${desfeita ? 'desfeita' : ''}`}>
      <span className="mudanca-titulo">
        {desfeita
          ? 'Desfeito'
          : parte.acao === 'apagar'
            ? 'Removeu'
            : parte.acao === 'criar' ||
                (!parte.acao && (parte.titulo.startsWith('agente ') || parte.titulo.startsWith('rotina ')))
              ? 'Criou'
              : 'Mudou'}
        : {parte.titulo}
      </span>
      <span className="mudanca-linha antes">
        <span>antes</span>
        <code>{parte.antes}</code>
      </span>
      <span className="mudanca-linha depois">
        <span>depois</span>
        <code>{parte.depois}</code>
      </span>
      {parte.motivo && <span className="mudanca-motivo">{parte.motivo}</span>}
      {!desfeita && <DesfazerMudanca parte={parte} aoDesfazer={() => setDesfeita(true)} />}
    </div>
  )
}
