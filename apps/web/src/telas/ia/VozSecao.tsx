import {
  type ContaIa,
  type EstadoModeloVoz,
  MODELOS_VOZ_LOCAIS,
  type ModeloVozLocal,
  type MotorVoz,
  PROVEDORES_VOZ,
  type ProvedorVoz,
  provedorVozDoEndereco,
  type SituacaoVoz,
  tamanhoDoModeloVoz,
  tamanhoLegivel,
} from '@broto/tipos'
import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { api } from '../../api'
import { useCarrega } from '../../ganchos/carga'
import { useEstado } from '../../store'
import { avisa } from '../../ui/Avisos'
import { Botao, Campo, Etiqueta, Segmentado } from '../../ui/base'
import { Escolha } from '../../ui/Escolha'
import { Esqueleto, Falha } from '../../ui/Estados'
import { Icone } from '../../ui/Icone'
import { detalheDaConta } from './contas'

type Modo = 'auto' | MotorVoz['tipo']

/** Contas que transcrevem: OpenAI ou compatível, menos o OpenRouter. */
export function contasQueTranscrevem(contas: ContaIa[]): ContaIa[] {
  return contas.filter(
    (c) =>
      c.provedor === 'openai' &&
      !c.removidaEm &&
      c.estado !== 'desativada' &&
      provedorVozDoEndereco(c.enderecoBase) !== null,
  )
}

/** Os modelos de transcrição de um provedor; o "outro" não tem lista. */
export const modelosVozDe = (p: ProvedorVoz | null) => PROVEDORES_VOZ.find((x) => x.id === p)?.modelos ?? []

/** "Baixando 42%" a partir do que já veio. */
export const porcento = (s: Extract<EstadoModeloVoz, { estado: 'baixando' }>) =>
  Math.floor((100 * s.feitos) / Math.max(1, s.total))

