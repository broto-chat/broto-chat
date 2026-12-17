import type { Conexao, UsoDeConexao } from '@broto/tipos'
import { useState } from 'react'
import { api } from '../../cliente/api'
import { vai } from '../../cliente/rota'
import { useEstado } from '../../cliente/store'
import { useCarrega } from '../../ganchos/carga'
import { Broto } from '../../primitivas/Broto'
import { quando, Segmentado } from '../../primitivas/base'
import { Icone } from '../../primitivas/Icone'
import { duracao } from './usos'

type Filtro = 'todas' | 'escrever' | 'falharam'

/** O que os agentes fizeram por esta conexão: as últimas chamadas, com quem, quando e se deu certo. */
export function AtividadeDaConexao({ conexao }: { conexao: Conexao }) {
  const ws = useEstado((e) => e.ws) as string
  const agentes = useEstado((e) => e.painel?.agentes) ?? []
  const [usos, setUsos] = useState<UsoDeConexao[] | null | undefined>(undefined)
  const [filtro, setFiltro] = useState<Filtro>('todas')
  // recarrega quando a conexão muda (testou, reconectou, mudou ferramenta)
  const versao = conexao.atualizadoEm
  useCarrega(
    (vivo) =>
      api
        .usosDaConexao(ws, conexao.id)
        .then((u) => vivo() && setUsos(u))
        .catch(() => vivo() && setUsos(null)),
    [ws, conexao.id, versao],
  )

  const lista = (usos ?? []).filter((u) =>
    filtro === 'falharam' ? !u.ok : filtro === 'escrever' ? u.nivel === 'escrever' : true,
  )
  const agente = (id: string) => agentes.find((a) => a.id === id)

  return (
    <section className="grupo-apps">
      <div className="titulo-com-acao">
        <h3>O que os agentes fizeram</h3>
        {!!usos?.length && (
          <Segmentado<Filtro>
            rotulo="Filtrar as chamadas"
            valor={filtro}
            opcoes={[
              { valor: 'todas', texto: 'Todas' },
              { valor: 'escrever', texto: 'Que mudam algo' },
              { valor: 'falharam', texto: 'Falharam' },
            ]}
            muda={setFiltro}
          />
        )}
      </div>
      {usos === undefined ? (
        <p className="discreto pequeno">Carregando…</p>
      ) : usos === null ? (
        <p className="discreto pequeno">Não deu para ler o registro agora.</p>
      ) : usos.length === 0 ? (
        <p className="discreto pequeno">
          Nenhum agente usou {conexao.nome} ainda. Cada chamada aparece aqui, com quem fez e se deu certo.
        </p>
      ) : lista.length === 0 ? (
        <p className="discreto pequeno">Nada neste filtro.</p>
      ) : (
        <ul className="lista-usos">
          {lista.map((u) => {
            const a = agente(u.agenteId)
            return (
              <li key={u.id} className={u.ok ? '' : 'falhou'}>
                <span className={`uso-estado ${u.ok ? 'papel-texto-pronto' : 'papel-texto-erro'}`}>
                  <Icone nome={u.ok ? 'ok' : 'x'} tamanho={14} />
                </span>
                <span className="item-textos">
                  <span className="item-nome">
                    {u.titulo.replace(`${conexao.nome}: `, '')}
                    {u.nivel === 'escrever' && <span className="uso-muda">muda algo</span>}
                  </span>
                  <span className="item-sub">
                    {a ? a.nome : 'Agente removido'} · {quando(u.em)} · {duracao(u.duracaoMs)}
                  </span>
                  {u.erro && <span className="item-sub papel-texto-erro">{u.erro}</span>}
                </span>
                {a && <Broto cor={a.cor} agenteId={a.id} expressao={a.expressao} tamanho={22} />}
                {u.conversaId && (
                  <button
                    type="button"
                    className="botao-icone"
                    aria-label="Abrir a conversa"
                    title="Abrir a conversa"
                    onClick={() => vai(`/w/${ws}/c/${u.conversaId}`)}
                  >
                    <Icone nome="direita" tamanho={16} />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
