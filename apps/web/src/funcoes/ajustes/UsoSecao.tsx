import { custo, type Evento, temPreco } from '@broto/tipos'
import { useState } from 'react'
import { api } from '../../cliente/api'
import { recarrega, useEstado } from '../../cliente/store'
import { useCarrega } from '../../ganchos/carga'
import { Broto } from '../../primitivas/Broto'
import { Botao, quando } from '../../primitivas/base'
import { Escolha } from '../../primitivas/Escolha'
import { dinheiro } from '../../primitivas/Gente'
import { Icone } from '../../primitivas/Icone'
import { opcaoAgente } from '../../primitivas/opcoes'
import { AvatarPessoa } from './Conta'

export function baixaCsv(nome: string, linhas: (string | number)[][]) {
  const txt = linhas
    .map((l) =>
      l.map((v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))).join(','),
    )
    .join('\n')
  const url = URL.createObjectURL(new Blob([`\ufeff${txt}`], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function TetoDoMes() {
  const painel = useEstado((e) => e.painel)
  const [valor, setValor] = useState(
    painel?.workspace.ajustes.tetoMensal ? String(painel.workspace.ajustes.tetoMensal) : '',
  )
  const [gasto, setGasto] = useState<number | null>(null)
  const ws = painel?.workspace
  useCarrega(() => {
    if (!ws) return
    const inicio = new Date()
    inicio.setDate(1)
    const dias = Math.max(1, Math.ceil((Date.now() - inicio.setHours(0, 0, 0, 0)) / 86_400_000))
    api
      .uso(ws.id, dias)
      .then((u) =>
        setGasto(
          u.reduce((s, x) => {
            const a = painel?.agentes.find((y) => y.id === x.agenteId)
            return s + (a ? (custo(a.provedor, a.modelo, x.entrada, x.saida, ws.ajustes.precos) ?? 0) : 0)
          }, 0),
        ),
      )
      .catch(() => {})
  }, [ws, painel?.agentes])
  if (!painel || !ws) return null
  const teto = ws.ajustes.tetoMensal
  const pode = painel.cargo !== 'membro'
  const n = Number(valor.replace(',', '.'))
  const valido = valor === '' || (Number.isFinite(n) && n > 0)
  const mudou = valor === '' ? teto !== null : n !== teto
  const parte = teto && gasto !== null ? Math.min(100, (gasto / teto) * 100) : 0
  return (
    <section className="cartao teto-mes">
      <div className="linha">
        <span className="item-textos">
          <span className="item-nome">Teto do mês</span>
          <span className="item-sub">
            {gasto === null ? '…' : `${dinheiro(gasto)} gastos neste mês`}
            {teto ? ` de ${dinheiro(teto)}` : ' · sem teto'}
          </span>
        </span>
        <span className="espaco" />
        <form
          className="linha"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!valido) return
            await api.ajusta(ws.id, { ajustes: { tetoMensal: valor === '' ? null : n } })
            await recarrega()
          }}
        >
          <span className="prefixo-campo">US$</span>
          <input
            inputMode="decimal"
            value={valor}
            disabled={!pode}
            onChange={(e) => setValor(e.target.value)}
            placeholder="sem teto"
            aria-label="Teto do mês em dólares"
            aria-invalid={!valido}
            className="campo-curto"
          />
          {mudou && pode && (
            <Botao pequeno type="submit" disabled={!valido}>
              Salvar
            </Botao>
          )}
        </form>
      </div>
      {teto ? (
        <div className={`barra-uso ${parte >= 90 ? 'quase' : ''}`} aria-hidden="true">
          <span style={{ width: `${parte}%` }} />
        </div>
      ) : null}
      <p className="discreto pequeno">
        Ao chegar no teto, os agentes param e avisam. Cada agente pode ter o próprio limite no perfil.
      </p>
    </section>
  )
}

