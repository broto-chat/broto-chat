import type { BrotoPrefs } from '@broto/tipos'
import { useState } from 'react'
import { Interruptor, Segmentado } from '../ui/base'
import { salvaPrefsBroto, usePrefsBroto } from '../ui/prefsBroto'
import { Linha } from './Conta'

/**
 * Configurações > Notch e reações (#789, #907): só o que é da pessoa (tamanho na ilha, olhos, reações).
 * Chapéu, rosto e cor são de cada agente: Agentes › [nome] › Aparência. Tudo vai para o servidor (ADR 0048).
 */
export function BrotoSecao() {
  const prefs = usePrefsBroto()
  const [erro, setErro] = useState('')
  const muda = async (p: Partial<BrotoPrefs>) => {
    setErro('')
    try {
      await salvaPrefsBroto(p)
    } catch {
      setErro('Não deu para salvar. Veja a conexão e tente de novo.')
    }
  }
  return (
    <>
      <header className="ajustes-topo">
        <h2>Notch e reações</h2>
      </header>
      {erro && (
        <p className="erro-texto" role="alert">
          {erro}
        </p>
      )}
      <section className="grupo-ajustes">
        <h3>No seu computador</h3>
        <div className="lista-ajustes">
          <Linha titulo="Tamanho na ilha" texto="O Broto no notch do Mac.">
            <Segmentado<BrotoPrefs['tamanho']>
              rotulo="Tamanho na ilha"
              valor={prefs.tamanho}
              opcoes={[
                { valor: 'pequeno', texto: 'Pequeno' },
                { valor: 'medio', texto: 'Médio' },
                { valor: 'grande', texto: 'Grande' },
              ]}
              muda={(v) => muda({ tamanho: v })}
            />
          </Linha>
          <Linha titulo="Olhos seguem o mouse" texto="Desligado, ele olha sempre para a frente.">
            <Interruptor
              rotulo="Olhos seguem o mouse"
              ligado={prefs.olhosSeguem}
              muda={(v) => muda({ olhosSeguem: v })}
            />
          </Linha>
          <Linha
            titulo="Reações"
            texto="Importantes: só pedido e erro. Com movimento reduzido ele só troca de pose."
          >
            <Segmentado<BrotoPrefs['reacoes']>
              rotulo="Reações"
              valor={prefs.reacoes}
              opcoes={[
                { valor: 'todas', texto: 'Todas' },
                { valor: 'poucas', texto: 'Importantes' },
                { valor: 'nenhuma', texto: 'Nenhuma' },
              ]}
              muda={(v) => muda({ reacoes: v })}
            />
          </Linha>
        </div>
      </section>
    </>
  )
}
