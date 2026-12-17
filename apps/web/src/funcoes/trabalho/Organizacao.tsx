import { type AchadoZeladoria, espacoLegivel, type PainelZeladoria, type TipoAchado } from '@broto/tipos'
import { useState } from 'react'
import { useEstado } from '../../cliente/store'
import { zeladoria } from '../../cliente/zeladoria'
import { useCarrega } from '../../ganchos/carga'
import { Etiqueta, Interruptor, quando, Vazio } from '../../primitivas/base'
import { Linha } from '../../primitivas/Linha'

const TIPO: Record<TipoAchado, string> = {
  tarefa_parada: 'tarefa parada',
  tarefa_esquecida: 'tarefa esquecida',
  copia_pendente: 'cópia não salva',
  disco_apertado: 'disco',
  cerebro: 'cérebro',
  pasta_arquivada: 'agente arquivado',
}

function Lista({
  titulo,
  achados,
  detalhe,
}: {
  titulo: string
  achados: AchadoZeladoria[]
  detalhe: (a: AchadoZeladoria) => string
}) {
  if (!achados.length) return null
  return (
    <section className="cartao" aria-label={titulo}>
      <h3 className="pequeno discreto">{titulo}</h3>
      <ul className="lista-simples">
        {achados.map((a) => (
          <li key={a.id}>
            <Etiqueta papel="neutro">{TIPO[a.tipo]}</Etiqueta>
            <span>
              {a.motivo.charAt(0).toUpperCase() + a.motivo.slice(1)}
              <span className="discreto pequeno"> · {detalhe(a)}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function Organizacao() {
  const ws = useEstado((e) => e.ws) as string
  const painel = useEstado((e) => e.painel)
  const [p, setP] = useState<PainelZeladoria | null>(null)
  const [salvando, setSalvando] = useState(false)
  useCarrega(
    (vivo) =>
      zeladoria
        .painel(ws)
        .then((x) => vivo() && setP(x))
        .catch(() => {}),
    [ws],
    { aCada: 30_000 },
  )
  if (!p) return null
  const pode = painel?.permissoes.includes('workspace.ajustes') ?? false
  const nome = (id: string | null) => painel?.agentes.find((a) => a.id === id)?.nome ?? 'um agente'
  const esperando = p.achados.filter((a) => a.estado === 'perguntado' || a.estado === 'aberto')
  const comAgentes = p.achados.filter((a) => a.estado === 'cutucado')
  const adiados = p.achados.filter((a) => a.estado === 'adiado')
  const ocupado = p.pastas.reduce((t, m) => t + m.pastaKb, 0)
  const liga = (v: boolean) => {
    setSalvando(true)
    zeladoria
      .liga(ws, v)
      .then(setP)
      .catch(() => {})
      .finally(() => setSalvando(false))
  }
  return (
    <div className="operacao">
      <div className="lista-ajustes">
        <Linha
          titulo={`Zeladoria ${p.ligada ? 'ligada' : 'desligada'}`}
          texto={
            p.ligada
              ? `Limpa sozinha o que não perde nada e pergunta o resto.${p.zeladorId ? ` Quem pergunta é ${nome(p.zeladorId)}.` : ''}`
              : 'Nada é limpo nem perguntado enquanto ela estiver desligada.'
          }
        >
          <Interruptor
            ligado={p.ligada}
            muda={liga}
            rotulo="Zeladoria ligada"
            desligado={!pode || salvando}
          />
        </Linha>
      </div>

      <div className="grade-numeros quatro">
        <div className="cartao">
          <p className="numero-grande">{esperando.length}</p>
          <p className="discreto">esperando decisão</p>
        </div>
        <div className="cartao">
          <p className="numero-grande">{comAgentes.length}</p>
          <p className="discreto">com os agentes</p>
        </div>
        <div className="cartao">
          <p className="numero-grande">{adiados.length}</p>
          <p className="discreto">deixados para depois</p>
        </div>
        <div className="cartao">
          <p className="numero-grande">{espacoLegivel(ocupado)}</p>
          <p className="discreto">nas pastas dos agentes</p>
        </div>
      </div>

      {!p.achados.length && !p.feitos.length && (
        <Vazio
          titulo="Tudo em ordem"
          texto="Nada parado, nada esquecido e nenhuma cópia sobrando."
          estado="parado"
        />
      )}

      <Lista titulo="Esperando decisão" achados={esperando} detalhe={(a) => `desde ${quando(a.criadoEm)}`} />
      <Lista
        titulo="Com os agentes"
        achados={comAgentes}
        detalhe={(a) => (a.ate ? `olha de novo ${quando(a.ate)}` : `desde ${quando(a.criadoEm)}`)}
      />
      <Lista
        titulo="Deixados para depois"
        achados={adiados}
        detalhe={(a) => (a.ate ? `volta ${quando(a.ate)}` : 'sem data')}
      />

      {p.pastas.length > 0 && (
        <section className="cartao" aria-label="Armazenamento">
          <h3 className="pequeno discreto">Armazenamento</h3>
          <ul className="lista-simples">
            {p.pastas.map((m) => (
              <li key={m.agenteId}>
                <span>
                  <strong>{nome(m.agenteId)}</strong> {espacoLegivel(m.pastaKb)}
                  <span className="discreto pequeno">
                    {m.trabalhosKb ? ` · ${espacoLegivel(m.trabalhosKb)} em cópias de trabalho` : ''}
                    {m.totalKb ? ` · ${espacoLegivel(m.livreKb)} livres no disco` : ''} · medido{' '}
                    {quando(m.medidoEm)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {p.feitos.length > 0 && (
        <section className="cartao" aria-label="O que a zeladoria fez">
          <h3 className="pequeno discreto">O que a zeladoria fez</h3>
          <ul className="lista-simples">
            {p.feitos.map((f) => (
              <li key={`${f.em}-${f.resumo}`}>
                {f.resumo}
                <span className="discreto pequeno"> · {quando(f.em)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
