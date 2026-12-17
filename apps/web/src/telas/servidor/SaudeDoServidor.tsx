import type { SaudeServidor } from '@broto/tipos'
import { useState } from 'react'
import { api, type OcupacaoServidor } from '../../cliente/api'
import { vai } from '../../cliente/rota'
import { useEstado } from '../../cliente/store'
import { useCarrega } from '../../ganchos/carga'
import { avisa } from '../../primitivas/Avisos'
import { Botao } from '../../primitivas/base'
import { Modal } from '../../primitivas/Modal'
import { CartaoSaude, LinhaSaude } from '../../primitivas/Saude'

const tamanho = (b: number) =>
  b >= 1024 ** 3
    ? `${(b / 1024 ** 3).toFixed(1).replace('.', ',')} GB`
    : `${Math.max(1, Math.round(b / 1024 ** 2))} MB`

/** Leva a uma parte da página de Servidor (versão ou instalação). */
const rolaPara = (id: string) =>
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

/** Saúde do servidor: cópia, HTTPS, disco e máquinas, cada problema com o que fazer. */
export function SaudeDoServidor() {
  const ws = useEstado((e) => e.ws)
  const [saude, setSaude] = useState<SaudeServidor | null>(null)
  const [copiando, setCopiando] = useState(false)
  const [disco, setDisco] = useState<OcupacaoServidor | null>(null)
  const [vez, setVez] = useState(0)
  useCarrega(
    (vivo) => {
      if (ws && vez >= 0)
        api
          .saudeServidor(ws)
          .then((s) => vivo() && setSaude(s))
          .catch(() => vivo() && setSaude(null))
    },
    [ws, vez],
  )
  if (!saude || !ws) return null

  const copia = async () => {
    setCopiando(true)
    try {
      await api.copiaServidor()
      avisa('Cópia feita. Ela fica na pasta de cópias do servidor.')
      setVez((v) => v + 1)
    } catch (e) {
      avisa((e as Error).message, { erro: true })
    } finally {
      setCopiando(false)
    }
  }
  const abreDisco = () =>
    api.discoServidor().then(setDisco, (e) => avisa((e as Error).message, { erro: true }))

  const acaoDe = (id: string | undefined, rotulo: string) => {
    switch (id) {
      case 'ver-maquina':
        return { rotulo, aoClicar: () => vai(`/w/${ws}/ajustes/maquinas`) }
      case 'copiar':
        return { rotulo: copiando ? 'Copiando…' : rotulo, aoClicar: () => void copia() }
      case 'atualizar':
        return { rotulo, aoClicar: () => rolaPara('versao-do-servidor') }
      case 'https':
        return { rotulo, aoClicar: () => rolaPara('instalar-servidor') }
      case 'liberar-disco':
        return { rotulo, aoClicar: () => void abreDisco() }
      default:
        return undefined
    }
  }

  return (
    <>
      <CartaoSaude titulo="Saúde do servidor" estados={saude.linhas.map((l) => l.estado)}>
        {saude.linhas.map((l) => (
          <LinhaSaude
            key={l.id}
            titulo={l.titulo}
            detalhe={l.detalhe}
            estado={l.estado}
            acao={l.acao ? acaoDe(l.acao.id, l.acao.rotulo) : undefined}
          />
        ))}
      </CartaoSaude>
      {disco && (
        <Modal
          titulo="O que ocupa o servidor"
          texto={
            disco.disco
              ? `${tamanho(disco.disco.livre)} livres de ${tamanho(disco.disco.total)}.`
              : 'O sistema não disse quanto sobra.'
          }
          fecha={() => setDisco(null)}
          rodape={
            disco.copiasAntigas > 0 ? (
              <Botao
                tipo="principal"
                onClick={async () => {
                  try {
                    const r = await api.apagaCopiasAntigas()
                    avisa(`${r.apagadas} cópias antigas apagadas: ${tamanho(r.bytes)} livres a mais.`)
                    setDisco(null)
                    setVez((v) => v + 1)
                  } catch (e) {
                    avisa((e as Error).message, { erro: true })
                  }
                }}
              >
                Apagar cópias antigas ({tamanho(disco.copiasAntigas)})
              </Botao>
            ) : undefined
          }
        >
          <ul className="ocupacao-servidor">
            {disco.partes
              .filter((p) => p.bytes > 0)
              .map((p) => (
                <li key={p.id}>
                  <span>{p.nome}</span>
                  <span className="discreto">{tamanho(p.bytes)}</span>
                </li>
              ))}
          </ul>
          <p className="discreto pequeno">
            {disco.copiasAntigas > 0
              ? 'Apagar as cópias antigas deixa as duas mais novas. Arquivos das conversas e pastas dos agentes saem apagando conversas e agentes.'
              : 'Não há cópias antigas para apagar. Arquivos das conversas e pastas dos agentes saem apagando conversas e agentes.'}
            {disco.completo
              ? ''
              : ' A conta parou no meio de uma pasta muito grande: os números são o mínimo.'}
          </p>
        </Modal>
      )}
    </>
  )
}
