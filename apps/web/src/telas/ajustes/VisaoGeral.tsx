import type { ContaIa, SaudeServidor } from '@broto/tipos'
import { useState } from 'react'
import { api } from '../../cliente/api'
import { vai } from '../../cliente/rota'
import { useEstado } from '../../cliente/store'
import { useCarrega } from '../../ganchos/carga'
import { Botao, hora } from '../../primitivas/base'
import { dinheiro } from '../../primitivas/Gente'
import { Icone } from '../../primitivas/Icone'
import { useAtualizacaoServidor } from '../servidor/Atualizacao'

/** Um passo para deixar o workspace pronto, com onde fazer e se já está feito. */
interface Passo {
  id: string
  titulo: string
  texto: string
  feito: boolean
  onde: string
}

const PROBLEMA_CONTA: Record<ContaIa['estado'], string | null> = {
  ativa: null,
  limite: 'no limite',
  invalida: 'a chave não vale mais',
  desativada: 'desligada',
}

/**
 * Configurações › Visão geral: o que falta para o time ficar pronto e o que pede atenção agora
 * (contas de IA, servidor, o seu uso), cada um levando para onde se resolve.
 */
export function VisaoGeral() {
  const painel = useEstado((e) => e.painel)
  const servidor = useAtualizacaoServidor().estado
  // undefined: carregando; null: não deu para ler
  const [contas, setContas] = useState<ContaIa[] | null | undefined>(undefined)
  const [saude, setSaude] = useState<SaudeServidor | null | undefined>(undefined)
  const ws = painel?.workspace.id
  const podeContas = painel?.permissoes.includes('chaves.ia') ?? false
  const donoDoServidor = !!servidor && servidor.modo !== 'nenhum'
  useCarrega(() => {
    if (!ws || !podeContas) return
    api.contasIa(ws).then(setContas, () => setContas(null))
  }, [ws, podeContas])
  useCarrega(() => {
    if (!ws || !donoDoServidor) return
    api.saudeServidor(ws).then(setSaude, () => setSaude(null))
  }, [ws, donoDoServidor])
  if (!painel || !ws) return null
  const ir = (c: string) => vai(`/w/${ws}/ajustes/${c}`)
  const a = painel.workspace.ajustes

  const passos: Passo[] = [
    {
      id: 'ia',
      titulo: 'Ligar uma conta de IA',
      texto: 'Sem ela, os agentes só respondem como demonstração.',
      feito: painel.agentes.some((x) => x.provedor !== 'demo'),
      onde: 'ia',
    },
    {
      id: 'pessoas',
      titulo: 'Convidar o time',
      texto: 'Quem entra conversa com os agentes e aprova o que eles pedem.',
      feito: painel.membros.length > 1,
      onde: 'pessoas',
    },
    {
      id: 'apps',
      titulo: 'Conectar um app',
      texto: 'GitHub, Notion, Slack… viram ferramentas dos agentes.',
      feito: painel.conexoes.some((c) => c.estado === 'ligada'),
      onde: 'apps/loja',
    },
    {
      id: 'maquina',
      titulo: 'Dar um computador aos agentes',
      texto: 'Tela, navegador e terminal para eles trabalharem.',
      feito: painel.maquinas.length > 0,
      onde: 'maquinas',
    },
    {
      id: 'marca',
      titulo: 'Pôr a logo ou o símbolo',
      texto: 'Ajuda a não confundir os workspaces.',
      feito: Boolean(a.logo || a.simbolo),
      onde: 'geral',
    },
  ]
  const feitos = passos.filter((p) => p.feito).length

  const contasComProblema = (contas ?? []).filter((c) => PROBLEMA_CONTA[c.estado])
  const linhasDoServidor = (saude?.linhas ?? []).filter((l) => l.estado !== 'ok')
  const u = painel.meuUso

  return (
    <>
      <header className="ajustes-topo">
        <h2>Visão geral</h2>
        <p className="discreto">O que falta para o time ficar pronto e o que pede atenção agora.</p>
      </header>

      {feitos < passos.length && (
        <section className="grupo-ajustes">
          <h3>
            Deixe o workspace pronto · {feitos} de {passos.length}
          </h3>
          <div className="barra-progresso" aria-hidden="true">
            <span style={{ width: `${(feitos / passos.length) * 100}%` }} />
          </div>
          <ul className="passos-prontos">
            {passos.map((p) => (
              <li key={p.id} className={p.feito ? 'feito' : ''}>
                <span className="passo-marca" aria-hidden="true">
                  {p.feito ? <Icone nome="ok" tamanho={13} /> : null}
                </span>
                <span className="passo-texto">
                  <strong>{p.titulo}</strong>
                  <span className="discreto">{p.texto}</span>
                </span>
                {!p.feito && (
                  <Botao pequeno onClick={() => ir(p.onde)}>
                    Fazer
                  </Botao>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="grupo-ajustes">
        <h3>Agora</h3>
        <div className="cartoes-visao">
          <button type="button" className="cartao-visao" onClick={() => ir('ia/uso')}>
            <span className="discreto pequeno">Seu uso este mês</span>
            <strong>{dinheiro(u.gasto)}</strong>
            <span className="discreto pequeno">
              {u.limite !== null
                ? `de ${dinheiro(u.limite)} · ${u.pedidos} pedidos`
                : `${u.pedidos} pedidos, sem limite`}
            </span>
          </button>
          {podeContas && (
            <button
              type="button"
              className={`cartao-visao ${contasComProblema.length ? 'atencao' : ''}`}
              onClick={() => ir('ia')}
            >
              <span className="discreto pequeno">Contas de IA</span>
              <strong>
                {contas === undefined
                  ? '…'
                  : contas === null
                    ? 'Ver as contas'
                    : contasComProblema.length
                      ? `${contasComProblema.length} com problema`
                      : `${contas.length} em dia`}
              </strong>
              <span className="discreto pequeno">
                {contasComProblema
                  .slice(0, 2)
                  .map(
                    (c) =>
                      `${c.apelido}: ${PROBLEMA_CONTA[c.estado]}${c.estado === 'limite' && c.limiteAte ? ` até ${hora(c.limiteAte)}` : ''}`,
                  )
                  .join(' · ') || 'Os agentes pensam sem tropeço.'}
              </span>
            </button>
          )}
          {donoDoServidor && (
            <button
              type="button"
              className={`cartao-visao ${linhasDoServidor.length ? 'atencao' : ''}`}
              onClick={() => ir('servidor')}
            >
              <span className="discreto pequeno">Servidor</span>
              <strong>
                {saude === undefined
                  ? '…'
                  : saude === null
                    ? 'Ver o servidor'
                    : linhasDoServidor.length
                      ? `${linhasDoServidor.length} para ver`
                      : 'Tudo certo'}
              </strong>
              <span className="discreto pequeno">
                {linhasDoServidor
                  .slice(0, 2)
                  .map((l) => l.titulo)
                  .join(' · ') || `broto.chat ${servidor?.atual ?? ''}`}
              </span>
            </button>
          )}
        </div>
      </section>
    </>
  )
}
