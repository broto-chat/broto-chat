import { useEffect, useRef, useState } from 'react'
import { api, ErroApi } from '../api'
import { vai } from '../rota'
import { muda } from '../store'
import { Botao } from '../ui/base'
import { CartaoEntrada, TrioEntrada } from '../ui/CartaoEntrada'
import { bilheteDoHash } from './parear'
import { textoDaEspera } from './senhaEsquecida'

/** /parear#bilhete=…: o celular gasta o bilhete do QR, abre a própria sessão e vai para o time. */
export function ParearCelular() {
  const [bilhete] = useState(() => bilheteDoHash(location.hash))
  const [erro, setErro] = useState(bilhete ? '' : 'Esse QR não vale mais.')
  const [ocupado, setOcupado] = useState(Boolean(bilhete))
  const gastou = useRef(false)

  useEffect(() => {
    // o bilhete já está em memória: tira da barra, do histórico e do Referer
    if (location.hash) history.replaceState(null, '', location.pathname)
    // o StrictMode roda o efeito duas vezes; o bilhete só pode ser gasto uma
    if (!bilhete || gastou.current) return
    gastou.current = true
    api
      .entraParearCelular(bilhete)
      .then((conta) => {
        muda(() => ({ conta }))
        vai('/', true)
      })
      .catch((x) => {
        setErro(
          x instanceof ErroApi && x.espera
            ? textoDaEspera(x.espera)
            : 'Esse QR venceu ou já foi usado. Peça outro no computador, em Ajustes › Conta.',
        )
        setOcupado(false)
      })
  }, [bilhete])

  return (
    <CartaoEntrada
      passo="parear"
      cabecalho={<TrioEntrada expressao="heureux" ocupado={ocupado} />}
      fora="Cada agente com o próprio computador. Senhas no cofre. O que precisa de você, num lugar só."
    >
      <div className="entrada-form">
        {ocupado ? (
          <>
            <h1>Pareando este celular</h1>
            <p className="entrada-suave" role="status">
              Um instante.
            </p>
          </>
        ) : (
          <>
            <h1>Não deu para parear</h1>
            <p className="entrada-suave" role="alert">
              {erro}
            </p>
            <Botao tipo="principal" type="button" className="entrada-botao" onClick={() => vai('/', true)}>
              Entrar com e-mail e senha
            </Botao>
          </>
        )}
      </div>
    </CartaoEntrada>
  )
}
