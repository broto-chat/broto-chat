import { useState } from 'react'
import { Botao, Campo } from '../../primitivas/base'
import { Linha } from '../Conta'
import { comandoDeInstalacao, dominioValido, limpaDominio, type ModoInstalacao } from './instalacao'

/** Instalação guiada (#483): a pessoa escolhe domínio ou Tailscale e recebe o comando pronto. */
export function InstalacaoGuiada() {
  const [modo, setModo] = useState<ModoInstalacao>('dominio')
  const [dominio, setDominio] = useState('')
  const [copiado, setCopiado] = useState(false)
  const comando = comandoDeInstalacao(modo, dominio)
  const errado = modo === 'dominio' && dominio.trim() !== '' && !dominioValido(limpaDominio(dominio))
  return (
    <section className="grupo-ajustes" id="instalar-servidor">
      <h3>Instalar em um servidor</h3>
      <div className="lista-ajustes">
        <Linha titulo="Como o time vai entrar" texto="Escolha um. Sem nenhum, só abre por túnel SSH.">
          <span className="linha" role="radiogroup" aria-label="Como o time vai entrar">
            <Botao
              pequeno
              tipo={modo === 'dominio' ? 'principal' : undefined}
              role="radio"
              aria-checked={modo === 'dominio'}
              onClick={() => setModo('dominio')}
            >
              Domínio
            </Botao>
            <Botao
              pequeno
              tipo={modo === 'tailscale' ? 'principal' : undefined}
              role="radio"
              aria-checked={modo === 'tailscale'}
              onClick={() => setModo('tailscale')}
            >
              Tailscale
            </Botao>
          </span>
        </Linha>
        {modo === 'dominio' && (
          <Campo rotulo="Domínio" dica="Um domínio seu que já aponta para o servidor.">
            <input
              value={dominio}
              onChange={(e) => setDominio(e.target.value)}
              placeholder="broto.suaempresa.com"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={errado || undefined}
              aria-describedby={errado ? 'instalacao-erro' : undefined}
            />
            {errado && (
              <span id="instalacao-erro" role="alert" className="erro-texto">
                Escreva só o domínio, como broto.suaempresa.com.
              </span>
            )}
          </Campo>
        )}
        {comando && (
          <Linha titulo="Rode no servidor" texto="No fim, o instalador mostra o endereço.">
            <div className="comando-maquina">
              <code>{comando}</code>
              <button
                type="button"
                className="link-botao"
                onClick={() =>
                  navigator.clipboard?.writeText(comando).then(() => {
                    setCopiado(true)
                    setTimeout(() => setCopiado(false), 1400)
                  })
                }
              >
                {copiado ? 'Copiado' : 'Copiar'}
              </button>
            </div>
          </Linha>
        )}
      </div>
    </section>
  )
}
