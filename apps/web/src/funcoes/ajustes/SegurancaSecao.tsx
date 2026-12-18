import type { Sessao } from '@broto/tipos'
import { useRef, useState } from 'react'
import { api } from '../../cliente/api'
import { useEstado } from '../../cliente/store'
import { useCarrega } from '../../ganchos/carga'
import { useIntervalo } from '../../ganchos/tempo'
import { Botao, Etiqueta, Interruptor, quando } from '../../primitivas/base'
import { Icone } from '../../primitivas/Icone'
import { Linha } from '../../primitivas/Linha'
import { Aparencia, atualizaPessoa, IrParaOCelular } from './Conta'
import {
  avisoTokens,
  esperaDoErro,
  mensagemDeErro,
  pedeCodigo,
  relogio,
  rotuloApagar,
  senhaTrocada,
} from './contaSeguranca'

function CampoCodigo({
  valor,
  muda,
  ref,
}: {
  valor: string
  muda: (v: string) => void
  ref?: React.Ref<HTMLInputElement>
}) {
  return (
    <input
      ref={ref}
      inputMode="numeric"
      autoComplete="one-time-code"
      value={valor}
      onChange={(e) => muda(e.target.value.replace(/\D/g, '').slice(0, 6))}
      placeholder="Código do app"
      aria-label="Código do app autenticador"
      className="campo-codigo"
    />
  )
}

function useEspera() {
  const [ate, setAte] = useState(0)
  const [resta, setResta] = useState(0)
  const [livre, setLivre] = useState(false)
  useIntervalo(
    () => {
      const s = Math.max(0, Math.ceil((ate - Date.now()) / 1000))
      setResta(s)
      if (s === 0) {
        setAte(0)
        setLivre(true)
      }
    },
    ate ? 1000 : null,
    true,
  )
  const comeca = (x: unknown) => {
    const s = esperaDoErro(x)
    if (!s) return
    setLivre(false)
    setAte(Date.now() + s * 1000)
  }
  return { resta, livre, comeca }
}

const FimDaEspera = ({ livre }: { livre: boolean }) => (
  <span className="so-leitor" aria-live="polite">
    {livre ? 'Pode tentar de novo.' : ''}
  </span>
)

export function Senha({ aoTrocar }: { aoTrocar: () => void }) {
  const doisFatores = useEstado((e) => Boolean(e.conta?.pessoa?.doisFatores))
  const [aberta, setAberta] = useState(false)
  const [atual, setAtual] = useState('')
  const [nova, setNova] = useState('')
  const [codigo, setCodigo] = useState('')
  const [tokens, setTokens] = useState(0)
  const [apagarTokens, setApagarTokens] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [msg, setMsg] = useState<{ papel: string; texto: string } | null>(null)
  const refCodigo = useRef<HTMLInputElement>(null)
  const espera = useEspera()
  useCarrega(() => {
    if (!aberta) return
    api
      .sessoes()
      .then((l) => setTokens(l.filter((s) => s.tipo === 'token').length))
      .catch(() => setTokens(0))
  }, [aberta])
  const fecha = () => {
    setAberta(false)
    setAtual('')
    setNova('')
    setCodigo('')
    setApagarTokens(false)
  }
  const pronto = atual && nova.length >= 8 && (!doisFatores || codigo.length === 6)
  return (
    <section className="grupo-ajustes">
      <h3>Segurança</h3>
      <div className="lista-ajustes">
        <Linha titulo="Senha" texto="Trocar a senha fecha as suas outras sessões no navegador.">
          {!aberta && (
            <Botao
              pequeno
              tipo="secundario"
              onClick={() => {
                setMsg(null)
                setAberta(true)
              }}
            >
              Trocar
            </Botao>
          )}
        </Linha>
        {aberta && (
          <form
            className="linha-ajuste form-senha"
            onSubmit={async (e) => {
              e.preventDefault()
              setMsg(null)
              setEnviando(true)
              try {
                const r = await api.mudaSenha(atual, nova, {
                  ...(doisFatores ? { codigo } : {}),
                  ...(apagarTokens ? { apagarTokens: true } : {}),
                })
                setMsg({ papel: 'pronto', texto: senhaTrocada(r) })
                fecha()
                aoTrocar()
              } catch (x) {
                setMsg({ papel: 'erro', texto: mensagemDeErro(x) })
                espera.comeca(x)
                if (pedeCodigo(x)) {
                  setCodigo('')
                  refCodigo.current?.focus()
                }
              } finally {
                setEnviando(false)
              }
            }}
          >
            <input
              type="password"
              autoComplete="current-password"
              value={atual}
              onChange={(e) => setAtual(e.target.value)}
              placeholder="Senha atual"
              aria-label="Senha atual"
            />
            <input
              type="password"
              autoComplete="new-password"
              value={nova}
              onChange={(e) => setNova(e.target.value)}
              placeholder="Nova senha (8 ou mais)"
              aria-label="Nova senha"
              minLength={8}
            />
            {doisFatores && <CampoCodigo ref={refCodigo} valor={codigo} muda={setCodigo} />}
            {tokens > 0 && (
              <div className="aviso-tokens">
                <p className="aviso-tokens-texto">
                  <Icone nome="aviso" tamanho={14} />
                  {avisoTokens(tokens)}
                </p>
                <label className="aviso-tokens-opcao">
                  <Interruptor rotulo={rotuloApagar(tokens)} ligado={apagarTokens} muda={setApagarTokens} />
                  <span aria-hidden="true">{rotuloApagar(tokens)}</span>
                </label>
              </div>
            )}
            <Botao pequeno tipo="principal" type="submit" disabled={!pronto || enviando || espera.resta > 0}>
              {espera.resta > 0 ? `Tente em ${relogio(espera.resta)}` : 'Salvar'}
            </Botao>
            <Botao pequeno tipo="fantasma" onClick={fecha}>
              Cancelar
            </Botao>
            <FimDaEspera livre={espera.livre} />
          </form>
        )}
      </div>
      {msg && (
        <p className={`papel-texto-${msg.papel} pequeno`} role={msg.papel === 'erro' ? 'alert' : 'status'}>
          {msg.texto}
        </p>
      )}
    </section>
  )
}

