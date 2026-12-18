import { type Cargo, type Convite, ESCOPOS, type Escopo } from '@broto/tipos'
import { useState } from 'react'
import { api, type Membro } from '../../cliente/api'
import { vai } from '../../cliente/rota'
import { fechaWorkspace, recarrega, useEstado } from '../../cliente/store'
import { useCarrega } from '../../ganchos/carga'
import { avisa } from '../../primitivas/Avisos'
import { Botao, Etiqueta, quando, Segmentado } from '../../primitivas/base'
import { Escolha } from '../../primitivas/Escolha'
import { Icone } from '../../primitivas/Icone'
import { Confirma, Modal } from '../../primitivas/Modal'
import { AvatarPessoa } from './Conta'

export const CARGOS: Record<Cargo, string> = { dono: 'Dono', admin: 'Admin', membro: 'Membro' }

export function PessoasSecao() {
  const ws = useEstado((e) => e.ws) as string
  const painel = useEstado((e) => e.painel)
  const eu = useEstado((e) => e.conta?.pessoa)
  const [dados, setDados] = useState<{ membros: Membro[]; convites: Convite[]; email: boolean } | null>(null)
  const [email, setEmail] = useState('')
  const [cargo, setCargo] = useState<'membro' | 'admin'>('membro')
  const [link, setLink] = useState<{ link: string; enviado: boolean; email: string } | null>(null)
  const [erro, setErro] = useState('')
  const [tirar, setTirar] = useState<string | null>(null)
  const [copiado, setCopiado] = useState(false)
  const [busca, setBusca] = useState('')
  const [visao, setVisao] = useState<Membro | null>(null)
  const carrega = () =>
    api
      .pessoas(ws)
      .then(setDados)
      .catch(() => {})
  useCarrega(carrega, [ws])
  if (!painel || !dados || !eu) return null
  const meuCargo = painel.cargo
  const pode = meuCargo !== 'membro'
  const convida = async (e: React.FormEvent) => {
    e.preventDefault()
    setErro('')
    const emails = [...new Set(email.split(/[\s,;]+/).filter(Boolean))]
    if (emails.length === 1) {
      try {
        const r = await api.convida(ws, emails[0] as string, cargo)
        setLink({ link: r.link, enviado: r.enviado, email: r.convite.email })
        setEmail('')
        carrega()
      } catch (x) {
        setErro((x as Error).message)
      }
      return
    }
    setLink(null)
    const falhas: string[] = []
    for (const e of emails)
      await api.convida(ws, e, cargo).catch((x) => falhas.push(`${e}: ${(x as Error).message}`))
    const foram = emails.length - falhas.length
    if (foram) avisa(`${foram} ${foram === 1 ? 'convite enviado' : 'convites enviados'}.`)
    setErro(falhas.join(' · '))
    setEmail(falhas.map((f) => f.split(':')[0]).join(', '))
    carrega()
  }
  return (
    <>
      <header className="ajustes-topo">
        <h2>Pessoas</h2>
      </header>
      {pode && (
        <section className="grupo-ajustes">
          <h3>Convidar</h3>
          <form className="linha convite-form" onSubmit={convida}>
            <input
              type="email"
              multiple
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@da-pessoa.com, outra@da-pessoa.com"
              aria-label="E-mails de quem convidar, separados por vírgula"
              required
            />
            <Escolha<'membro' | 'admin'>
              rotulo="Papel"
              valor={cargo}
              opcoes={[
                { valor: 'membro', rotulo: 'Membro', sub: 'Conversa e usa os agentes' },
                { valor: 'admin', rotulo: 'Admin', sub: 'Também muda ajustes, cofre e máquinas' },
              ]}
              muda={setCargo}
            />
            <Botao tipo="principal" pequeno icone="envelope" type="submit" disabled={!email.trim()}>
              Convidar
            </Botao>
          </form>
          {erro && <p className="erro-texto pequeno">{erro}</p>}
          {link && (
            <output className="token-novo">
              <p>
                {link.enviado
                  ? `Enviamos o convite para ${link.email}. O link também serve:`
                  : `Mande este link para ${link.email} (este servidor não envia e-mail):`}
              </p>
              <code>{link.link}</code>
              <Botao
                pequeno
                tipo="secundario"
                icone={copiado ? 'ok' : 'copiar'}
                onClick={() =>
                  navigator.clipboard?.writeText(link.link).then(() => {
                    setCopiado(true)
                    setTimeout(() => setCopiado(false), 1400)
                  })
                }
              >
                {copiado ? 'Copiado' : 'Copiar'}
              </Botao>
            </output>
          )}
          <p className="discreto pequeno">
            Membros conversam e usam os agentes. Admins também mudam ajustes, cofre e máquinas. Donos mudam
            papéis e apagam o workspace.
          </p>
        </section>
      )}
      <section className="grupo-ajustes">
        <h3>O que cada pessoa vê</h3>
        <p className="discreto pequeno">
          Em times grandes, cada um vê os setores de que faz parte. Donos, admins e quem tem “Ver todo o time”
          sempre veem tudo. Ver não é poder: o que cada um faz continua nos cargos.
        </p>
        <Segmentado
          rotulo="O que um membro vê por padrão"
          valor={painel.workspace.ajustes.visibilidade}
          desligado={!painel.permissoes.includes('workspace.ajustes')}
          muda={async (v) => {
            setErro('')
            try {
              await api.ajusta(ws, { ajustes: { visibilidade: v } })
              await recarrega()
            } catch (x) {
              setErro((x as Error).message)
            }
          }}
          opcoes={ESCOPOS.map((e) => ({ valor: e.id, texto: e.nome }))}
        />
      </section>
      <section className="grupo-ajustes">
        <div className="linha">
          <h3>No time · {dados.membros.length}</h3>
          <span className="espaco" />
          {dados.membros.length > 6 && (
            <input
              type="search"
              className="busca-pessoas"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por nome ou e-mail"
              aria-label="Buscar pessoa"
            />
          )}
        </div>
        <div className="lista-ajustes">
          {dados.membros
            .filter(
              (m) =>
                !busca.trim() || `${m.nome} ${m.email}`.toLowerCase().includes(busca.trim().toLowerCase()),
            )
            .map((m) => {
              const souEu = m.id === eu.id
              return (
                <div key={m.id} className="linha-ajuste linha-pessoa">
                  <AvatarPessoa nome={m.nome} foto={souEu ? eu.foto : null} />
                  <div className="item-textos">
                    <span className="item-nome">
                      {m.nome} {souEu && <span className="discreto">(você)</span>}
                    </span>
                    <span className="item-sub">{m.email}</span>
                  </div>
                  <button
                    type="button"
                    className="visao-pessoa"
                    disabled={!painel.permissoes.includes('pessoas.gerenciar')}
                    title="O que esta pessoa vê"
                    onClick={() => setVisao(m)}
                  >
                    <Icone nome="olho" tamanho={13} />
                    {textoVisao(m, painel.workspace.ajustes.visibilidade, painel.setores)}
                  </button>
                  {meuCargo === 'dono' && !souEu ? (
                    <Escolha<Cargo>
                      rotulo={`Papel de ${m.nome}`}
                      tamanho="p"
                      valor={m.cargo}
                      opcoes={(Object.entries(CARGOS) as [Cargo, string][]).map(([k, v]) => ({
                        valor: k,
                        rotulo: v,
                      }))}
                      muda={async (v) => {
                        setErro('')
                        try {
                          await api.mudaCargo(ws, m.id, v)
                          carrega()
                        } catch (x) {
                          setErro((x as Error).message)
                        }
                      }}
                    />
                  ) : (
                    <Etiqueta papel={m.cargo === 'dono' ? 'ia' : 'neutro'}>{CARGOS[m.cargo]}</Etiqueta>
                  )}
                  {(souEu || (pode && m.cargo !== 'dono') || meuCargo === 'dono') && (
                    <button
                      type="button"
                      className="botao-icone"
                      aria-label={souEu ? 'Sair do time' : `Tirar ${m.nome} do time`}
                      title={souEu ? 'Sair do time' : 'Tirar do time'}
                      onClick={() => setTirar(m.id)}
                    >
                      <Icone nome={souEu ? 'sair' : 'x'} tamanho={15} />
                    </button>
                  )}
                </div>
              )
            })}
        </div>
      </section>
      {visao && (
        <VisaoPessoa
          membro={visao}
          fecha={() => {
            setVisao(null)
            carrega()
          }}
        />
      )}
      {pode && dados.convites.length > 0 && (
        <section className="grupo-ajustes">
          <h3>Convites abertos</h3>
          <div className="lista-ajustes">
            {dados.convites.map((c) => (
              <div key={c.id} className="linha-ajuste">
                <Icone nome="envelope" tamanho={18} />
                <div className="item-textos">
                  <span className="item-nome">{c.email}</span>
                  <span className="item-sub">
                    {CARGOS[c.cargo]} · convidado {quando(c.criadoEm)}
                  </span>
                </div>
                <Botao
                  pequeno
                  tipo="fantasma"
                  onClick={() =>
                    navigator.clipboard?.writeText(`${location.origin}/convite/${c.token}`).then(
                      () => avisa('Link do convite copiado.'),
                      () => avisa('Não deu para copiar.', { erro: true }),
                    )
                  }
                >
                  Copiar link
                </Botao>
                <Botao
                  pequeno
                  tipo="fantasma"
                  onClick={async () => {
                    try {
                      await api.cancelaConvite(ws, c.id)
                      avisa(`Convite de ${c.email} cancelado.`)
                      carrega()
                    } catch (x) {
                      avisa((x as Error).message, { erro: true })
                    }
                  }}
                >
                  Cancelar
                </Botao>
              </div>
            ))}
          </div>
        </section>
      )}
      {tirar &&
        (() => {
          const m = dados.membros.find((x) => x.id === tirar)
          if (!m) return null
          const souEu = m.id === eu.id
          return (
            <Confirma
              titulo={souEu ? `Sair de ${painel.workspace.nome}?` : `Tirar ${m.nome} do time?`}
              texto={
                souEu
                  ? 'Você perde o acesso às conversas, aos agentes e aos arquivos deste workspace. Para voltar, alguém precisa convidar de novo.'
                  : `${m.nome} perde o acesso às conversas, aos agentes e aos arquivos deste workspace. O que fez fica na auditoria, e dá para convidar de novo depois.`
              }
              acao={souEu ? 'Sair do time' : 'Tirar do time'}
              fecha={() => setTirar(null)}
              confirma={async () => {
                setErro('')
                try {
                  await api.tiraDoTime(ws, m.id)
                  setTirar(null)
                  if (souEu) {
                    fechaWorkspace()
                    vai('/', true)
                  } else {
                    avisa(`${m.nome} saiu do time.`)
                    carrega()
                  }
                } catch (x) {
                  setTirar(null)
                  setErro((x as Error).message)
                }
              }}
            />
          )
        })()}
    </>
  )
}

