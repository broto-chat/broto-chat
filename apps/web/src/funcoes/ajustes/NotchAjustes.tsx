import type { EstadoComputador, TamanhoDoNotch as Tamanho } from '@broto/tipos'
import { Interruptor, Segmentado } from '../../primitivas/base'
import { Linha } from '../../primitivas/Linha'
import type { Ponte } from './Computador'

type Notch = NonNullable<EstadoComputador['notch']>

export function TamanhoDoNotch({ notch, pc }: { notch: Notch; pc: Ponte }) {
  return (
    <Linha
      titulo="Tamanho do notch"
      texto="A largura da ilha quando ela abre: mais espaço para ler e responder."
    >
      <Segmentado<Tamanho>
        rotulo="Tamanho do notch"
        valor={notch.tamanho ?? 'padrao'}
        opcoes={[
          { valor: 'menor', texto: 'Menor' },
          { valor: 'padrao', texto: 'Padrão' },
          { valor: 'maior', texto: 'Maior' },
        ]}
        muda={(v) => pc.muda({ notchTamanho: v })}
      />
    </Linha>
  )
}

export function TelasDoNotch({ notch, pc }: { notch: Notch; pc: Ponte }) {
  const telas = notch.telas ?? []
  const ligadas = new Set(telas.map((t) => t.id))
  const escolhidas = notch.escolhidas?.filter((id) => ligadas.has(id)) ?? null
  const todas = !escolhidas?.length
  if (telas.length < 2 && todas) return null
  const principal = telas.find((t) => t.principal) ?? telas[0]
  const marca = (id: number, v: boolean) => {
    const atual = new Set(escolhidas ?? [])
    if (v) atual.add(id)
    else atual.delete(id)
    if (!atual.size) return
    pc.muda({ notchTelas: atual.size === telas.length ? null : [...atual] })
  }
  return (
    <>
      <Linha titulo="Telas do notch" texto="Em quais telas o Broto aparece no topo.">
        <Segmentado
          rotulo="Telas do notch"
          valor={todas ? 'todas' : 'algumas'}
          opcoes={[
            { valor: 'todas', texto: 'Todas' },
            { valor: 'algumas', texto: 'Escolher' },
          ]}
          muda={(v) => pc.muda({ notchTelas: v === 'todas' || !principal ? null : [principal.id] })}
        />
      </Linha>
      {!todas &&
        telas.map((t) => (
          <Linha key={t.id} titulo={t.nome} texto={t.principal ? 'Tela principal' : undefined}>
            <Interruptor
              rotulo={`Broto em ${t.nome}`}
              ligado={escolhidas?.includes(t.id) ?? false}
              muda={(v) => marca(t.id, v)}
            />
          </Linha>
        ))}
    </>
  )
}
