import { EVENTOS_ROTINA_GITHUB, repoValido } from '@broto/tipos'
import { descreve, valida } from '@broto/tipos/cron'
import { type FormEvent, useState } from 'react'
import { api } from '../cliente/api'
import { useEstado } from '../cliente/store'
import { Botao, Campo, Etiqueta, Segmentado } from '../primitivas/base'
import { Escolha, HoraEscolha, Numero } from '../primitivas/Escolha'
import { opcoesAgentes } from '../primitivas/opcoes'

const DIAS: [number, string][] = [
  [1, 'seg'],
  [2, 'ter'],
  [3, 'qua'],
  [4, 'qui'],
  [5, 'sex'],
  [6, 'sáb'],
  [0, 'dom'],
]

function leCron(c: string): { hora: string; dias: number[] | null; cadaHora: boolean } | null {
  const [mi, h, dm, me, ds] = c.trim().split(/\s+/)
  if (!mi || !h || dm !== '*' || me !== '*' || !ds || !/^\d+$/.test(mi)) return null
  const minuto = mi.padStart(2, '0')
  if (h === '*') return ds === '*' ? { hora: `00:${minuto}`, dias: null, cadaHora: true } : null
  if (!/^\d+$/.test(h)) return null
  const hora = `${h.padStart(2, '0')}:${minuto}`
  if (ds === '*') return { hora, dias: null, cadaHora: false }
  const dias = new Set<number>()
  for (const parte of ds.split(',')) {
    const [a, b] = parte.split('-').map(Number)
    if (a === undefined || Number.isNaN(a)) return null
    for (let d = a; d <= (b ?? a); d++) dias.add(d % 7)
  }
  return { hora, dias: [...dias], cadaHora: false }
}

function escreveCron(hora: string, dias: number[] | null, cadaHora: boolean) {
  const [h, m] = hora.split(':').map(Number)
  if (cadaHora) return `${m ?? 0} * * * *`
  const d = dias && dias.length < 7 ? [...dias].sort((x, y) => x - y).join(',') : '*'
  return `${m ?? 0} ${h ?? 9} * * ${d === '1,2,3,4,5' ? '1-5' : d}`
}

export function EditorHorario({ valor, muda }: { valor: string; muda: (c: string) => void }) {
  const lido = leCron(valor)
  const [avancado, setAvancado] = useState(!lido)
  const atual = lido ?? { hora: '09:00', dias: [1, 2, 3, 4, 5], cadaHora: false }
  const dias = atual.dias ?? [0, 1, 2, 3, 4, 5, 6]
  let texto = ''
  try {
    texto = valida(valor) === null ? descreve(valor) : ''
  } catch {}
  return (
    <div className="editor-horario">
      {!avancado ? (
        <>
          <div className="linha editor-horario-linha">
            <Segmentado
              rotulo="Frequência"
              valor={atual.cadaHora ? 'hora' : 'dias'}
              opcoes={[
                { valor: 'dias', texto: 'Em dias' },
                { valor: 'hora', texto: 'A cada hora' },
              ]}
              muda={(v) => muda(escreveCron(atual.hora, atual.dias, v === 'hora'))}
            />
            {!atual.cadaHora && (
              <HoraEscolha
                rotulo="Hora"
                valor={atual.hora}
                muda={(v) => muda(escreveCron(v, atual.dias, false))}
              />
            )}
            {atual.cadaHora && (
              <span className="linha pequeno">
                no minuto
                <Numero
                  rotulo="Minuto"
                  min={0}
                  max={59}
                  passo={5}
                  valor={Number(atual.hora.split(':')[1])}
                  muda={(n) => muda(escreveCron(`00:${String(n).padStart(2, '0')}`, null, true))}
                />
              </span>
            )}
          </div>
          {!atual.cadaHora && (
            <fieldset className="dias-semana" aria-label="Dias da semana">
              {DIAS.map(([d, n]) => {
                const on = dias.includes(d)
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={on}
                    className={`pilula ${on ? 'sel' : ''}`}
                    onClick={() => {
                      const novo = on ? dias.filter((x) => x !== d) : [...dias, d]
                      if (novo.length) muda(escreveCron(atual.hora, novo.length === 7 ? null : novo, false))
                    }}
                  >
                    {n}
                  </button>
                )
              })}
            </fieldset>
          )}
        </>
      ) : (
        <Campo rotulo="Cron" dica="minuto hora dia mês dia-da-semana">
          <input value={valor} onChange={(e) => muda(e.target.value)} required className="mono" />
        </Campo>
      )}
      <p className="linha discreto pequeno">
        {texto ? `Roda ${texto}.` : 'Horário inválido.'}
        <span className="espaco" />
        <button
          type="button"
          className="link-botao pequeno"
          onClick={() => {
            if (avancado && !leCron(valor)) muda('0 9 * * 1-5')
            setAvancado((v) => !v)
          }}
        >
          {avancado ? 'Escolher na semana' : 'Avançado (cron)'}
        </button>
      </p>
    </div>
  )
}

