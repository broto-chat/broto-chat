import { vai } from '../cliente/rota'
import { useEstado } from '../cliente/store'
import { acaoDoErro, textoDoErro } from './acaoDoErro'
import { Botao } from './base'
import { Icone } from './Icone'

/** Erro de conta de IA no chat: a mensagem do motor e o botão que leva a Configurações › Contas de IA. */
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
