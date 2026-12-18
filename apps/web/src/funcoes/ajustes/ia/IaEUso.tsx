import { type Agente, type ContaIa, type Esforco, PROVEDORES, type Provedor } from '@broto/tipos'
import { useCallback, useState } from 'react'
import { api, type Provedores } from '../../../cliente/api'
import type { ProvedoresComCodex } from '../../../cliente/codex'
import { vai } from '../../../cliente/rota'
import { recarrega, useEstado } from '../../../cliente/store'
import { nomeDoModelo } from '../../../comum/Modelo'
import { useCarrega } from '../../../ganchos/carga'
import { avisa } from '../../../primitivas/Avisos'
import { Broto } from '../../../primitivas/Broto'
import { Botao, BotaoIcone, Etiqueta, quando } from '../../../primitivas/base'
import { Escolha, type Opcao } from '../../../primitivas/Escolha'
import { Esqueleto, Falha } from '../../../primitivas/Estados'
import { Icone } from '../../../primitivas/Icone'
import { Logo, temLogo } from '../../../primitivas/Logo'
import { Menu } from '../../../primitivas/Menu'
import { AdicionaConta } from '../AdicionaConta'
import { Uso } from '../Ajustes'
import { ModelosLocais } from '../ModelosLocais'
import { TopoAjustes } from '../TopoAjustes'
import type { ProvedorDaLista } from './contagemDosProvedores'
import { detalheDaConta, SeloConta } from './contas'
import { InstalaCodex } from './InstalaCodex'
import { ResumoDosProvedores } from './ResumoDosProvedores'
import { VersaoClaudeCode } from './VersaoClaudeCode'
import { VozFalada } from './VozFalada'
import { DicionarioDaVoz, VozSecao } from './VozSecao'

const IA: Record<string, { nome: string; cor: string; letra: string }> = {
  'claude-code': { nome: 'Claude', cor: '#d97757', letra: 'C' },
  get codex() {
    return { ...(IA.openai as { cor: string }), nome: 'Codex', letra: 'X' }
  },
  anthropic: { nome: 'API da Anthropic', cor: '#d97757', letra: 'A' },
  openai: { nome: 'OpenAI', cor: '#10a37f', letra: 'O' },
  ollama: { nome: 'Modelo local', cor: '#a3a3a3', letra: 'L' },
  demo: { nome: 'Demonstração', cor: '#9d80f0', letra: 'D' },
}

function LogoIa({ provedor, tamanho = 34 }: { provedor: string; tamanho?: number }) {
  const ia = IA[provedor] ?? { cor: '#9d80f0', letra: '?' }
  return (
    <span
      className="icone-app"
      style={{ width: tamanho, height: tamanho, '--cor-app': ia.cor } as never}
      aria-hidden="true"
    >
      {temLogo(provedor) ? <Logo id={provedor} tamanho={Math.round(tamanho * 0.55)} /> : ia.letra}
    </span>
  )
}

const entraPorLogin = (c: ContaIa) => c.provedor === 'claude-code' || (c.provedor === 'codex' && !c.ultimos4)

function quemPensa(conta: ContaIa, contas: ContaIa[], agentes: Agente[]): Agente[] {
  const primeira = contas.find(
    (x) => x.provedor === conta.provedor && !x.removidaEm && (x.estado === 'ativa' || x.estado === 'limite'),
  )
  return agentes.filter(
    (a) =>
      a.contaIaId === conta.id ||
      (!a.contaIaId &&
        a.provedor === conta.provedor &&
        primeira?.id === conta.id &&
        conta.provedor !== 'ollama'),
  )
}

const nomes = (as: Agente[]) =>
  as.length === 0
    ? 'Nenhum agente pensa com ela'
    : `${as
        .slice(0, 3)
        .map((a) => a.nome)
        .join(
          ', ',
        )}${as.length > 3 ? ` e mais ${as.length - 3}` : ''} ${as.length === 1 ? 'pensa' : 'pensam'} com ela`