const nomeEscopo = (e: Escopo) => ESCOPOS.find((x) => x.id === e)?.nome ?? e

function textoVisao(m: Membro, padrao: Escopo, setores: { id: string; nome: string }[]) {
  if (m.cargo !== 'membro') return 'Todo o time'
  const e = m.escopo ?? padrao
  const nomes = m.setores.map((id) => setores.find((s) => s.id === id)?.nome).filter(Boolean)
  if (e === 'setores') return nomes.length ? nomes.join(', ') : 'Os seus setores (nenhum ainda)'
  return `${nomeEscopo(e)}${m.escopo ? '' : ' (padrão)'}`
}

function VisaoPessoa({ membro: m, fecha }: { membro: Membro; fecha: () => void }) {
  const ws = useEstado((e) => e.ws) as string
  const painel = useEstado((e) => e.painel)
  const [escopo, setEscopo] = useState<Escopo | 'padrao'>(m.escopo ?? 'padrao')
  const [setores, setSetores] = useState<string[]>(m.setores)
  const [erro, setErro] = useState('')
  if (!painel) return null
  const salva = async () => {
    setErro('')
    try {
      await api.mudaVisao(ws, m.id, { escopo: escopo === 'padrao' ? null : escopo, setores })
      fecha()
    } catch (x) {
      setErro((x as Error).message)
    }
  }
  const padrao = painel.workspace.ajustes.visibilidade
  return (
    <Modal
      titulo={`O que ${m.nome.split(' ')[0]} vê`}
      texto={m.cargo !== 'membro' ? 'Como admin ou dono, vê todo o time de qualquer jeito.' : undefined}
      fecha={fecha}
      largura="medio"
      rodape={
        <>
          <Botao tipo="fantasma" onClick={fecha}>
            Cancelar
          </Botao>
          <Botao tipo="principal" onClick={salva}>
            Salvar
          </Botao>
        </>
      }
    >
      <Escolha<Escopo | 'padrao'>
        rotulo="Escopo"
        cheia
        valor={escopo}
        muda={setEscopo}
        opcoes={[
          { valor: 'padrao', rotulo: `Padrão do workspace (${nomeEscopo(padrao).toLowerCase()})` },
          ...ESCOPOS.map((e) => ({ valor: e.id, rotulo: e.nome, sub: e.descricao })),
        ]}
      />
      <p className="secao-titulo">SETORES DE QUE FAZ PARTE</p>
      {painel.setores.length === 0 ? (
        <p className="discreto pequeno">Nenhum setor criado ainda.</p>
      ) : (
        <div className="filtros">
          {painel.setores.map((s) => {
            const tem = setores.includes(s.id)
            return (
              <button
                key={s.id}
                type="button"
                className={`pilula ${tem ? 'sel' : ''}`}
                aria-pressed={tem}
                onClick={() => setSetores(tem ? setores.filter((x) => x !== s.id) : [...setores, s.id])}
              >
                {tem && <Icone nome="ok" tamanho={12} />} {s.nome}
              </button>
            )
          })}
        </div>
      )}
      {erro && <p className="erro-texto">{erro}</p>}
    </Modal>
  )
}
