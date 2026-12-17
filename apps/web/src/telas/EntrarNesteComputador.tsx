import { useState } from 'react'
import { api } from '../cliente/api'
import { useCarrega } from '../ganchos/carga'
import { Botao } from '../primitivas/base'

type Conta = Awaited<ReturnType<typeof api.conta>>

/** A ponte do app de computador que entrega o bilhete de uso único. Fora do app, não existe. */
interface PonteEntrada {
  entradaLocal?: { bilhete: () => Promise<string | null> }
}
export const pedeBilhete = (): (() => Promise<string | null>) | null =>
  (window as unknown as { brotoApp?: PonteEntrada }).brotoApp?.entradaLocal?.bilhete ?? null

export function BotaoEntrarNesteComputador({
  ocupado,
  erro,
  aoClicar,
}: {
  ocupado: boolean
  erro: string
  aoClicar: () => void
}) {
  return (
    <div className="entrar-local">
      <p className="entrada-ou">ou</p>
      <Botao tipo="secundario" icone="computador" onClick={aoClicar} disabled={ocupado}>
        {ocupado ? 'Entrando…' : 'Entrar neste computador'}
      </Botao>
      {erro && (
        <p className="erro-texto" role="alert">
          {erro}
        </p>
      )}
    </div>
  )
}

/**
 * Só aparece dentro do app de computador e quando o servidor diz que a entrada sem senha está
 * ligada (desligada por padrão). O bilhete vem do app, nunca é digitado.
 */
export function EntrarNesteComputador({ aoEntrar }: { aoEntrar: (conta: Conta) => void }) {
  const [disponivel, setDisponivel] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')

  useCarrega((vivo) => {
    if (!pedeBilhete()) return
    api
      .entradaLocalDisponivel()
      .then((r) => vivo() && setDisponivel(r.disponivel))
      .catch(() => vivo() && setDisponivel(false))
  }, [])

  if (!disponivel) return null
  const entra = async () => {
    const bilhete = pedeBilhete()
    if (!bilhete) return
    setErro('')
    setOcupado(true)
    try {
      const b = await bilhete()
      if (!b) throw new Error('O app não conseguiu o bilhete. Entre com e-mail e senha.')
      aoEntrar(await api.entraNesteComputador(b))
    } catch (x) {
      setErro((x as Error).message || 'Não deu para entrar agora. Entre com e-mail e senha.')
      setOcupado(false)
    }
  }
  return <BotaoEntrarNesteComputador ocupado={ocupado} erro={erro} aoClicar={entra} />
}
