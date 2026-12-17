import { type FormEvent, useState } from 'react'
import { api, ErroApi } from '../cliente/api'
import { Botao, Campo } from '../primitivas/base'
import { CartaoEntrada, TrioEntrada } from '../primitivas/CartaoEntrada'
import { SEM_EMAIL, textoDaEspera } from './senhaEsquecida'

/** "Esqueci a senha": pede o e-mail e dá a mesma resposta para qualquer um (o servidor também). */
export function EsqueciSenha({ emailInicial, voltar }: { emailInicial: string; voltar: () => void }) {
  const [email, setEmail] = useState(emailInicial)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const [resposta, setResposta] = useState<{ texto: string; email: boolean } | null>(null)

  const envia = async (e: FormEvent) => {
    e.preventDefault()
    setErro('')
    setOcupado(true)
    try {
      const r = await api.esqueciSenha(email)
      setResposta({ texto: r.texto, email: r.email })
    } catch (x) {
      setErro(x instanceof ErroApi && x.espera ? textoDaEspera(x.espera) : (x as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <CartaoEntrada
      passo="esqueci"
      cabecalho={<TrioEntrada expressao="heureux" ocupado={ocupado} />}
      fora="Cada agente com o próprio computador. Senhas no cofre. O que precisa de você, num lugar só."
    >
      <form className="entrada-form" onSubmit={envia}>
        <h1>Esqueci a senha</h1>
        {resposta ? (
          <>
            <p className="entrada-suave" role="status">
              {resposta.email ? resposta.texto : SEM_EMAIL}
            </p>
            {resposta.email && (
              <p className="entrada-suave">O link vale por 30 minutos e só funciona uma vez.</p>
            )}
          </>
        ) : (
          <>
            <p className="entrada-suave">
              Digite o e-mail da conta. Mandamos um link para criar uma senha nova.
            </p>
            <Campo rotulo="E-mail">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
                autoComplete="email"
              />
            </Campo>
            {erro && (
              <p className="erro-texto" role="alert">
                {erro}
              </p>
            )}
            <Botao tipo="principal" type="submit" disabled={ocupado} className="entrada-botao">
              Enviar link
            </Botao>
          </>
        )}
        <p className="entrada-rodape">
          <button type="button" className="link-botao" onClick={voltar}>
            Voltar para entrar
          </button>
        </p>
      </form>
    </CartaoEntrada>
  )
}