export function DoisFatores() {
  const pessoa = useEstado((e) => e.conta?.pessoa)
  const [novo, setNovo] = useState<{ segredo: string; link: string } | null>(null)
  const [codigo, setCodigo] = useState('')
  const [senha, setSenha] = useState('')
  const [desligando, setDesligando] = useState(false)
  const [codigoOff, setCodigoOff] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const refCodigo = useRef<HTMLInputElement>(null)
  const espera = useEspera()
  if (!pessoa) return null
  const ligado = Boolean(pessoa.doisFatores)
  const fechaDesligar = () => {
    setDesligando(false)
    setSenha('')
    setCodigoOff('')
    setErro('')
  }
  return (
    <section className="grupo-ajustes">
      <div className="lista-ajustes">
        <Linha
          titulo="Verificação em duas etapas"
          texto={
            ligado
              ? 'Ligada: ao entrar, além da senha, você digita o código do app autenticador.'
              : 'Além da senha, um código do app autenticador (Google Authenticator, 1Password, Authy…).'
          }
        >
          {ligado
            ? !desligando && (
                <Botao pequeno tipo="fantasma" onClick={() => setDesligando(true)}>
                  Desligar
                </Botao>
              )
            : !novo && (
                <Botao
                  pequeno
                  tipo="secundario"
                  icone="escudo"
                  onClick={async () => {
                    setErro('')
                    setNovo(await api.iniciaDoisFatores())
                  }}
                >
                  Ligar
                </Botao>
              )}
        </Linha>
        {novo && !ligado && (
          <form
            className="linha-ajuste dois-fatores"
            onSubmit={async (e) => {
              e.preventDefault()
              setErro('')
              try {
                atualizaPessoa(await api.ligaDoisFatores(novo.segredo, codigo))
                setNovo(null)
                setCodigo('')
              } catch (x) {
                setErro(mensagemDeErro(x))
              }
            }}
          >
            <ol>
              <li>
                No app autenticador, adicione uma conta com esta chave:{' '}
                <code className="segredo-totp">{novo.segredo.replace(/(.{4})/g, '$1 ').trim()}</code>{' '}
                <a href={novo.link} className="link-botao pequeno">
                  abrir no app
                </a>
              </li>
              <li>Digite o código de 6 números que aparecer:</li>
            </ol>
            <span className="linha">
              <CampoCodigo valor={codigo} muda={setCodigo} />
              <Botao pequeno tipo="principal" type="submit" disabled={codigo.length !== 6}>
                Confirmar
              </Botao>
              <Botao pequeno tipo="fantasma" onClick={() => setNovo(null)}>
                Cancelar
              </Botao>
            </span>
          </form>
        )}
        {desligando && ligado && (
          <form
            className="linha-ajuste form-senha"
            onSubmit={async (e) => {
              e.preventDefault()
              setErro('')
              setEnviando(true)
              try {
                atualizaPessoa(await api.desligaDoisFatores(senha, codigoOff))
                fechaDesligar()
              } catch (x) {
                setErro(mensagemDeErro(x))
                espera.comeca(x)
                if (pedeCodigo(x)) {
                  setCodigoOff('')
                  refCodigo.current?.focus()
                }
              } finally {
                setEnviando(false)
              }
            }}
          >
            <input
              type="password"
              autoComplete="current-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="Sua senha, para confirmar"
              aria-label="Sua senha"
            />
            <CampoCodigo ref={refCodigo} valor={codigoOff} muda={setCodigoOff} />
            <Botao
              pequeno
              tipo="perigo"
              type="submit"
              disabled={!senha || codigoOff.length !== 6 || enviando || espera.resta > 0}
            >
              {espera.resta > 0 ? `Tente em ${relogio(espera.resta)}` : 'Desligar'}
            </Botao>
            <Botao pequeno tipo="fantasma" onClick={fechaDesligar}>
              Cancelar
            </Botao>
            <FimDaEspera livre={espera.livre} />
          </form>
        )}
      </div>
      {erro && (
        <p className="erro-texto pequeno" role="alert">
          {erro}
        </p>
      )}
    </section>
  )
}

