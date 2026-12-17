import type { EstadoComputador, Maquina } from '@broto/tipos'
import { type ReactNode, useState } from 'react'
import { vai } from '../../cliente/rota'
import { useEstado } from '../../cliente/store'
import { useCarrega } from '../../ganchos/carga'
import { Botao, quando } from '../../primitivas/base'
import { Icone } from '../../primitivas/Icone'
import { ponteDoApp } from '../Computador'
import { ParearCelularSecao } from '../ParearCelularSecao'
import { useAtualizacaoServidor } from '../servidor/Atualizacao'
import { InstalacaoGuiada } from '../servidor/InstalacaoGuiada'
import { SaudeDoServidor } from '../servidor/SaudeDoServidor'

const ALCANCE: Record<EstadoComputador['alcance']['tipo'], string> = {
  local: 'só neste computador',
  tailscale: 'pela rede do Tailscale',
  funnel: 'pela internet, pelo Tailscale',
  endereco: 'por um endereço seu',
}

/** Uma parte da página: o título, uma linha do que é e o caminho para os detalhes. */
function Bloco({
  icone,
  titulo,
  texto,
  detalhe,
  children,
}: {
  icone: string
  titulo: string
  texto: string
  detalhe?: { rotulo: string; vai: () => void }
  children?: ReactNode
}) {
  return (
    <section className="bloco-onde">
      <header>
        <span className="bloco-onde-icone" aria-hidden="true">
          <Icone nome={icone} tamanho={18} />
        </span>
        <span className="bloco-onde-texto">
          <strong>{titulo}</strong>
          <span className="discreto">{texto}</span>
        </span>
        {detalhe && (
          <Botao pequeno onClick={detalhe.vai}>
            {detalhe.rotulo}
          </Botao>
        )}
      </header>
      {children}
    </section>
  )
}

/**
 * Configurações › Onde o broto roda: o servidor, este computador, as máquinas dos agentes e o
 * celular numa página, cada um com o que importa e o caminho para os detalhes.
 */
export function OndeRoda() {
  const painel = useEstado((e) => e.painel)
  const servidor = useAtualizacaoServidor().estado
  const pc = ponteDoApp()
  const [computador, setComputador] = useState<EstadoComputador | null>(null)
  useCarrega(() => {
    if (!pc) return
    pc.estado().then(setComputador, () => setComputador(null))
  }, [pc])
  if (!painel) return null
  const ws = painel.workspace.id
  const ir = (c: string) => vai(`/w/${ws}/ajustes/${c}`)
  const dono = !!servidor && servidor.modo !== 'nenhum'
  const local = computador?.modo === 'local'
  const maquinas: Maquina[] = painel.maquinas
  const ligadas = maquinas.filter((m) => m.estado === 'ligada').length
  const comErro = maquinas.filter((m) => m.estado === 'erro')

  return (
    <>
      <header className="ajustes-topo">
        <h2>Onde o broto roda</h2>
        <p className="discreto">O servidor, este computador, as máquinas dos agentes e o seu celular.</p>
      </header>

      <div className="lista-onde">
        <Bloco
          icone="chip"
          titulo="Servidor"
          texto={
            dono
              ? `broto.chat ${servidor?.atual ?? ''}, ${servidor?.modo === 'docker' ? 'no Docker' : 'numa VPS'}. Você cuida dele.`
              : local
                ? 'Roda neste computador, dentro do app. Os dados ficam aqui.'
                : `Você entra por ${location.host}. Quem é dono do servidor cuida das atualizações e das cópias.`
          }
          detalhe={dono ? { rotulo: 'Atualizações e cópias', vai: () => ir('servidor') } : undefined}
        >
          {dono && <SaudeDoServidor />}
        </Bloco>

        {pc && computador && (
          <Bloco
            icone="computador"
            titulo="Este computador"
            texto={
              computador.modo === 'local'
                ? `O servidor roda aqui e é visto ${ALCANCE[computador.alcance.tipo]}. ${
                    computador.copias.ultima
                      ? `Última cópia ${quando(computador.copias.ultima)}.`
                      : 'Nenhuma cópia ainda.'
                  }`
                : 'Conectado a um servidor de fora. Aqui ficam as permissões e as pastas que os agentes usam.'
            }
            detalhe={{ rotulo: 'Detalhes', vai: () => ir('computador') }}
          />
        )}

        <Bloco
          icone="computador"
          titulo="Máquinas dos agentes"
          texto={
            !maquinas.length
              ? 'Nenhuma ainda. Uma máquina dá tela, navegador e terminal para os agentes.'
              : `${ligadas} de ${maquinas.length} ligada${maquinas.length === 1 ? '' : 's'}${
                  comErro.length ? `, ${comErro.length} com problema` : ''
                }.`
          }
          detalhe={{ rotulo: maquinas.length ? 'Ver as máquinas' : 'Adicionar', vai: () => ir('maquinas') }}
        >
          {comErro.length > 0 && (
            <ul className="onde-problemas">
              {comErro.slice(0, 3).map((m) => (
                <li key={m.id}>
                  <strong>{m.nome}</strong> <span className="discreto">{m.erro ?? 'com erro'}</span>
                </li>
              ))}
            </ul>
          )}
        </Bloco>

        <Bloco icone="usuario" titulo="Celular" texto="Entre no broto pelo celular, sem digitar senha.">
          <ParearCelularSecao semTitulo />
        </Bloco>

        {!dono && (
          <details className="bloco-onde instalar-onde">
            <summary>
              <span className="bloco-onde-icone" aria-hidden="true">
                <Icone nome="download" tamanho={18} />
              </span>
              <span className="bloco-onde-texto">
                <strong>Levar o broto para um servidor</strong>
                <span className="discreto">
                  Para o time entrar de qualquer lugar, com o broto ligado o tempo todo: o comando para uma
                  VPS.
                </span>
              </span>
            </summary>
            <InstalacaoGuiada />
          </details>
        )}
      </div>
    </>
  )
}
