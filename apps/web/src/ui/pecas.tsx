import type { Agente, Aprovacao, Mensagem as Msg, Parte, Passo } from '@broto/tipos'
import { contaEnquete } from '@broto/tipos'
import type { CSSProperties } from 'react'
import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { api, erroDaDecisao } from '../api'
import { vai } from '../rota'
import { recarrega, useEstado } from '../store'
import { FormAjudaTela } from './AjudaNaTela'
import { BotaoAprovar, type ComoAprovou } from './BotaoAprovar'
import { Broto } from './Broto'
import { Botao, Etiqueta, hora, horaMensagem, iniciais } from './base'
import { CartaoDelegacao } from './Delegacao'
import { ErroConta } from './ErroConta'
import { faltaPara } from './faltaPara'
import { CartaoProposta, DesfazerMudanca } from './Gestao'
import { Icone } from './Icone'
import { nomeDoModelo } from './Modelo'
import { Texto } from './Texto'

/** 409 na aprovação: traz o pedido na versão nova (#557) */
const atualiza = () => recarrega().catch(() => {})

const RISCO: Record<Aprovacao['risco'], string> = {
  baixo: 'pede aprovação',
  medio: 'pede aprovação',
  alto: 'ação de risco',
}

/**
 * O agente pediu um login ou uma chave: a pessoa digita aqui e o valor vai direto para o cofre.
 * Nada do que se digita volta para a conversa nem para o modelo.
 */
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

/** Uma pergunta do agente: as opções para tocar e, se ele deixar, uma resposta escrita. */
/**
 * Enquete do agente (ADR 0078): cada pessoa da conversa vota (de novo, para trocar; no mesmo,
 * para tirar). As barras mostram quantos votaram em cada opção e quem, ao passar o mouse.
 */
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

/**
 * Opções no fim de uma resposta (ADR 0064): um toque responde, a escolha vai como mensagem da
 * pessoa, e o cartão mostra para todos o que foi escolhido e por quem. Teclas 1 a 6 escolhem.
 */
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

/** O agente falou fora desta conversa: num canal ou com uma pessoa; leva até lá. */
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

/** Pedidos com resposta própria no cartão, em vez de Aprovar e Recusar. */
const FORMULARIO_PROPRIO = new Set(['cofre_pedir', 'perguntar', 'pedir_ajuda_na_tela'])