export function NovaRotina({ agenteId, fecha }: { agenteId?: string; fecha: () => void }) {
  const ws = useEstado((e) => e.ws) as string
  const agentes = useEstado((e) => e.painel?.agentes) ?? []
  const [agente, setAgente] = useState(agenteId ?? agentes[0]?.id ?? '')
  const [nome, setNome] = useState('')
  const [quando, setQuando] = useState('0 9 * * 1-5')
  const [gatilho, setGatilho] = useState<'agenda' | 'webhook' | 'github'>('agenda')
  const [evento, setEvento] = useState<string>(EVENTOS_ROTINA_GITHUB[0].id)
  const [repo, setRepo] = useState('')
  const [instrucao, setInstrucao] = useState('')
  const [erro, setErro] = useState('')
  const [erroRepo, setErroRepo] = useState('')
  const [url, setUrl] = useState<string | null>(null)
  const cria = async (e: FormEvent) => {
    e.preventDefault()
    setErro('')
    if (gatilho === 'github') {
      const r = repo.trim()
      if (!r) return setErroRepo('Informe o repositório, no formato dono/repo.')
      if (!repoValido(r.replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '')))
        return setErroRepo('Use o formato dono/repo.')
    }
    try {
      const criada = await api.criaRotina(ws, {
        agenteId: agente,
        nome,
        gatilho,
        instrucao,
        ...(gatilho === 'agenda' ? { quando } : {}),
        ...(gatilho === 'github' ? { evento, repo } : {}),
      })
      if (criada.url) setUrl(criada.url)
      else fecha()
    } catch (x) {
      setErro((x as Error).message)
    }
  }
  if (url) return <UrlUmaVez url={url} fecha={fecha} />
  return (
    <form className="nova-rotina" onSubmit={cria}>
      <div className="grade-2">
        <Campo rotulo="Nome">
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            required
            placeholder="Resumo da manhã"
          />
        </Campo>
        {!agenteId && (
          <Campo rotulo="Agente">
            <Escolha rotulo="Agente" cheia valor={agente} opcoes={opcoesAgentes(agentes)} muda={setAgente} />
          </Campo>
        )}
      </div>
      <div>
        <p className="campo-rotulo">Quando roda</p>
        <Segmentado
          rotulo="Quando roda"
          valor={gatilho}
          opcoes={[
            { valor: 'agenda', texto: 'Num horário' },
            { valor: 'webhook', texto: 'Quando chamarem um endereço' },
            { valor: 'github', texto: 'Quando algo acontecer no GitHub' },
          ]}
          muda={setGatilho}
        />
      </div>
      {gatilho === 'agenda' ? (
        <EditorHorario valor={quando} muda={setQuando} />
      ) : gatilho === 'github' ? (
        <>
          <div className="grade-2">
            <Campo rotulo="O que acontece">
              <Escolha
                rotulo="O que acontece"
                cheia
                valor={evento}
                opcoes={EVENTOS_ROTINA_GITHUB.map((e) => ({ valor: e.id as string, rotulo: e.nome }))}
                muda={setEvento}
              />
            </Campo>
            <Campo rotulo="Repositório">
              <input
                value={repo}
                onChange={(e) => {
                  setRepo(e.target.value)
                  setErroRepo('')
                }}
                aria-invalid={erroRepo ? true : undefined}
                aria-describedby={erroRepo ? 'erro-repo-rotina' : undefined}
                placeholder="dono/repo"
              />
              {erroRepo && (
                <span id="erro-repo-rotina" role="alert" className="erro-texto">
                  {erroRepo}
                </span>
              )}
            </Campo>
          </div>
          <p className="discreto pequeno">
            O agente recebe o PR, a issue ou o comentário como dado. Com o GitHub conectado, o broto confere a
            cada minuto.
          </p>
        </>
      ) : (
        <p className="discreto pequeno">
          A rotina ganha um endereço secreto. Um POST nele (de um formulário, de outro sistema, do Zapier) faz
          o agente rodar com o corpo do pedido como dado.
        </p>
      )}
      <Campo rotulo="O que fazer">
        <textarea
          value={instrucao}
          onChange={(e) => setInstrucao(e.target.value)}
          required
          rows={3}
          placeholder="Leia os e-mails da manhã e me mande um resumo em 5 linhas."
        />
      </Campo>
      {erro && <p className="erro-texto">{erro}</p>}
      <div className="linha">
        <span className="espaco" />
        <Botao tipo="fantasma" onClick={fecha}>
          Cancelar
        </Botao>
        <Botao tipo="principal" type="submit" icone="ok">
          Criar rotina
        </Botao>
      </div>
    </form>
  )
}

function CopiaUrl({ url, aoCopiar }: { url: string; aoCopiar?: () => void }) {
  const [copiado, setCopiado] = useState(false)
  return (
    <Botao
      pequeno
      icone={copiado ? 'ok' : 'copiar'}
      onClick={() =>
        navigator.clipboard
          ?.writeText(url)
          .then(() => {
            setCopiado(true)
            aoCopiar?.()
            setTimeout(() => setCopiado(false), 1500)
          })
          .catch(() => {})
      }
    >
      {copiado ? 'Copiado' : 'Copiar URL'}
    </Botao>
  )
}

export function UrlUmaVez({ url, fecha, aviso }: { url: string; fecha: () => void; aviso?: string }) {
  const [copiou, setCopiou] = useState(false)
  const [duvida, setDuvida] = useState(false)
  return (
    <div className="url-uma-vez" role="status">
      <div className="linha">
        <p className="campo-rotulo">Copie a URL agora</p>
        <Etiqueta papel="atencao" icone="aviso">
          Só aparece agora
        </Etiqueta>
      </div>
      <code className="url-completa">{url}</code>
      {aviso && <p className="discreto pequeno">{aviso}</p>}
      <p className="discreto pequeno">Ela não aparece de novo. Se perder, gere uma nova URL.</p>
      {duvida && !copiou && (
        <p className="discreto pequeno">Você ainda não copiou. Clique de novo para fechar.</p>
      )}
      <div className="linha">
        <CopiaUrl url={url} aoCopiar={() => setCopiou(true)} />
        <span className="espaco" />
        <Botao
          tipo="principal"
          icone="ok"
          onClick={() => {
            if (!copiou && !duvida) setDuvida(true)
            else fecha()
          }}
        >
          Já copiei
        </Botao>
      </div>
    </div>
  )
}