export function IaSecao({ sub }: { sub?: string | undefined }) {
  const ws = useEstado((e) => e.ws) as string
  const podeUso = useEstado((e) => e.painel?.permissoes.includes('custos.ver'))
  const aba = sub === 'uso' ? 'uso' : sub === 'voz' ? 'voz' : 'contas'
  return (
    <>
      <TopoAjustes titulo="IA e uso" texto="Com que os agentes pensam, em que ordem, e quanto já usaram." />
      <nav className="abas-pagina" aria-label="IA e uso">
        {(
          [
            ['contas', 'Contas de IA', ''],
            ['voz', 'Voz', '/voz'],
            ...(podeUso ? [['uso', 'Uso', '/uso']] : []),
          ] as [string, string, string][]
        ).map(([k, t, r]) => (
          <button
            key={k}
            type="button"
            className={aba === k ? 'sel' : ''}
            aria-current={aba === k ? 'page' : undefined}
            onClick={() => vai(`/w/${ws}/ajustes/ia${r}`)}
          >
            {t}
          </button>
        ))}
      </nav>
      {aba === 'uso' ? (
        <Uso semTopo />
      ) : aba === 'voz' ? (
        <>
          <VozSecao />
          <VozFalada />
          <DicionarioDaVoz />
        </>
      ) : (
        <ContasDeIa />
      )}
    </>
  )
}