export function VozSecao() {
  const ws = useEstado((e) => e.ws) as string
  const pode = useEstado((e) => e.painel?.permissoes.includes('chaves.ia')) ?? false
  const [situacao, setSituacao] = useState<SituacaoVoz | null>(null)
  const [contas, setContas] = useState<ContaIa[]>([])
  const [falhou, setFalhou] = useState(false)
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [modo, setModo] = useState<Modo>('auto')

  const carrega = useCallback(() => {
    setFalhou(false)
    api
      .voz(ws)
      .then((s) => {
        setSituacao(s)
        setModo(s.motor?.tipo ?? 'auto')
      })
      .catch(() => setFalhou(true))
    if (pode)
      api
        .contasIa(ws)
        .then(setContas)
        .catch(() => setContas([]))
  }, [ws, pode])
  useCarrega(carrega, [carrega])

  // enquanto um modelo baixa, a barra anda
  const baixando = situacao?.locais.some((l) => l.situacao.estado === 'baixando')
  useEffect(() => {
    if (!baixando) return
    const t = setInterval(() => {
      api
        .voz(ws)
        .then(setSituacao)
        .catch(() => {})
    }, 1000)
    return () => clearInterval(t)
  }, [baixando, ws])

  const salva = async (motor: MotorVoz | null, chave?: string | null) => {
    setErro('')
    setOcupado(true)
    try {
      setSituacao(await api.escolheVoz(ws, { motor, ...(chave === undefined ? {} : { chave }) }))
      return true
    } catch (e) {
      setErro((e as Error).message)
      return false
    } finally {
      setOcupado(false)
    }
  }
  const usaLocal = async (id: ModeloVozLocal) => {
    if (!(await salva({ tipo: 'local', modelo: id }))) return
    const s = situacao?.locais.find((l) => l.id === id)?.situacao
    if (s?.estado !== 'pronto') await baixa(id)
  }
  const baixa = async (id: ModeloVozLocal) => {
    setErro('')
    try {
      setSituacao(await api.baixaVoz(ws, id))
    } catch (e) {
      setErro((e as Error).message)
    }
  }
  const apaga = async (id: ModeloVozLocal) => {
    setErro('')
    try {
      setSituacao(await api.apagaVoz(ws, id))
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  if (falhou) return <Falha nivel="h3" titulo="Não deu para carregar a voz" aoTentar={carrega} />
  if (!situacao) return <Esqueleto rotulo="Carregando a voz" linhas={3} alturaMinima={160} />
  const motor = situacao.motor

  return (
    <section className="grupo-apps">
      <h3>Voz</h3>
      <p className="discreto pequeno">
        Quem transforma a sua fala em texto: no microfone do campo, em qualquer conversa, e nas mensagens de
        voz.
      </p>
      <div className="pilha">
        <p>
          {situacao.transcreve ? (
            <Etiqueta papel="pronto" icone="ok">
              Transcrevendo com {situacao.usando}
            </Etiqueta>
          ) : (
            <Etiqueta papel="atencao" icone="aviso">
              A fala ainda não vira texto
            </Etiqueta>
          )}
        </p>
        {erro && (
          <p className="erro-texto pequeno" role="alert">
            {erro}
          </p>
        )}
        <Segmentado
          rotulo="Motor de voz"
          valor={modo}
          opcoes={[
            { valor: 'local', texto: 'Local' },
            { valor: 'conta', texto: 'Conta' },
            { valor: 'chave', texto: 'Chave' },
            { valor: 'auto', texto: 'Automático' },
          ]}
          desligado={!pode}
          muda={(v) => setModo(v)}
        />

        {modo === 'local' &&
          (situacao.localDisponivel ? (
            <>
              <p className="discreto pequeno">
                Neste servidor, de graça e sem mandar o áudio para fora. Baixa uma vez e roda na CPU deste
                servidor; enquanto transcreve, usa perto de 1 GB de memória.
              </p>
              <ul className="lista-apps">
                {MODELOS_VOZ_LOCAIS.map((m) => {
                  const s = situacao.locais.find((l) => l.id === m.id)?.situacao ?? { estado: 'ausente' }
                  const emUso = motor?.tipo === 'local' && motor.modelo === m.id
                  return (
                    <li key={m.id} className="linha-conta">
                      <span className="icone-app" aria-hidden="true">
                        <Icone nome="mic" tamanho={16} />
                      </span>
                      <span className="item-textos">
                        <span className="item-nome">
                          {m.nome}{' '}
                          {emUso && (
                            <Etiqueta papel="pronto" icone="ok">
                              Em uso
                            </Etiqueta>
                          )}
                        </span>
                        <span className="item-sub">
                          {m.descricao} {tamanhoLegivel(tamanhoDoModeloVoz(m))}.
                        </span>
                        {s.estado === 'erro' && <span className="item-sub erro-texto">{s.motivo}</span>}
                      </span>
                      {s.estado === 'baixando' ? (
                        <span className="discreto pequeno" role="status">
                          <span className="girando pequeno" aria-hidden="true" /> Baixando {porcento(s)}%
                        </span>
                      ) : (
                        pode && (
                          <span className="linha">
                            {!emUso && (
                              <Botao
                                pequeno
                                tipo="principal"
                                disabled={ocupado}
                                onClick={() => usaLocal(m.id)}
                              >
                                {s.estado === 'pronto' ? 'Usar este' : 'Baixar e usar'}
                              </Botao>
                            )}
                            {emUso && s.estado !== 'pronto' && (
                              <Botao pequeno onClick={() => baixa(m.id)}>
                                {s.estado === 'erro' ? 'Tentar de novo' : 'Baixar'}
                              </Botao>
                            )}
                            {s.estado === 'pronto' && !emUso && (
                              <Botao pequeno tipo="fantasma" onClick={() => apaga(m.id)}>
                                Apagar
                              </Botao>
                            )}
                          </span>
                        )
                      )}
                    </li>
                  )
                })}
              </ul>
            </>
          ) : (
            <p className="discreto pequeno">
              Este servidor não roda modelos de voz locais. Use uma conta ou uma chave.
            </p>
          ))}

        {modo === 'conta' && (
          <PorConta contas={contas} motor={motor} pode={pode} ocupado={ocupado} salva={salva} />
        )}
        {modo === 'chave' && (
          <PorChave
            motor={motor}
            guardada={situacao.chaveGuardada}
            pode={pode}
            ocupado={ocupado}
            salva={salva}
          />
        )}
        {modo === 'auto' && (
          <div className="pilha">
            <p className="discreto pequeno">
              Usa o endereço de voz do cofre, se houver, ou a conta OpenAI ou Groq que o time já pôs.
            </p>
            {pode && motor && (
              <Botao pequeno disabled={ocupado} onClick={() => salva(null)}>
                Voltar ao automático
              </Botao>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

type Salva = (motor: MotorVoz | null, chave?: string | null) => Promise<boolean>

function PorConta({
  contas,
  motor,
  pode,
  ocupado,
  salva,
}: {
  contas: ContaIa[]
  motor: MotorVoz | null
  pode: boolean
  ocupado: boolean
  salva: Salva
}) {
  const boas = contasQueTranscrevem(contas)
  const atual = motor?.tipo === 'conta' ? motor : null
  const [contaId, setContaId] = useState(atual?.contaId ?? boas[0]?.id ?? '')
  const conta = boas.find((c) => c.id === contaId)
  const modelos = modelosVozDe(provedorVozDoEndereco(conta?.enderecoBase))
  const [modelo, setModelo] = useState(atual?.modelo ?? modelos[0] ?? '')
  if (!boas.length)
    return (
      <p className="discreto pequeno">
        Nenhuma conta da OpenAI ou do Groq por aqui. Adicione uma em Contas de IA ou use uma chave nova.
      </p>
    )
  const envia = (e: FormEvent) => {
    e.preventDefault()
    if (conta && modelo.trim()) salva({ tipo: 'conta', contaId: conta.id, modelo: modelo.trim() })
  }
  return (
    <form className="pilha" onSubmit={envia}>
      <p className="discreto pequeno">A transcrição sai da conta escolhida, com a chave que ela já tem.</p>
      <Escolha
        rotulo="Conta"
        cheia
        desativado={!pode}
        valor={contaId}
        opcoes={boas.map((c) => ({ valor: c.id, rotulo: c.apelido, sub: detalheDaConta(c) }))}
        muda={(v) => {
          setContaId(v)
          const c = boas.find((x) => x.id === v)
          setModelo(modelosVozDe(provedorVozDoEndereco(c?.enderecoBase))[0] ?? '')
        }}
      />
      <CampoModelo modelos={modelos} valor={modelo} muda={setModelo} desativado={!pode} />
      {pode && (
        <Botao tipo="principal" type="submit" disabled={ocupado || !modelo.trim()}>
          Usar esta conta
        </Botao>
      )}
    </form>
  )
}

function PorChave({
  motor,
  guardada,
  pode,
  ocupado,
  salva,
}: {
  motor: MotorVoz | null
  guardada: boolean
  pode: boolean
  ocupado: boolean
  salva: Salva
}) {
  const atual = motor?.tipo === 'chave' ? motor : null
  const [provedor, setProvedor] = useState<ProvedorVoz>(atual?.provedor ?? 'groq')
  const [url, setUrl] = useState(atual?.url ?? '')
  const [modelo, setModelo] = useState(atual?.modelo ?? modelosVozDe(atual?.provedor ?? 'groq')[0] ?? '')
  const [chave, setChave] = useState('')
  const outro = provedor === 'outro'
  const faltaChave = !outro && !chave.trim() && !guardada
  const envia = async (e: FormEvent) => {
    e.preventDefault()
    const ok = await salva(
      { tipo: 'chave', provedor, modelo: modelo.trim(), ...(outro && url.trim() ? { url: url.trim() } : {}) },
      chave.trim() || undefined,
    )
    if (ok) setChave('')
  }
  return (
    <form className="pilha" onSubmit={envia}>
      <p className="discreto pequeno">
        Uma chave só para a voz. Fica cifrada no cofre e nunca volta para a tela.
      </p>
      <Escolha
        rotulo="Serviço"
        cheia
        desativado={!pode}
        valor={provedor}
        opcoes={PROVEDORES_VOZ.map((p) => ({ valor: p.id, rotulo: p.nome }))}
        muda={(v) => {
          setProvedor(v)
          setModelo(modelosVozDe(v)[0] ?? '')
        }}
      />
      {outro && (
        <Campo
          rotulo="Endereço"
          dica="Compatível com a OpenAI, terminando em /v1. Ex.: um Whisper ou Parakeet do time."
        >
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="http://voz.empresa.local:8000/v1"
            className="mono"
            disabled={!pode}
          />
        </Campo>
      )}
      <CampoModelo modelos={modelosVozDe(provedor)} valor={modelo} muda={setModelo} desativado={!pode} />
      <Campo
        rotulo={outro ? 'Chave (opcional)' : 'Chave'}
        dica={guardada ? 'Já há uma chave guardada. Escreva só para trocar.' : 'Fica cifrada no cofre.'}
      >
        <input
          value={chave}
          onChange={(e) => setChave(e.target.value)}
          type="password"
          autoComplete="off"
          className="mono"
          disabled={!pode}
          placeholder={guardada ? '••••••••' : ''}
        />
      </Campo>
      {pode && (
        <span className="linha">
          <Botao
            tipo="principal"
            type="submit"
            disabled={ocupado || !modelo.trim() || faltaChave || (outro && !url.trim())}
          >
            Usar esta chave
          </Botao>
          {guardada && (
            <Botao
              tipo="fantasma"
              disabled={ocupado}
              onClick={() => salva(motor?.tipo === 'chave' ? null : motor, null)}
            >
              Apagar a chave
            </Botao>
          )}
        </span>
      )}
    </form>
  )
}

function CampoModelo({
  modelos,
  valor,
  muda,
  desativado,
}: {
  modelos: string[]
  valor: string
  muda: (v: string) => void
  desativado: boolean
}) {
  if (modelos.length)
    return (
      <Escolha
        rotulo="Modelo"
        cheia
        desativado={desativado}
        valor={valor}
        opcoes={modelos.map((m) => ({ valor: m, rotulo: m }))}
        muda={muda}
      />
    )
  return (
    <Campo rotulo="Modelo" dica="O nome que o serviço espera, ex.: whisper-large-v3.">
      <input value={valor} onChange={(e) => muda(e.target.value)} className="mono" disabled={desativado} />
    </Campo>
  )
}

/**
 * O dicionário de nomes: o time, os clientes, os produtos. O motor de voz ouve com eles e as notas
 * das reuniões escrevem assim. "Corrigir um nome" numa reunião também põe aqui.
 */
export function DicionarioDaVoz() {
  const ws = useEstado((e) => e.ws) as string
  const pode = useEstado((e) => e.painel?.permissoes.includes('workspace.ajustes')) ?? false
  const [termos, setTermos] = useState<string[] | null>(null)
  const [novo, setNovo] = useState('')
  useEffect(() => {
    api.dicionarioVoz(ws).then(setTermos, () => setTermos([]))
  }, [ws])
  const poe = (e: FormEvent) => {
    e.preventDefault()
    const t = novo.trim()
    if (!t) return
    api.poeNoDicionario(ws, t).then(
      (l) => {
        setTermos(l)
        setNovo('')
      },
      (x) => avisa((x as Error).message, { erro: true }),
    )
  }
  return (
    <section className="grupo-apps dicionario-voz">
      <h3>Nomes certos</h3>
      <p className="discreto pequeno">
        Nomes que o motor de voz costuma errar: pessoas, clientes, produtos. Ele passa a ouvir com eles, e as
        notas das reuniões escrevem assim.
      </p>
      <form className="linha" onSubmit={poe}>
        <input
          value={novo}
          onChange={(e) => setNovo(e.target.value)}
          placeholder="Ex.: Seiva, Broto, Merc1"
          aria-label="Nome para o dicionário"
          maxLength={80}
        />
        <Botao pequeno type="submit" disabled={!novo.trim()}>
          Pôr
        </Botao>
      </form>
      {termos && termos.length > 0 && (
        <ul className="termos">
          {termos.map((t) => (
            <li key={t}>
              {t}
              {pode && (
                <button
                  type="button"
                  className="botao-icone"
                  aria-label={`Tirar ${t}`}
                  onClick={() => api.tiraDoDicionario(ws, t).then(setTermos, () => {})}
                >
                  <Icone nome="x" tamanho={12} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
