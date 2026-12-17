import { vai } from '../cliente/rota'
import { useEstado } from '../cliente/store'
import { acaoDoErro, textoDoErro } from '../primitivas/acaoDoErro'
import { Botao } from '../primitivas/base'
import { Icone } from '../primitivas/Icone'

export function ErroConta({
  texto,
  codigo,
  compacto,
}: {
  texto: string
  codigo?: string
  compacto?: boolean
}) {
  const ws = useEstado((e) => e.ws) as string
  const acao = acaoDoErro(codigo)
  return (
    <div className={`${compacto ? 'bolha-erro' : 'cartao-erro'} erro-conta`} role="alert">
      <Icone nome="aviso" tamanho={compacto ? 14 : 16} />
      <span className="erro-conta-texto">{textoDoErro(texto, codigo)}</span>
      {acao && (
        <Botao pequeno onClick={() => vai(`/w/${ws}/ajustes/ia`)}>
          {acao.rotulo}
        </Botao>
      )}
    </div>
  )
}