export function PrecosProprios() {
  const painel = useEstado((e) => e.painel)
  const [edita, setEdita] = useState<Record<string, { entrada: string; saida: string }>>({})
  if (!painel) return null
  const ws = painel.workspace
  const precos = ws.ajustes.precos
  const modelos = [
    ...new Set(painel.agentes.filter((a) => !temPreco(a.provedor, a.modelo)).map((a) => a.modelo)),
  ]
  if (!modelos.length) return null
  const pode = painel.cargo !== 'membro'
  return (
    <section className="grupo-ajustes">
      <h3>Preço dos modelos sem tabela</h3>
      <div className="lista-ajustes">
        {modelos.map((m) => {
          const atual = precos[m]
          const e = edita[m] ?? {
            entrada: atual ? String(atual.entrada) : '',
            saida: atual ? String(atual.saida) : '',
          }
          const num = (v: string) => Number(v.replace(',', '.'))
          const ok = e.entrada !== '' && e.saida !== '' && num(e.entrada) >= 0 && num(e.saida) >= 0
          return (
            <form
              key={m}
              className="linha-ajuste"
              onSubmit={async (ev) => {
                ev.preventDefault()
                if (!ok) return
                await api.ajusta(ws.id, {
                  ajustes: { precos: { ...precos, [m]: { entrada: num(e.entrada), saida: num(e.saida) } } },
                })
                await recarrega()
                setEdita(({ [m]: _, ...resto }) => resto)
              }}
            >
              <div className="item-textos">
                <span className="item-nome">{m}</span>
                <span className="item-sub">US$ por milhão de tokens (entrada / saída)</span>
              </div>
              <input
                inputMode="decimal"
                className="campo-curto"
                value={e.entrada}
                disabled={!pode}
                placeholder="entrada"
                aria-label={`Preço de entrada de ${m}`}
                onChange={(x) => setEdita((d) => ({ ...d, [m]: { ...e, entrada: x.target.value } }))}
              />
              <input
                inputMode="decimal"
                className="campo-curto"
                value={e.saida}
                disabled={!pode}
                placeholder="saída"
                aria-label={`Preço de saída de ${m}`}
                onChange={(x) => setEdita((d) => ({ ...d, [m]: { ...e, saida: x.target.value } }))}
              />
              {edita[m] && pode && (
                <Botao pequeno type="submit" disabled={!ok}>
                  Salvar
                </Botao>
              )}
            </form>
          )
        })}
      </div>
    </section>
  )
}

export const curto = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
    : n >= 1000
      ? `${Math.round(n / 1000)} mil`
      : String(n)

export const rotuloDia = (d?: string) => {
  if (!d) return ''
  const [a, m, dia] = d.split('-').map(Number)
  return new Date(a ?? 0, (m ?? 1) - 1, dia ?? 1)
    .toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })
    .replace(' de ', ' ')
    .replace('.', '')
}

const GRUPOS_AUDITORIA: { chave: string; rotulo: string; icone: string; prefixos: string[] }[] = [
  { chave: 'tudo', rotulo: 'Tudo', icone: 'historico', prefixos: [] },
  { chave: 'aprovacoes', rotulo: 'Aprovações', icone: 'cadeado', prefixos: ['aprovacao.'] },
  { chave: 'agentes', rotulo: 'Agentes', icone: 'bot', prefixos: ['agente.', 'memoria.', 'habilidade.'] },
  { chave: 'trabalho', rotulo: 'Trabalho', icone: 'tarefas', prefixos: ['tarefa.', 'rotina.', 'entrega.'] },
  {
    chave: 'seguranca',
    rotulo: 'Acesso e segredos',
    icone: 'escudo',
    prefixos: ['segredo.', 'cofre.', 'pessoa.', 'conexao.', 'maquina.'],
  },
]

const iconeDoEvento = (tipo: string) =>
  GRUPOS_AUDITORIA.find((g) => g.prefixos.some((p) => tipo.startsWith(p)))?.icone ?? 'historico'

