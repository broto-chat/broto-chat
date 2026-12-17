import { nomeModo } from '@broto/tipos'
import { useState } from 'react'
import { vai } from '../../cliente/rota'
import { useEstado } from '../../cliente/store'
import { Interruptor, Segmentado } from '../../primitivas/base'
import { Escolha } from '../../primitivas/Escolha'
import { Icone } from '../../primitivas/Icone'
import { opcaoAgente } from '../../primitivas/opcoes'
import { Linha } from '../Conta'
import { useAjustaWorkspace } from './ajustaWorkspace'

/** Configurações › Padrões dos agentes: o que vale para todos os agentes deste workspace. */
export function PadroesDosAgentes() {
  const painel = useEstado((e) => e.painel)
  const [erro, setErro] = useState('')
  const ajusta = useAjustaWorkspace(setErro)
  if (!painel) return null
  const ws = painel.workspace
  const pode = painel.permissoes.includes('workspace.ajustes')
  const agentes = painel.agentes.filter((a) => !a.arquivado)
  const principal = agentes.find((a) => a.id === ws.ajustes.principalId)
  return (
    <>
      <header className="ajustes-topo">
        <h2>Padrões dos agentes</h2>
        <p className="discreto">
          O que vale para todos os agentes deste workspace. Cada agente pode mudar o seu no perfil.
        </p>
      </header>
      {!pode && <p className="aviso-linha atencao">Só quem cuida dos ajustes do time muda estas opções.</p>}
      {erro && <p className="erro-texto">{erro}</p>}
      <section className="grupo-ajustes">
        <div className="lista-ajustes">
          <Linha
            titulo="Braço direito"
            texto="O agente que responde no Início e no notch, organiza o time e escreve as notas das reuniões."
          >
            <Escolha
              rotulo="Braço direito"
              desativado={!pode}
              valor={principal?.id ?? ''}
              vazio="Nenhum"
              opcoes={agentes.map((a) => opcaoAgente(a, a.funcao || undefined))}
              muda={(id) =>
                ajusta(
                  { ajustes: { principalId: id || null } },
                  `${agentes.find((a) => a.id === id)?.nome ?? 'Nenhum agente'} é o braço direito agora`,
                  { ajustes: { principalId: ws.ajustes.principalId ?? null } },
                )
              }
            />
          </Linha>
          <Linha titulo="Autonomia" texto="Quanto os agentes fazem sozinhos e o que pede o seu ok.">
            <button
              type="button"
              className="link-botao link-com-seta"
              onClick={() => vai(`/w/${ws.id}/ajustes/autonomia`)}
            >
              {nomeModo(ws.ajustes.autonomia.modo)} · {ws.ajustes.autonomia.regras.length} regras
              <Icone nome="direita" tamanho={13} />
            </button>
          </Linha>
          <Linha
            titulo="Como os agentes falam com você"
            texto="Simples evita termos técnicos; técnico mostra comandos e caminhos."
          >
            <Segmentado
              rotulo="Linguagem"
              valor={ws.ajustes.linguagem}
              opcoes={[
                { valor: 'simples', texto: 'Simples' },
                { valor: 'tecnica', texto: 'Técnico' },
              ]}
              desligado={!pode}
              muda={(v) =>
                ajusta(
                  { ajustes: { linguagem: v } },
                  v === 'simples'
                    ? 'Os agentes falam sem termos técnicos'
                    : 'Os agentes mostram comandos e caminhos',
                  { ajustes: { linguagem: ws.ajustes.linguagem } },
                )
              }
            />
          </Linha>
          <Linha titulo="Mostrar “Como fiz” aberto" texto="Por padrão, os passos do agente ficam recolhidos.">
            <Interruptor
              rotulo="Como fiz aberto"
              ligado={ws.ajustes.comoFizAberto}
              desligado={!pode}
              muda={(v) =>
                ajusta(
                  { ajustes: { comoFizAberto: v } },
                  v ? '“Como fiz” abre sozinho' : '“Como fiz” fica recolhido',
                  {
                    ajustes: { comoFizAberto: ws.ajustes.comoFizAberto },
                  },
                )
              }
            />
          </Linha>
        </div>
      </section>
    </>
  )
}
