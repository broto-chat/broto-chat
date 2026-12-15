import type { ChatTelegram } from '@broto/tipos'
import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api'
import { useEstado } from '../../store'
import { Botao, Campo, quando } from '../../ui/base'
import { Escolha } from '../../ui/Escolha'
import { Icone } from '../../ui/Icone'
import { opcaoAgente } from '../../ui/opcoes'

/**
 * Telegram (ADR 0071): quem cuida do workspace liga um bot do @BotFather; cada pessoa liga o
 * chat dela a um agente por um link de uso único e conversa por lá.
 */
export function TelegramSecao() {
  const ws = useEstado((e) => e.ws) as string
  const agentes = useEstado((e) => e.painel?.agentes) ?? []
  const principal = useEstado((e) => e.painel?.workspace.ajustes.principalId)
  const [estado, setEstado] = useState<{
    bot: { usuario: string } | null
    podeConfigurar: boolean
    chats: ChatTelegram[]
  } | null>(null)
  const [token, setToken] = useState('')
  const [agenteId, setAgenteId] = useState('')
  const [link, setLink] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const ativos = agentes.filter((a) => !a.arquivado)
  const quem = agenteId || principal || ativos[0]?.id || ''

  const carrega = useCallback(() => {
    api
      .telegram(ws)
      .then(setEstado)
      .catch(() => setEstado(null))
  }, [ws])
  useEffect(() => {
    carrega()
    // o chat ligado aparece sozinho: a pessoa toca no link no Telegram e volta para cá
    const t = setInterval(carrega, 5000)
    return () => clearInterval(t)
  }, [carrega])

  const faz = async (f: () => Promise<unknown>) => {
    setErro('')
    setOcupado(true)
    try {
      await f()
      carrega()
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  if (!estado) return null
  const nomeDo = (id: string) => agentes.find((a) => a.id === id)?.nome ?? 'agente'

  return (
    <section className="grupo-apps secao-telegram">
      <div className="linha">
        <h3>Telegram</h3>
        {estado.bot && <span className="discreto pequeno">@{estado.bot.usuario}</span>}
        <span className="espaco" />
        {estado.bot && estado.podeConfigurar && (
          <Botao pequeno tipo="fantasma" onClick={() => faz(() => api.tiraTelegram(ws))} disabled={ocupado}>
            Tirar o bot
          </Botao>
        )}
      </div>
      {!estado.bot ? (
        estado.podeConfigurar ? (
          <form
            className="telegram-token"
            onSubmit={(e) => {
              e.preventDefault()
              faz(async () => {
                await api.ligaTelegram(ws, token.trim())
                setToken('')
              })
            }}
          >
            <p className="discreto">
              Converse com os agentes pelo Telegram. No Telegram, fale com o @BotFather, crie um bot com
              /newbot e cole aqui o token que ele mostrar. O servidor só precisa sair para a internet; não
              precisa de endereço público.
            </p>
            <div className="linha">
              <Campo rotulo="Token do bot">
                <input
                  type="password"
                  autoComplete="off"
                  value={token}
                  onChange={(e) => setToken(e.currentTarget.value)}
                  placeholder="123456789:AA…"
                />
              </Campo>
              <Botao tipo="principal" type="submit" disabled={!token.trim() || ocupado}>
                {ocupado ? 'Conferindo…' : 'Ligar o bot'}
              </Botao>
            </div>
          </form>
        ) : (
          <p className="discreto">Peça a quem cuida do workspace para ligar um bot do Telegram aqui.</p>
        )
      ) : (
        <>
          <div className="linha telegram-ligar">
            <span className="discreto">Falar com</span>
            <Escolha
              rotulo="Agente"
              valor={quem}
              opcoes={ativos.map((a) => opcaoAgente(a))}
              muda={setAgenteId}
              tamanho="p"
            />
            <Botao
              pequeno
              icone="link"
              disabled={!quem || ocupado}
              onClick={() =>
                faz(async () => {
                  const r = await api.linkTelegram(ws, quem)
                  setLink(r.link)
                  try {
                    window.open(r.link, '_blank', 'noopener')
                  } catch {
                    // o link fica na tela
                  }
                })
              }
            >
              Ligar meu Telegram
            </Botao>
          </div>
          {link && (
            <p className="discreto pequeno">
              Abra{' '}
              <a href={link} target="_blank" rel="noreferrer">
                este link
              </a>{' '}
              no celular ou no Telegram Desktop e toque em Começar. Ele vale por 15 minutos e uma vez só.
            </p>
          )}
          {estado.chats.length > 0 && (
            <ul className="lista-apps">
              {estado.chats.map((c) => (
                <li key={c.id} className="linha-conta">
                  <span className="icone-app" style={{ width: 34, height: 34 }} aria-hidden="true">
                    <Icone nome="conversa" tamanho={17} />
                  </span>
                  <span className="item-textos">
                    <span className="item-nome">{c.nomeChat || 'Chat do Telegram'}</span>
                    <span className="item-sub">
                      fala com {nomeDo(c.agenteId)} · desde {quando(c.criadoEm)}
                    </span>
                  </span>
                  <Botao pequeno tipo="fantasma" onClick={() => faz(() => api.desligaTelegram(ws, c.id))}>
                    Desligar
                  </Botao>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {erro && <p className="erro-texto pequeno">{erro}</p>}
    </section>
  )
}