export function Auditoria() {
  const ws = useEstado((e) => e.ws) as string
  const painel = useEstado((e) => e.painel)
  const [eventos, setEventos] = useState<Evento[]>([])
  const [grupo, setGrupo] = useState('tudo')
  const [periodo, setPeriodo] = useState('30')
  const [ator, setAtor] = useState('')
  useCarrega(() => {
    const desde = periodo === 'tudo' ? undefined : Date.now() - Number(periodo) * 86_400_000
    api
      .auditoria(ws, { ...(desde ? { desde } : {}), ...(ator ? { ator } : {}) })
      .then(setEventos)
      .catch(() => {})
  }, [ws, periodo, ator])
  const g = GRUPOS_AUDITORIA.find((x) => x.chave === grupo)
  const lista = eventos.filter((e) => !g?.prefixos.length || g.prefixos.some((p) => e.tipo.startsWith(p)))
  const autor = (e: Evento) => {
    if (e.atorTipo === 'agente') {
      const a = painel?.agentes.find((x) => x.id === e.atorId)
      return a ? (
        <Broto cor={a.cor} agenteId={a.id} estado={a.estado} expressao={a.expressao} tamanho={28} />
      ) : (
        <span className="avatar-pessoa pequeno">?</span>
      )
    }
    const m = painel?.membros.find((x) => x.id === e.atorId)
    return m ? <AvatarPessoa nome={m.nome} tamanho={28} /> : <span className="avatar-pessoa pequeno">·</span>
  }
  const nome = (e: Evento) =>
    e.atorTipo === 'agente'
      ? painel?.agentes.find((a) => a.id === e.atorId)?.nome
      : painel?.membros.find((m) => m.id === e.atorId)?.nome
  return (
    <>
      <header className="ajustes-topo">
        <h2>Auditoria</h2>
        <Botao
          pequeno
          tipo="fantasma"
          icone="download"
          disabled={!lista.length}
          onClick={() =>
            baixaCsv('auditoria.csv', [
              ['quando', 'quem', 'tipo', 'o_que'],
              ...lista.map((e) => [
                new Date(e.criadoEm).toISOString(),
                nome(e) ?? 'Sistema',
                e.tipo,
                e.resumo,
              ]),
            ])
          }
        >
          CSV
        </Botao>
      </header>
      <div className="linha filtros-linha margem-baixo">
        <Escolha
          rotulo="Período"
          tamanho="p"
          valor={periodo}
          opcoes={[
            { valor: '1', rotulo: 'Últimas 24 horas' },
            { valor: '7', rotulo: 'Últimos 7 dias' },
            { valor: '30', rotulo: 'Últimos 30 dias' },
            { valor: '90', rotulo: 'Últimos 90 dias' },
            { valor: 'tudo', rotulo: 'Desde o começo' },
          ]}
          muda={setPeriodo}
        />
        <Escolha
          rotulo="Quem"
          tamanho="p"
          valor={ator}
          opcoes={[
            { valor: '', rotulo: 'Todo mundo' },
            ...(painel?.membros ?? []).map((m) => ({
              valor: m.id,
              rotulo: m.nome,
              grupo: 'Pessoas',
              marca: <AvatarPessoa nome={m.nome} tamanho={20} />,
            })),
            ...(painel?.agentes ?? []).map((a) => ({ ...opcaoAgente(a), grupo: 'Agentes' })),
          ]}
          muda={setAtor}
        />
      </div>
      <div className="filtros">
        {GRUPOS_AUDITORIA.map((x) => (
          <button
            key={x.chave}
            type="button"
            className={`pilula ${grupo === x.chave ? 'sel' : ''}`}
            onClick={() => setGrupo(x.chave)}
          >
            {x.rotulo}
          </button>
        ))}
      </div>
      <div className="lista-ajustes">
        {lista.length === 0 && <p className="discreto">Nada registrado aqui.</p>}
        {lista.map((e) => (
          <div key={e.id} className="linha-ajuste linha-auditoria">
            {autor(e)}
            <div className="item-textos">
              <span className="item-nome">{e.resumo}</span>
              <span className="item-sub">
                {nome(e) ?? 'Sistema'} · {quando(e.criadoEm)}
              </span>
            </div>
            <span className="auditoria-tipo" title={e.tipo}>
              <Icone nome={iconeDoEvento(e.tipo)} tamanho={15} />
            </span>
          </div>
        ))}
      </div>
    </>
  )
}
