import type { SaudeServidor } from '@broto/tipos'
import { useEffect, useState } from 'react'
import { api } from '../../api'
import { vai } from '../../rota'
import { useEstado } from '../../store'
import { CartaoSaude, LinhaSaude } from '../../ui/Saude'

/** Saúde do servidor (#483): cópia, HTTPS, disco e máquinas, com a ação de cada linha que a tela atende. */
export function SaudeDoServidor() {
  const ws = useEstado((e) => e.ws)
  const [saude, setSaude] = useState<SaudeServidor | null>(null)
  useEffect(() => {
    let vivo = true
    if (ws)
      api
        .saudeServidor(ws)
        .then((s) => vivo && setSaude(s))
        .catch(() => vivo && setSaude(null))
    return () => {
      vivo = false
    }
  }, [ws])
  if (!saude || !ws) return null
  return (
    <CartaoSaude titulo="Saúde do servidor" estados={saude.linhas.map((l) => l.estado)}>
      {saude.linhas.map((l) => (
        <LinhaSaude
          key={l.id}
          titulo={l.titulo}
          detalhe={l.detalhe}
          estado={l.estado}
          // só as ações que a tela resolve; copiar e liberar disco são do servidor
          acao={
            l.acao?.id === 'ver-maquina'
              ? { rotulo: l.acao.rotulo, aoClicar: () => vai(`/w/${ws}/maquinas`) }
              : undefined
          }
        />
      ))}
    </CartaoSaude>
  )
}
