import { type Mudanca, NOME_CAMPO, valorLegivel } from '@broto/tipos'
import { useState } from 'react'
import { api } from '../cliente/api'
import { useEstado } from '../cliente/store'
import { resumoDaMudanca } from '../comum/Gestao'
import { useCarrega } from '../ganchos/carga'
import { Broto } from '../primitivas/Broto'
import { Botao, Etiqueta, iniciais, quando, Vazio } from '../primitivas/base'
import { Escolha } from '../primitivas/Escolha'
import { Icone } from '../primitivas/Icone'
import { TopoAjustes } from './TopoAjustes'

/**
 * O histórico de mudanças de configuração: de pessoas (pela tela) e de agentes (o braço direito),
 * com o antes e o depois de cada campo, em nome de quem, por quê, e desfazer.
 */
export function HistoricoSecao() {
  const painel = useEstado((e) => e.painel)
  const ws = painel?.workspace.id ?? ''
  const [lista, setLista] = useState<Mudanca[] | null>(null)
  const [filtro, setFiltro] = useState('')
  const [aberta, setAberta] = useState<string | null>(null)
  const [erro, setErro] = useState<{ id: string; texto: string } | null>(null)
  useCarrega(
    () => {
      if (!ws) return
      api
        .mudancas(ws, filtro || undefined)
        .then(setLista)
        .catch(() => setLista([]))
    },
    [ws, filtro],
    { aviso: (a) => a.tipo === 'mudanca' },
  )
  if (!painel) return null
  const agente = (id: string | null) => painel.agentes.find((a) => a.id === id)
  const pessoa = (id: string | null) => painel.membros.find((m) => m.id === id)
  const desfaz = async (m: Mudanca) => {
    setErro(null)
    try {
      await api.desfazMudanca(ws, m.id)
    } catch (x) {
      setErro({ id: m.id, texto: (x as Error).message })
    }
  }
  return (
    <section className="grupo-ajustes">
      <TopoAjustes
        titulo="Histórico de mudanças"
        texto="Toda mudança feita por uma pessoa ou pelo braço direito. Desfazer volta o valor de antes. O que foi apagado do cofre, dos apps ou das máquinas não volta."
      >
        <Escolha
          rotulo="Filtrar"
          tamanho="p"
          valor={filtro}
          muda={setFiltro}
          opcoes={[
            { valor: '', rotulo: 'Tudo' },
            { valor: ws, rotulo: 'Ajustes do workspace' },
            ...painel.agentes.map((a) => ({ valor: a.id, rotulo: a.nome })),
            ...painel.membros.map((x) => ({ valor: x.id, rotulo: x.nome })),
            ...painel.setores.map((x) => ({ valor: x.id, rotulo: `Setor ${x.nome}` })),
            ...painel.cargosTime.map((x) => ({ valor: x.id, rotulo: `Cargo ${x.nome}` })),
          ]}
        />
      </TopoAjustes>
      {!lista ? (
        <p className="discreto">Carregando…</p>
      ) : lista.length === 0 ? (
        <Vazio
          titulo="Nada mudou ainda"
          texto="Quando alguém mudar um agente ou um ajuste, aparece aqui."
          estado="parado"
        />
      ) : (
        <ul className="historico-lista">
          {lista.map((m) => {
            const ag = m.autorTipo === 'agente' ? agente(m.autorId) : undefined
            const p = m.autorTipo === 'pessoa' ? pessoa(m.autorId) : undefined
            const emNome = m.autorTipo === 'agente' ? pessoa(m.emNomeDe) : undefined
            const abre = aberta === m.id
            // ao apagar, o diff mostra o que existia (sem as listas de ids e o registro inteiro)
            const campos =
              m.acao === 'apagar'
                ? Object.entries(m.antes ?? {})
                    .filter(([, v]) => v === null || typeof v !== 'object')
                    .map(([k]) => k)
                : Object.keys(m.depois)
            const semVolta = m.acao === 'apagar' && ['cofre', 'conexao', 'maquina'].includes(m.alvoTipo)
            return (
              <li key={m.id} className={m.desfeitaEm ? 'desfeita' : ''}>
                <div className="historico-linha">
                  <span className="historico-autor" title={ag?.nome ?? p?.nome ?? ''}>
                    {ag ? (
                      <Broto cor={ag.cor} agenteId={ag.id} expressao={ag.expressao} tamanho={22} />
                    ) : (
                      <span className="avatar-pessoa pequeno">{iniciais(p?.nome ?? '?')}</span>
                    )}
                  </span>
                  <button
                    type="button"
                    className="historico-texto"
                    aria-expanded={abre}
                    onClick={() => setAberta(abre ? null : m.id)}
                  >
                    <span>
                      <strong>{ag?.nome ?? p?.nome ?? 'Alguém'}</strong>{' '}
                      {resumoDaMudanca(m).replace(/^./, (x) => x.toLowerCase())}
                      {m.desfeitaEm && <Etiqueta papel="neutro">desfeita</Etiqueta>}
                    </span>
                    <span className="discreto pequeno">
                      {quando(m.criadoEm)}
                      {emNome ? ` · a pedido de ${emNome.nome}` : ''}
                      {m.propostaId ? ' · por proposta' : ''}
                      {m.motivo ? ` · ${m.motivo}` : ''}
                    </span>
                  </button>
                  {!m.desfeitaEm && m.acao !== 'desfazer' && !semVolta && (
                    <Botao pequeno tipo="fantasma" icone="desfazer" onClick={() => desfaz(m)}>
                      Desfazer
                    </Botao>
                  )}
                </div>
                {erro?.id === m.id && <p className="erro-texto pequeno">{erro.texto}</p>}
                {abre && (
                  <dl className="historico-diff">
                    {campos.map((k) => (
                      <div key={k}>
                        <dt>{NOME_CAMPO[k] ?? k}</dt>
                        {m.antes && (
                          <dd className="antes">
                            <Icone nome="menos" tamanho={11} /> <code>{valorLegivel(m.antes[k])}</code>
                          </dd>
                        )}
                        <dd className="depois">
                          <Icone nome="mais" tamanho={11} /> <code>{valorLegivel(m.depois[k])}</code>
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
