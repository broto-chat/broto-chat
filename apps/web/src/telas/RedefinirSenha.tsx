import { type FormEvent, useState } from 'react'
import { api, ErroApi } from '../api'
import { useAoMontar } from '../ganchos/ciclo'
import { vai } from '../rota'
import { Botao, Campo } from '../ui/base'
import { CartaoEntrada, TrioEntrada } from '../ui/CartaoEntrada'
import { erroDaSenhaNova, textoDaEspera, tokenDoHash } from './senhaEsquecida'

/** /redefinir-senha#t=<token>: lê o token do hash, apaga o hash da barra e pede a senha nova. */
export function RedefinirSenha() {
  const [token] = useState(() => tokenDoHash(location.hash))
  const [senha, setSenha] = useState('')
  const [repete, setRepete] = useState('')
  const [erro, setErro] = useState('')
  const [venceu, setVenceu] = useState(false)
  const [feito, setFeito] = useState(false)
  const [ocupado, setOcupado] = useState(false)

  // o token já está guardado em memória: tira da barra, do histórico e do Referer
  useAoMontar(() => {
    if (location.hash) history.replaceState(null, '', location.pathname)
  })

  const envia = async (e: FormEvent) => {
    e.preventDefault()
    const e1 = erroDaSenhaNova(senha, repete)
    if (e1) return setErro(e1)
    if (!token) return setVenceu(true)
    setErro('')
    setOcupado(true)
    try {
      await api.redefineSenha(token, senha)
      setFeito(true)
    } catch (x) {
      if (x instanceof ErroApi && x.espera) setErro(textoDaEspera(x.espera))
      else if (x instanceof ErroApi && x.status === 400 && /venceu|usado/i.test(x.message)) setVenceu(true)
      else setErro((x as Error).message)
    } finally {
      setOcupado(false)
    }
  }
  const entrar = () => vai('/', true)

  return (
    <CartaoEntrada
      passo="esqueci"
      cabecalho={<TrioEntrada expressao="heureux" ocupado={ocupado} />}
      fora="Cada agente com o próprio computador. Senhas no cofre. O que precisa de você, num lugar só."
    >
      <form className="entrada-form" onSubmit={envia}>
        {feito ? (
          <>
            <h1>Senha nova criada</h1>
            <p className="entrada-suave" role="status">
              Pronto. Entre com a senha nova. Quem estava dentro com a senha antiga saiu de todos os
              navegadores.
            </p>
            <Botao tipo="principal" type="button" className="entrada-botao" onClick={entrar}>
              Entrar
            </Botao>
          </>
        ) : venceu || !token ? (
          <>
            <h1>Esse link não vale mais</h1>
            <p className="entrada-suave" role="alert">
              Esse link venceu ou já foi usado. Peça outro.
            </p>
            <Botao tipo="principal" type="button" className="entrada-botao" onClick={entrar}>
              Pedir outro link
            </Botao>
          </>
        ) : (
          <>
            <h1>Criar senha nova</h1>
            <Campo rotulo="Senha nova" dica="Pelo menos 8 caracteres.">
              <input
                type="password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                required
                minLength={8}
                autoFocus
                autoComplete="new-password"
              />
            </Campo>
            <Campo rotulo="Repita a senha">
              <input
                type="password"
                value={repete}
                onChange={(e) => setRepete(e.target.value)}
                required
                autoComplete="new-password"
              />
            </Campo>
            {erro && (
              <p className="erro-texto" role="alert">
                {erro}
              </p>
            )}
            <Botao tipo="principal" type="submit" disabled={ocupado} className="entrada-botao">
              Criar senha
            </Botao>
          </>
        )}
      </form>
    </CartaoEntrada>
  )
}
