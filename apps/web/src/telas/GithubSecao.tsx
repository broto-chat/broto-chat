import { useCallback, useState } from 'react'
import { api, type EstadoGithubApp } from '../cliente/api'
import { useEstado } from '../cliente/store'
import { useCarrega } from '../ganchos/carga'
import { useVoltaNoEndereco } from '../ganchos/endereco'
import { avisa } from '../primitivas/Avisos'
import { Botao, Etiqueta } from '../primitivas/base'
import { Esqueleto, Falha } from '../primitivas/Estados'
import { Icone } from '../primitivas/Icone'
import { IconeApp } from '../primitivas/IconeApp'
import { ConectarApp } from './Apps'
import { Linha } from './Conta'

/** Manda o manifest ao GitHub num formulário (é assim que o GitHub recebe o app novo). */
function enviaManifest(acao: string, manifest: unknown) {
  const f = document.createElement('form')
  f.method = 'post'
  f.action = acao
  const campo = document.createElement('input')
  campo.type = 'hidden'
  campo.name = 'manifest'
  campo.value = JSON.stringify(manifest)
  f.append(campo)
  document.body.append(f)
  f.submit()
}

/**
 * GitHub: o app do broto, criado a partir daqui na conta ou organização da pessoa e instalado nos
 * repositórios que ela escolher. Instalado, os agentes ganham as ferramentas do GitHub com o token
 * do app, que o servidor renova sozinho. A outra entrada é um token pessoal, em Apps conectados.
 */