export function CartaoAprovacao({
  aprovacao,
  compacto,
  abrir,
}: {
  aprovacao: Aprovacao
  compacto?: boolean
  /** abre a conversa onde o pedido foi feito */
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

/** O agente guardou algo na memória; dá para esquecer ali mesmo. */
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

/** O agente escreveu no cérebro do time; abre a nota. */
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

/** O que um agente mudou sozinho (numa configuração, numa rotina), com antes e depois. */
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

export function Passos({ itens, aberto: inicial }: { itens: Passo[]; aberto: boolean }) {
  const [aberto, setAberto] = useState(inicial)
  const icone = { feito: 'ok', rodando: 'relogio', falhou: 'x', esperando: 'cadeado' }
  return (
    <div className="passos">
      <button
        type="button"
        className="passos-botao"
        aria-expanded={aberto}
        onClick={() => setAberto((v) => !v)}
      >
        Como fiz · {itens.length} {itens.length === 1 ? 'passo' : 'passos'}{' '}
        <Icone nome={aberto ? 'baixo' : 'direita'} tamanho={13} />
      </button>
      {aberto && (
        <ol>
          {itens.map((p, i) => (
            <li key={i} className={`passo passo-${p.estado}`}>
              <Icone nome={icone[p.estado]} tamanho={14} />
              <Texto texto={p.texto} />
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

export function Autor({
  tipo,
  id,
  tamanho = 34,
}: {
  tipo: Msg['autorTipo']
  id: string | null
  tamanho?: number
}) {
  const agente = useEstado((e) =>
    tipo === 'agente' ? e.painel?.agentes.find((a) => a.id === id) : undefined,
  )
  const pessoa = useEstado((e) =>
    tipo === 'pessoa' ? e.painel?.membros.find((m) => m.id === id) : undefined,
  )
  if (agente)
    return (
      <Broto
        cor={agente.cor}
        estado={agente.estado}
        expressao={agente.expressao}
        agenteId={agente.id}
        tamanho={tamanho}
      />
    )
  if (tipo === 'integracao')
    return (
      <span
        className="avatar-pessoa avatar-app"
        style={{ width: tamanho, height: tamanho }}
        title="App de fora"
      >
        <Icone nome="tomada" tamanho={tamanho * 0.5} />
      </span>
    )
  return (
    <span className="avatar-pessoa" style={{ width: tamanho, height: tamanho }}>
      {iniciais(pessoa?.nome ?? '?')}
    </span>
  )
}

export function nomeDoAutor(
  m: Msg,
  agentes: Agente[],
  membros: { id: string; nome: string }[],
  integracoes: { id: string; nome: string }[] = [],
) {
  if (m.autorTipo === 'agente') return agentes.find((a) => a.id === m.autorId)?.nome ?? 'Agente'
  if (m.autorTipo === 'pessoa') return membros.find((p) => p.id === m.autorId)?.nome ?? 'Pessoa'
  if (m.autorTipo === 'integracao') return integracoes.find((p) => p.id === m.autorId)?.nome ?? 'App'
  return 'broto.chat'
}

export function Mensagem({
  m,
  aprovacoes,
  abreThread,
  comoFizAberto,
  agrupada,
}: {
  m: Msg
  aprovacoes: Aprovacao[]
  abreThread?: (id: string) => void
  comoFizAberto: boolean
  agrupada?: boolean
}) {
  const painel = useEstado((e) => e.painel)
  const conta = useEstado((e) => e.conta)
  if (!painel) return null
  const nome = nomeDoAutor(m, painel.agentes, painel.membros, painel.integracoes)
  const eu = conta?.pessoa?.nome.split(' ')[0]?.toLowerCase()
  return (
    <article className={`mensagem ${agrupada ? 'agrupada' : ''}`}>
      <div className="mensagem-avatar">{!agrupada && <Autor tipo={m.autorTipo} id={m.autorId} />}</div>
      <div className="mensagem-corpo">
        {!agrupada && (
          <header>
            <span className="autor">{nome}</span>
            <time dateTime={new Date(m.criadoEm).toISOString()}>{horaMensagem(m.criadoEm)}</time>
          </header>
        )}
        {m.texto && <Texto texto={m.texto} nomes={eu ? [eu] : []} />}
        {m.partes.map((p, i) => {
          if (p.tipo === 'passos') return <Passos key={i} itens={p.itens} aberto={comoFizAberto} />
          if (p.tipo === 'entrega') return <CartaoEntrega key={i} parte={p} />
          if (p.tipo === 'aprovacao') {
            const ap = aprovacoes.find((a) => a.id === p.aprovacaoId)
            return ap ? <CartaoAprovacao key={i} aprovacao={ap} /> : null
          }
          if (p.tipo === 'mudanca') return <CartaoMudanca key={i} parte={p} />
          if (p.tipo === 'proposta') return <CartaoProposta key={i} id={p.propostaId} />
          if (p.tipo === 'memoria') return <CartaoMemoria key={i} parte={p} />
          if (p.tipo === 'pagina') return <CartaoPagina key={i} parte={p} />
          if (p.tipo === 'delegacao') return <CartaoDelegacao key={i} delegacaoId={p.delegacaoId} />
          if (p.tipo === 'fala') return <CartaoFala key={i} parte={p} />
          if (p.tipo === 'erro')
            return (
              <ErroConta
                key={i}
                texto={p.texto}
                codigo={p.codigo}
                conta={p.conta}
                voltaEm={p.voltaEm}
                agente={m.autorTipo === 'agente' ? nome : undefined}
                onde={{ conversaId: m.conversaId, threadId: m.threadId, em: m.criadoEm }}
              />
            )
          return null
        })}
        {abreThread && m.respostas ? (
          <button type="button" className="botao-thread" onClick={() => abreThread(m.id)}>
            {m.respostas} {m.respostas === 1 ? 'resposta' : 'respostas'}
          </button>
        ) : null}
      </div>
      {abreThread && (
        <div className="mensagem-acoes">
          <button
            type="button"
            aria-label="Responder em thread"
            title="Responder em thread"
            onClick={() => abreThread(m.id)}
          >
            <Icone nome="conversa" tamanho={15} />
          </button>
        </div>
      )}
    </article>
  )
}

/** Campo de mensagem: Enter envia, Shift+Enter quebra linha, @ sugere agentes. */
export function Composer({
  para,
  envia,
  agente,
  placeholder,
  onDigitando,
}: {
  para: string
  envia: (t: string) => Promise<void>
  agente?: Agente | null
  placeholder?: string
  /** avisa quando a pessoa começa e para de escrever (o Broto da conversa presta atenção) */
  onDigitando?: (sim: boolean) => void
}) {
  const agentes = useEstado((e) => e.painel?.agentes)
  const habilidades = useEstado((e) => e.painel?.habilidades)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const ref = useRef<HTMLTextAreaElement>(null)
  const mencao = texto.match(/@([\p{L}\d_-]*)$/u)?.[1]
  const sugestoes =
    mencao !== undefined
      ? (agentes ?? []).filter((a) => a.nome.toLowerCase().startsWith(mencao.toLowerCase())).slice(0, 5)
      : []
  // "/" no começo da mensagem: habilidades salvas
  const barra = texto.match(/^\/([a-z0-9-]*)$/)?.[1]
  const skills =
    barra !== undefined
      ? (habilidades ?? [])
          .filter((h) => (!h.agenteId || h.agenteId === agente?.id) && h.nome.startsWith(barra))
          .slice(0, 6)
      : []

  // escrevendo: liga na hora, desliga depois de 1,5 s sem tecla ou com o campo vazio
  const avisa = useRef(onDigitando)
  avisa.current = onDigitando
  useEffect(() => {
    if (!texto.trim()) {
      avisa.current?.(false)
      return
    }
    avisa.current?.(true)
    const t = setTimeout(() => avisa.current?.(false), 1500)
    return () => clearTimeout(t)
  }, [texto])

  // biome-ignore lint/correctness/useExhaustiveDependencies: a altura acompanha o texto
  useEffect(() => {
    const t = ref.current
    if (!t) return
    t.style.height = 'auto'
    t.style.height = `${Math.min(t.scrollHeight, 220)}px`
  }, [texto])

  const manda = async () => {
    const t = texto.trim()
    if (!t || enviando) return
    setEnviando(true)
    setErro('')
    try {
      await envia(t)
      setTexto('')
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setEnviando(false)
      ref.current?.focus()
    }
  }
  const tecla = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      if (sugestoes[0]) setTexto(texto.replace(/@[\p{L}\d_-]*$/u, `@${sugestoes[0].nome} `))
      else if (skills[0] && texto !== `/${skills[0].nome}`) setTexto(`/${skills[0].nome} `)
      else manda()
    }
  }
  return (
    <div className="composer">
      {sugestoes.length > 0 && (
        <ul className="sugestoes">
          {sugestoes.map((a) => (
            <li key={a.id}>
              <button type="button" onClick={() => setTexto(texto.replace(/@[\p{L}\d_-]*$/u, `@${a.nome} `))}>
                <Broto cor={a.cor} agenteId={a.id} estado={a.estado} expressao={a.expressao} tamanho={20} />{' '}
                {a.nome} <span className="discreto">{a.funcao}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {skills.length > 0 && (
        <ul className="sugestoes">
          {skills.map((h) => (
            <li key={h.id}>
              <button type="button" onClick={() => setTexto(`/${h.nome} `)}>
                <span className="habilidade-icone pequeno">
                  <Icone nome="raio" tamanho={13} />
                </span>
                <code>/{h.nome}</code> <span className="discreto">{h.titulo}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <textarea
        ref={ref}
        rows={1}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={tecla}
        placeholder={placeholder ?? `Mensagem para ${para}`}
        aria-label={`Mensagem para ${para}`}
      />
      <div className="composer-barra">
        <button
          type="button"
          className="botao-icone"
          aria-label="Chamar um agente"
          title="Chamar um agente (@)"
          onClick={() => {
            setTexto((t) => `${t}${t && !t.endsWith(' ') ? ' ' : ''}@`)
            ref.current?.focus()
          }}
        >
          <Icone nome="agente" tamanho={17} />
        </button>
        <button
          type="button"
          className="botao-icone"
          aria-label="Usar uma habilidade"
          title="Usar uma habilidade (/)"
          onClick={() => {
            setTexto('/')
            ref.current?.focus()
          }}
        >
          <Icone nome="raio" tamanho={17} />
        </button>
        {agente && (
          <span className="chip-modelo" title="Modelo deste agente">
            <Icone nome="ia" tamanho={13} />
            {nomeDoModelo(agente.provedor, agente.modelo)}
          </span>
        )}
        <span className="espaco" />
        {erro && <span className="erro-texto">{erro}</span>}
        <button
          type="button"
          className="enviar"
          aria-label="Enviar"
          disabled={!texto.trim() || enviando}
          onClick={manda}
        >
          <Icone nome="enviar" tamanho={17} />
        </button>
      </div>
    </div>
  )
}
