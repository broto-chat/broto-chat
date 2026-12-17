import { useRef, useState } from 'react'
import { api, ErroApi } from '../cliente/api'
import { vai } from '../cliente/rota'
import { muda } from '../cliente/store'
import { useCarrega } from '../ganchos/carga'
import { useVoltaNoEndereco } from '../ganchos/endereco'
import { Botao } from '../primitivas/base'
import { CartaoEntrada, TrioEntrada } from '../primitivas/CartaoEntrada'
import { bilheteDoHash, perguntaDoPareamento } from './parear'
import { textoDaEspera } from './senhaEsquecida'

type Fase =
  | { tipo: 'olhando' }
  | { tipo: 'pergunta'; nome: string; dispositivo: string }
  | { tipo: 'entrando'; nome: string; dispositivo: string }
  | { tipo: 'erro'; texto: string }

const VENCIDO = 'Esse QR venceu ou já foi usado. Peça outro no computador, em Ajustes › Conta.'

/**
 * /parear#bilhete=…: abrir o link só mostra "Entrar como …?" (#1049). A sessão do celular
 * só nasce no botão Entrar; Cancelar não deixa nada.
 */
export function ParearCelular() {
  const [bilhete] = useState(() => bilheteDoHash(location.hash))
  const [fase, setFase] = useState<Fase>(
    bilhete ? { tipo: 'olhando' } : { tipo: 'erro', texto: 'Esse QR não vale mais.' },
  )
  const olhou = useRef(false)

  // o bilhete já está em memória: tira da barra, do histórico e do Referer
  useVoltaNoEndereco(({ hash }) => Boolean(hash))
  useCarrega(() => {
    // o StrictMode roda o efeito duas vezes; olhar uma só basta
    if (!bilhete || olhou.current) return
    olhou.current = true
    api
      .veParearCelular(bilhete)
      .then((v) => setFase({ tipo: 'pergunta', nome: v.nome, dispositivo: v.dispositivo }))
      .catch((x) => setFase({ tipo: 'erro', texto: textoDeErro(x) }))
  }, [bilhete])

  function entra() {
    if (!bilhete || fase.tipo !== 'pergunta') return
    const { nome, dispositivo } = fase
    setFase({ tipo: 'entrando', nome, dispositivo })
    api
      .entraParearCelular(bilhete)
      .then((conta) => {
        muda(() => ({ conta }))
        vai('/', true)
      })
      .catch((x) => setFase({ tipo: 'erro', texto: textoDeErro(x) }))
  }

  const mostra = fase.tipo === 'pergunta' || fase.tipo === 'entrando' ? fase : null
  const pergunta = mostra ? perguntaDoPareamento(mostra.nome, mostra.dispositivo) : null

  return (
    <CartaoEntrada
      passo="parear"
      cabecalho={
        <TrioEntrada expressao="heureux" ocupado={fase.tipo === 'olhando' || fase.tipo === 'entrando'} />
      }
      fora="Cada agente com o próprio computador. Senhas no cofre. O que precisa de você, num lugar só."
    >
      <div className="entrada-form">
        {fase.tipo === 'olhando' && (
          <>
            <h1>Conferindo o QR</h1>
            <p className="entrada-suave" role="status">
              Um instante.
            </p>
          </>
        )}
        {pergunta && (
          <>
            <h1>{pergunta.titulo}</h1>
            <p className="entrada-suave">{pergunta.detalhe}</p>
            <Botao
              tipo="principal"
              type="button"
              className="entrada-botao"
              disabled={fase.tipo === 'entrando'}
              onClick={entra}
            >
              {fase.tipo === 'entrando' ? 'Entrando…' : 'Entrar'}
            </Botao>
            <Botao
              type="button"
              className="entrada-botao"
              disabled={fase.tipo === 'entrando'}
              onClick={() => vai('/', true)}
            >
              Cancelar
            </Botao>
          </>
        )}
        {fase.tipo === 'erro' && (
          <>
            <h1>Não deu para parear</h1>
            <p className="entrada-suave" role="alert">
              {fase.texto}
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

function textoDeErro(x: unknown): string {
  return x instanceof ErroApi && x.espera ? textoDaEspera(x.espera) : VENCIDO
}