export function GithubAppDetalhe({ voltar }: { voltar: () => void }) {
  const ws = useEstado((e) => e.ws) as string
  const dono = useEstado((e) => e.painel?.cargo) === 'dono'
  const [estado, setEstado] = useState<EstadoGithubApp | null>(null)
  const [falhou, setFalhou] = useState(false)
  const [org, setOrg] = useState('')
  const [repos, setRepos] = useState<string[] | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [token, setToken] = useState(false)

  const carrega = useCallback(() => {
    setFalhou(false)
    api
      .githubApp(ws)
      .then(setEstado)
      .catch(() => setFalhou(true))
  }, [ws])
  useCarrega(carrega, [carrega], { aviso: (a) => a.tipo === 'conexao' })
  useVoltaNoEndereco(({ busca }) => {
    const msg = busca.get('mensagem')
    if (!busca.get('github') || !msg) return false
    avisa(msg, busca.get('github') === 'erro' ? { erro: true } : {})
    return true
  })

  const faz = async (f: () => Promise<void>) => {
    setOcupado(true)
    try {
      await f()
    } catch (e) {
      avisa((e as Error).message, { erro: true })
    } finally {
      setOcupado(false)
    }
  }

  const cria = () =>
    faz(async () => {
      const { acao, manifest } = await api.githubManifest(ws, org.trim() || undefined)
      enviaManifest(acao, manifest)
    })
  const instala = () =>
    faz(async () => {
      location.href = (await api.githubInstalar(ws)).acao
    })
  const testa = () =>
    faz(async () => {
      setRepos((await api.githubTestar(ws)).repositorios)
    })
  const desconecta = () =>
    faz(async () => {
      await api.githubDesconecta(ws)
      setRepos(null)
      avisa('GitHub desconectado')
      carrega()
    })

  const selo = !estado ? null : estado.estado === 'instalado' ? (
    <Etiqueta papel="pronto">Conectado</Etiqueta>
  ) : estado.estado === 'criado' ? (
    <Etiqueta papel="atencao">Falta instalar</Etiqueta>
  ) : estado.estado === 'erro' ? (
    <Etiqueta papel="erro" icone="aviso">
      Com problema
    </Etiqueta>
  ) : null

  return (
    <>
      <button type="button" className="link-voltar" onClick={voltar}>
        <Icone nome="esquerda" tamanho={14} /> Apps
      </button>
      <header className="detalhe-app-topo">
        <IconeApp app="github" nome="GitHub" tamanho={56} />
        <div className="item-textos">
          <h2>App do GitHub deste servidor</h2>
          <span className="item-sub">{selo ?? 'Ainda não criado'}</span>
        </div>
      </header>
      <p className="discreto">
        O GitHub cria o app já preenchido e volta para cá. Os agentes leem e mexem nos repositórios que você
        escolher (issues, pull requests, código); escrever pede o seu ok.
      </p>
      <section className="grupo-ajustes">
        <h3>App do broto no GitHub</h3>
        {falhou ? (
          <Falha nivel="h3" titulo="Não deu para ver o GitHub" aoTentar={carrega} />
        ) : !estado ? (
          <Esqueleto rotulo="Carregando o GitHub" linhas={2} alturaMinima={100} />
        ) : (
          <div className="lista-ajustes">
            {!estado.podeConectar && <p className="aviso-claude">{estado.motivo}</p>}
            {estado.erro && (
              <p className="erro-texto pequeno" role="alert">
                {estado.erro}
              </p>
            )}
            {estado.estado === 'nao_criado' && (
              <Linha
                titulo="Criar o app"
                texto="Um app só seu, criado na sua conta ou na organização. Só você e os repositórios que escolher."
              >
                <span className="linha">
                  <input
                    aria-label="Organização (opcional)"
                    placeholder="organização (opcional)"
                    value={org}
                    maxLength={39}
                    onChange={(e) => setOrg(e.target.value)}
                    disabled={!dono || !estado.podeConectar}
                  />
                  <Botao
                    tipo="principal"
                    pequeno
                    onClick={cria}
                    disabled={!dono || !estado.podeConectar || ocupado}
                  >
                    Criar no GitHub
                  </Botao>
                </span>
              </Linha>
            )}
            {estado.app && (
              <Linha
                titulo={
                  estado.instalacao ? `Instalado em ${estado.instalacao.conta || 'uma conta'}` : 'Instalar'
                }
                texto={
                  estado.instalacao
                    ? `App ${estado.app.slug}. Para mudar os repositórios, instale de novo.`
                    : 'Escolha a conta e os repositórios que os agentes podem ver.'
                }
              >
                <span className="linha">
                  {estado.instalacao && (
                    <Botao pequeno onClick={testa} disabled={!dono || ocupado}>
                      Testar
                    </Botao>
                  )}
                  <Botao
                    pequeno
                    tipo={estado.instalacao ? 'secundario' : 'principal'}
                    icone="externo"
                    onClick={instala}
                    disabled={!dono || !estado.podeConectar || ocupado}
                  >
                    {estado.instalacao ? 'Repositórios' : 'Instalar no GitHub'}
                  </Botao>
                </span>
              </Linha>
            )}
            {repos && (
              <div className="linha-ajuste coluna">
                <span className="item-nome">
                  {repos.length === 1 ? '1 repositório' : `${repos.length} repositórios`} ao alcance dos
                  agentes
                </span>
                <span className="item-sub">{repos.slice(0, 20).join(', ') || 'Nenhum'}</span>
              </div>
            )}
            {estado.app && (
              <Linha
                titulo="Desconectar"
                texto="Remove a instalação e apaga as credenciais do app neste servidor."
              >
                <Botao pequeno tipo="perigo" onClick={desconecta} disabled={!dono || ocupado}>
                  Desconectar
                </Botao>
              </Linha>
            )}
            {!dono && <p className="discreto pequeno">Só quem é dono do servidor conecta o GitHub.</p>}
          </div>
        )}
      </section>
      <section className="grupo-ajustes">
        <h3>Ou com um token pessoal</h3>
        <div className="lista-ajustes">
          <Linha
            titulo="Token clássico ou fine-grained"
            texto="Os agentes agem como você, com o que o token permite. Bom para começar ou sem endereço público."
          >
            <Botao pequeno onClick={() => setToken(true)}>
              Conectar com token
            </Botao>
          </Linha>
        </div>
      </section>
      {token && <ConectarApp app="github" fecha={() => setToken(false)} />}
    </>
  )
}