export function Sessoes() {
  const [lista, setLista] = useState<Sessao[] | null>(null)
  const [nomeToken, setNomeToken] = useState('')
  const [token, setToken] = useState<string | null>(null)
  const [urlInsegura, setUrlInsegura] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const carrega = () =>
    api
      .sessoes()
      .then(setLista)
      .catch(() => setLista([]))
  useCarrega(carrega, [])
  const navegadores = lista?.filter((s) => s.tipo === 'navegador') ?? []
  const tokens = lista?.filter((s) => s.tipo === 'token') ?? []
  const linha = (s: Sessao) => (
    <div key={s.id} className="linha-ajuste">
      <Icone nome={s.tipo === 'token' ? 'terminal' : 'computador'} tamanho={18} />
      <div className="item-textos">
        <span className="item-nome">
          {s.nome || (s.tipo === 'token' ? 'Token' : 'Navegador')}
          {s.atual && (
            <Etiqueta papel="pronto" icone="ok">
              esta
            </Etiqueta>
          )}
        </span>
        <span className="item-sub">
          {s.usadoEm ? `usado ${quando(s.usadoEm)}` : 'nunca usado'} · criado {quando(s.criadoEm)}
        </span>
      </div>
      {!s.atual && (
        <Botao
          pequeno
          tipo="fantasma"
          onClick={async () => {
            await api.fechaSessao(s.id)
            carrega()
          }}
        >
          {s.tipo === 'token' ? 'Apagar' : 'Sair dela'}
        </Botao>
      )}
    </div>
  )
  return (
    <>
      <IrParaOCelular />
      <Aparencia />
      <section className="grupo-ajustes">
        <h3>Sessões abertas</h3>
        <div className="lista-ajustes">{navegadores.map(linha)}</div>
      </section>
      <section className="grupo-ajustes">
        <h3>Tokens para o CLI e scripts</h3>
        <p className="discreto pequeno">
          Use com <code>broto</code> ou em qualquer pedido: <code>Authorization: Bearer brt_…</code>. Cada
          token vale até você apagar.
        </p>
        <div className="lista-ajustes">
          {tokens.map(linha)}
          <form
            className="linha-ajuste"
            onSubmit={async (e) => {
              e.preventDefault()
              if (!nomeToken.trim()) return
              const r = await api.criaToken(nomeToken.trim())
              setToken(r.token)
              setUrlInsegura(Boolean(r.urlInsegura))
              setNomeToken('')
              carrega()
            }}
          >
            <input
              value={nomeToken}
              onChange={(e) => setNomeToken(e.target.value)}
              placeholder="Nome do token (ex.: notebook)"
              aria-label="Nome do token"
              maxLength={80}
            />
            <Botao pequeno tipo="secundario" icone="mais" type="submit" disabled={!nomeToken.trim()}>
              Criar token
            </Botao>
          </form>
        </div>
        {token && (
          <output className="token-novo">
            <p>Copie agora: este token não aparece de novo.</p>
            {urlInsegura && (
              <div className="aviso-url">
                <strong>Este endereço não é seguro</strong>
                <span>
                  O token viaja sem criptografia por HTTP. Use HTTPS (funnel ou um domínio) antes de usar o
                  token fora desta rede.
                </span>
              </div>
            )}
            <code>{token}</code>
            <Botao
              pequeno
              tipo="secundario"
              icone={copiado ? 'ok' : 'copiar'}
              onClick={() => {
                navigator.clipboard?.writeText(token).then(() => {
                  setCopiado(true)
                  setTimeout(() => setCopiado(false), 1400)
                })
              }}
            >
              {copiado ? 'Copiado' : 'Copiar'}
            </Botao>
          </output>
        )}
      </section>
    </>
  )
}
