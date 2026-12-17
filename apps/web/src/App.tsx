import { useState } from 'react'
import { Casca } from './Casca'
import { api } from './cliente/api'
import { casa, useCaminho, vai } from './cliente/rota'
import { muda, useEstado } from './cliente/store'
import { useCarrega } from './ganchos/carga'
import { useWorkspaceDaRota } from './ganchos/workspace'
import { type ConviteAberto, Entrar } from './telas/Entrar'
import { ParearCelular } from './telas/ParearCelular'
import { RedefinirSenha } from './telas/RedefinirSenha'
import { Avisos } from './ui/Avisos'
import { Dicas } from './ui/Dicas'

export function App() {
  return (
    <>
      <Dicas />
      <Conteudo />
      <Avisos />
    </>
  )
}

function Conteudo() {
  const caminho = useCaminho()
  const conta = useEstado((e) => e.conta)
  const painel = useEstado((e) => e.painel)
  const [erro, setErro] = useState('')
  // /convite/:token: mostra de que time é e leva para o cadastro (ou aceita, se já entrou)
  const token = casa('/convite/:token', caminho)?.token ?? null
  const [convite, setConvite] = useState<ConviteAberto | null | 'invalido'>(null)
  useCarrega(() => {
    if (!token) return
    api
      .convite(token)
      .then((c) => setConvite({ token, email: c.email, workspace: c.workspace }))
      .catch(() => setConvite('invalido'))
  }, [token])

  useCarrega(
    () =>
      api
        .conta()
        .then((c) => muda(() => ({ conta: c })))
        .catch(() => setErro('Não consegui falar com o servidor. Ele está rodando?')),
    [],
  )

  const ws = casa('/w/:ws', caminho.split('/').slice(0, 3).join('/'))?.ws ?? null

  useWorkspaceDaRota(conta, ws, token, convite)

  if (caminho === '/redefinir-senha') return <RedefinirSenha />
  if (caminho === '/parear') return <ParearCelular />
  if (erro)
    return (
      <main className="tela-cheia">
        <p>{erro}</p>
      </main>
    )
  if (!conta)
    return (
      <main className="tela-cheia" aria-busy="true">
        <broto-pet state="conectando" size={96} />
      </main>
    )
  if (token && convite === 'invalido')
    return (
      <main className="tela-cheia">
        <p>Este convite já foi usado ou foi cancelado. Peça um novo a quem convidou você.</p>
        <button type="button" className="link-botao" onClick={() => vai('/', true)}>
          Ir para o broto.chat
        </button>
      </main>
    )
  if (!conta.pessoa)
    return token && !convite ? (
      <main className="tela-cheia" aria-busy="true">
        <broto-pet state="conectando" size={96} />
      </main>
    ) : (
      <Entrar
        primeiroAcesso={Boolean(conta.primeiroAcesso)}
        convite={convite && convite !== 'invalido' ? convite : undefined}
      />
    )
  if (!painel)
    return (
      <main className="tela-cheia" aria-busy="true">
        <broto-pet state="conectando" size={96} />
      </main>
    )
  return <Casca caminho={caminho} />
}