function ContasDeIa() {
  const ws = useEstado((e) => e.ws) as string
  const agentes = useEstado((e) => e.painel?.agentes) ?? []
  const podeContas = useEstado((e) => e.painel?.permissoes.includes('chaves.ia'))
  const [contas, setContas] = useState<ContaIa[] | null>(null)
  const [prov, setProv] = useState<Provedores | null>(null)
  const [falhou, setFalhou] = useState(false)
  const [adicionando, setAdicionando] = useState<{ reentra?: ContaIa } | null>(null)
  const [renomeando, setRenomeando] = useState<{ id: string; nome: string } | null>(null)
  const [filtro, setFiltro] = useState<ProvedorDaLista | null>(null)

  const carrega = useCallback(() => {
    setFalhou(false)
    api
      .provedores(ws)
      .then(setProv)
      .catch(() => {})
    if (!podeContas) return setContas([])
    api
      .contasIa(ws)
      .then(setContas)
      .catch(() => setFalhou(true))
  }, [ws, podeContas])
  useCarrega(carrega, [carrega], { aviso: (a) => a.tipo === 'contas_ia' })

  const tenta = async (f: () => Promise<unknown>) => {
    try {
      await f()
      carrega()
    } catch (e) {
      avisa((e as Error).message, { erro: true })
    }
  }
  const visiveis = (contas ?? []).filter((c) => !c.removidaEm)
  const remove = (c: ContaIa) =>
    tenta(async () => {
      await api.removeContaIa(ws, c.id)
      avisa(`Conta ${c.apelido} removida`, { desfazer: () => tenta(() => api.restauraContaIa(ws, c.id)) })
    })
  const move = (c: ContaIa, passo: -1 | 1) =>
    tenta(() => {
      const ids = (contas ?? []).map((x) => x.id)
      const mesmas = visiveis.filter((x) => x.provedor === c.provedor)
      const outra = mesmas[mesmas.findIndex((x) => x.id === c.id) + passo]
      if (!outra) return Promise.resolve()
      const a = ids.indexOf(c.id)
      const b = ids.indexOf(outra.id)
      ;[ids[a], ids[b]] = [ids[b] as string, ids[a] as string]
      return api.reordenaContasIa(ws, ids)
    })

  const doCofre = (prov?.segredos ?? []).filter(
    (s) => ['ANTHROPIC_API_KEY', 'OPENAI_API_KEY'].includes(s.nome) && (s.guardado || s.noAmbiente),
  )
  const grupos = (['claude-code', 'codex', 'anthropic', 'openai'] as Provedor[])
    .map((p) => ({ p, contas: visiveis.filter((c) => c.provedor === p) }))
    .filter((g) => g.contas.length > 1)

  return (
    <>
      {contas && contas.length + doCofre.length > 0 && (
        <ResumoDosProvedores
          contas={visiveis}
          agentes={agentes}
          claudeDetectado={Boolean(prov?.claudeCode.instalado)}
          chaves={doCofre.map((s) => (s.nome === 'OPENAI_API_KEY' ? 'openai' : 'anthropic'))}
          filtro={filtro}
          muda={setFiltro}
          logo={(p) => <LogoIa provedor={p} />}
        />
      )}
      <section className="grupo-apps">
        <h3>Contas</h3>
        <p className="discreto pequeno">
          Planos, chaves de API e modelos locais com que os agentes podem pensar.
        </p>
        {falhou ? (
          <Falha nivel="h3" titulo="Não deu para carregar as contas" aoTentar={carrega} />
        ) : !contas ? (
          <Esqueleto rotulo="Carregando as contas" linhas={3} alturaMinima={140} />
        ) : (
          <ul className="lista-apps">
            {visiveis
              .filter((c) => !filtro || c.provedor === filtro)
              .map((c) => {
                const quem = quemPensa(c, visiveis, agentes)
                return (
                  <li key={c.id} className="linha-conta">
                    <LogoIa
                      provedor={c.provedor === 'ollama' && c.runtime === 'lmstudio' ? 'lmstudio' : c.provedor}
                    />
                    <span className="item-textos">
                      {renomeando?.id === c.id ? (
                        <form
                          className="linha"
                          onSubmit={(e) => {
                            e.preventDefault()
                            const novo = renomeando.nome.trim()
                            setRenomeando(null)
                            if (novo && novo !== c.apelido)
                              tenta(() => api.mudaContaIa(ws, c.id, { apelido: novo }))
                          }}
                        >
                          <input
                            aria-label={`Novo nome da conta ${c.apelido}`}
                            value={renomeando.nome}
                            maxLength={80}
                            autoFocus
                            onChange={(e) => setRenomeando({ id: c.id, nome: e.target.value })}
                            onKeyDown={(e) => e.key === 'Escape' && setRenomeando(null)}
                          />
                          <Botao tipo="principal" pequeno type="submit">
                            Salvar
                          </Botao>
                        </form>
                      ) : (
                        <span className="item-nome">
                          {c.apelido} <SeloConta conta={c} />
                        </span>
                      )}
                      <span className="item-sub">{detalheDaConta(c)}</span>
                      {c.motivo && (c.estado === 'invalida' || c.estado === 'limite') ? (
                        <span
                          className={`item-sub ${c.estado === 'invalida' ? 'papel-texto-erro' : 'papel-texto-atencao'}`}
                        >
                          {c.motivo}
                        </span>
                      ) : (
                        <span className="item-sub">{nomes(quem)}</span>
                      )}
                    </span>
                    <span className="pilha-brotos" aria-hidden="true">
                      {quem.slice(0, 3).map((a) => (
                        <Broto key={a.id} cor={a.cor} agenteId={a.id} expressao={a.expressao} tamanho={22} />
                      ))}
                    </span>
                    {entraPorLogin(c) && c.estado === 'invalida' && podeContas && (
                      <Botao pequeno onClick={() => setAdicionando({ reentra: c })}>
                        Entrar de novo
                      </Botao>
                    )}
                    <Menu
                      rotulo={`Ações da conta ${c.apelido}`}
                      itens={[
                        ...(entraPorLogin(c)
                          ? [
                              {
                                rotulo: 'Entrar de novo',
                                icone: 'chave',
                                faz: () => setAdicionando({ reentra: c }),
                              },
                            ]
                          : []),
                        {
                          rotulo: 'Renomear',
                          icone: 'lapis',
                          faz: () => setRenomeando({ id: c.id, nome: c.apelido }),
                        },
                        {
                          rotulo: c.estado === 'desativada' ? 'Voltar a usar' : 'Pausar',
                          icone: c.estado === 'desativada' ? 'play' : 'pausa',
                          faz: () =>
                            tenta(() =>
                              api.mudaContaIa(ws, c.id, {
                                estado: c.estado === 'desativada' ? 'ativa' : 'desativada',
                              }),
                            ),
                        },
                        {
                          rotulo: 'Remover',
                          icone: 'lixo',
                          perigo: true,
                          separa: true,
                          faz: () => remove(c),
                        },
                      ]}
                    />
                  </li>
                )
              })}
            {prov?.claudeCode.instalado && !visiveis.some((c) => c.provedor === 'claude-code') && (
              <li className="linha-conta">
                <LogoIa provedor="claude-code" />
                <span className="item-textos">
                  <span className="item-nome">Claude Code deste servidor</span>
                  <span className="item-sub">
                    O login do claude desta máquina. Vale enquanto não houver conta Claude aqui.
                  </span>
                </span>
              </li>
            )}
            {doCofre.map((s) => (
              <li key={s.nome} className="linha-conta">
                <LogoIa provedor={s.nome === 'OPENAI_API_KEY' ? 'openai' : 'anthropic'} />
                <span className="item-textos">
                  <span className="item-nome">
                    {s.nome === 'OPENAI_API_KEY' ? 'Chave da OpenAI' : 'Chave da Anthropic'} do{' '}
                    {s.guardado ? 'cofre' : 'ambiente'}
                  </span>
                  <span className="item-sub">Vale enquanto não houver conta desse tipo aqui.</span>
                </span>
                {s.guardado && podeContas && (
                  <BotaoIcone
                    icone="lixo"
                    rotulo={`Apagar ${s.nome}`}
                    onClick={() => tenta(() => api.apagaSegredo(ws, s.nome))}
                  />
                )}
              </li>
            ))}
            {podeContas && (
              <li>
                <button type="button" className="linha-app" onClick={() => setAdicionando({})}>
                  <span className="icone-app icone-mais" aria-hidden="true">
                    <Icone nome="mais" tamanho={16} />
                  </span>
                  <span className="item-textos">
                    <span className="item-nome">Adicionar conta</span>
                    <span className="item-sub">
                      Conta Claude, chave da Anthropic ou da OpenAI, endereço compatível ou modelo local
                    </span>
                  </span>
                  <Icone nome="direita" tamanho={16} />
                </button>
              </li>
            )}
          </ul>
        )}
      </section>
      {prov?.claudeCode.instalado && (
        <VersaoClaudeCode ws={ws} pode={Boolean(podeContas)} logo={<LogoIa provedor="claude-code" />} />
      )}
      {(prov as ProvedoresComCodex | null)?.codex?.instalado ? (
        <VersaoClaudeCode
          ws={ws}
          pode={Boolean(podeContas)}
          programa="codex"
          logo={<LogoIa provedor="codex" />}
        />
      ) : (
        prov && (
          <InstalaCodex
            ws={ws}
            pode={Boolean(podeContas)}
            logo={<LogoIa provedor="codex" />}
            pronto={carrega}
          />
        )
      )}

      {grupos.length > 0 && (
        <section className="grupo-apps">
          <h3>Ordem de uso</h3>
          <p className="discreto pequeno">No limite, os agentes passam para a próxima conta do mesmo tipo.</p>
          {grupos.map((g) => (
            <div key={g.p} className="ordem-grupo">
              <p className="campo-rotulo">{IA[g.p]?.nome}</p>
              <ol className="ordem-contas">
                {g.contas.map((c, i) => (
                  <li key={c.id}>
                    <span className="ordem-numero">{i + 1}</span>
                    <span className="item-textos">
                      <span className="item-nome">{c.apelido}</span>
                      {c.estado !== 'ativa' && (
                        <span className="item-sub">
                          {c.estado === 'desativada' ? 'Pausada · pulada' : 'Pulada agora'}
                        </span>
                      )}
                    </span>
                    <BotaoIcone
                      icone="cima"
                      rotulo={`Usar ${c.apelido} antes`}
                      disabled={i === 0}
                      onClick={() => move(c, -1)}
                    />
                    <BotaoIcone
                      icone="baixo"
                      rotulo={`Usar ${c.apelido} depois`}
                      disabled={i === g.contas.length - 1}
                      onClick={() => move(c, 1)}
                    />
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </section>
      )}

      <QuemPensa contas={visiveis} provedores={prov} />
      <ModelosLocais />

      {adicionando && (
        <AdicionaConta
          ws={ws}
          {...(adicionando.reentra ? { reentra: adicionando.reentra } : {})}
          fecha={() => setAdicionando(null)}
          pronta={(c) => {
            avisa(adicionando.reentra ? `${c.apelido} conectada de novo` : `Conta ${c.apelido} adicionada`)
            carrega()
          }}
        />
      )}
    </>
  )
}

function QuemPensa({ contas, provedores: p }: { contas: ContaIa[]; provedores: Provedores | null }) {
  const painel = useEstado((e) => e.painel)
  const [erro, setErro] = useState('')
  if (!painel) return null
  const pode = painel.cargo !== 'membro'
  const modelosDe = (id: string) =>
    id === 'ollama'
      ? p?.ollama.modelos.length
        ? p.ollama.modelos
        : ['llama3.2']
      : (PROVEDORES.find((x) => x.id === id)?.modelos ?? [])
  const tipos = PROVEDORES.filter((x) => x.id !== 'demo')
  const comConta = contas.filter((c) => ['claude-code', 'codex', 'anthropic', 'openai'].includes(c.provedor))
  const opcoesAgente: Opcao[] = [
    ...comConta.map((c) => ({
      valor: `conta:${c.id}`,
      rotulo: c.apelido,
      sub: detalheDaConta(c),
      grupo: 'Uma conta fixa',
    })),
    ...tipos.map((t) => ({
      valor: `auto:${t.id}`,
      rotulo: IA[t.id]?.nome ?? t.nome,
      sub: contas.some((c) => c.provedor === t.id) ? 'A primeira com limite, na ordem' : t.nome,
      grupo: 'Pela ordem',
    })),
  ]
  const valorDe = (a: Agente) => (a.contaIaId ? `conta:${a.contaIaId}` : `auto:${a.provedor}`)
  const escolhe = async (a: Agente, v: string) => {
    setErro('')
    const [tipo, id] = v.split(':') as [string, string]
    const conta = tipo === 'conta' ? contas.find((c) => c.id === id) : undefined
    const provedor = (conta?.provedor ?? id) as Provedor
    const modelo = provedor === a.provedor ? a.modelo : (modelosDe(provedor)[0] ?? '')
    try {
      await api.mudaAgente(painel.workspace.id, a.id, { provedor, modelo, contaIaId: conta?.id ?? null })
    } catch (e) {
      setErro((e as Error).message)
    }
  }
  const padrao = painel.workspace.ajustes.cerebroPadrao
  const mudaPadrao = async (provedor: string, modelo: string) => {
    setErro('')
    try {
      await api.ajusta(painel.workspace.id, {
        ajustes: { cerebroPadrao: provedor ? { provedor: provedor as Provedor, modelo } : null },
      })
      await recarrega()
    } catch (e) {
      setErro((e as Error).message)
    }
  }
  const Modelo = ({
    provedor,
    valor,
    muda,
    rotulo,
  }: {
    provedor: string
    valor: string
    muda: (m: string) => void
    rotulo: string
  }) => {
    const ms = [...new Set([valor, ...modelosDe(provedor)].filter(Boolean))]
    if (ms.length < 2)
      return <span className="discreto pequeno">{nomeDoModelo(provedor, valor || ms[0] || '')}</span>
    return (
      <Escolha
        rotulo={rotulo}
        tamanho="p"
        desativado={!pode}
        valor={valor}
        opcoes={ms.map((m) => ({ valor: m, rotulo: nomeDoModelo(provedor, m), sub: m }))}
        muda={muda}
      />
    )
  }
  const ESFORCOS: Opcao<Esforco>[] = [
    { valor: 'baixo', rotulo: 'Esforço baixo' },
    { valor: 'medio', rotulo: 'Esforço médio' },
    { valor: 'alto', rotulo: 'Esforço alto' },
  ]
  return (
    <section className="grupo-apps">
      <h3>Quem pensa</h3>
      <p className="discreto pequeno">
        A IA de cada agente. Pela ordem, ele passa para a próxima conta quando uma fica sem limite.
      </p>
      {erro && (
        <p className="erro-texto pequeno" role="alert">
          {erro}
        </p>
      )}
      <ul className="lista-apps quem-pensa">
        <li className="linha-conta">
          <span className="icone-app icone-mais" aria-hidden="true">
            <Icone nome="mais" tamanho={16} />
          </span>
          <span className="item-textos">
            <span className="item-nome">Agentes novos</span>
            <span className="item-sub">Com que um agente novo já nasce. Cada um pode trocar depois.</span>
          </span>
          <Escolha
            rotulo="IA dos agentes novos"
            tamanho="p"
            desativado={!pode}
            valor={padrao?.provedor ?? ''}
            opcoes={[
              { valor: '', rotulo: 'A melhor disponível' },
              ...tipos.map((t) => ({ valor: t.id, rotulo: IA[t.id]?.nome ?? t.nome })),
            ]}
            muda={(v) => mudaPadrao(v, modelosDe(v)[0] ?? '')}
          />
          {padrao && (
            <Modelo
              provedor={padrao.provedor}
              valor={padrao.modelo}
              rotulo="Modelo dos agentes novos"
              muda={(m) => mudaPadrao(padrao.provedor, m)}
            />
          )}
        </li>
        {painel.agentes.map((a) => (
          <li key={a.id} className="linha-conta">
            <Broto cor={a.cor} agenteId={a.id} expressao={a.expressao} tamanho={30} />
            <span className="item-textos">
              <span className="item-nome">{a.nome}</span>
              {a.funcao && <span className="item-sub">{a.funcao}</span>}
            </span>
            <Escolha
              rotulo={`IA de ${a.nome}`}
              tamanho="p"
              desativado={!pode}
              valor={valorDe(a)}
              opcoes={opcoesAgente}
              muda={(v) => escolhe(a, v)}
            />
            <Modelo
              provedor={a.provedor}
              valor={a.modelo}
              rotulo={`Modelo de ${a.nome}`}
              muda={(m) =>
                api.mudaAgente(painel.workspace.id, a.id, { modelo: m }).catch((e) => setErro(e.message))
              }
            />
            <Escolha<Esforco>
              rotulo={`Esforço de ${a.nome}`}
              tamanho="p"
              variante="fantasma"
              desativado={!pode}
              valor={a.esforco}
              opcoes={ESFORCOS}
              muda={(v) =>
                api.mudaAgente(painel.workspace.id, a.id, { esforco: v }).catch((e) => setErro(e.message))
              }
            />
          </li>
        ))}
      </ul>
    </section>
  )
}
