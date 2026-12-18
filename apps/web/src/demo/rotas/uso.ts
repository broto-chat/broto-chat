import { agora, DIA, execucoes } from '../estado'
import type { Pedido, Resposta } from '../servidor'

export function rotas(p: Pedido): Resposta | undefined {
  const [, , r2, r3] = p.partes
  switch (r2) {
    case 'uso': {
      if (r3 === 'diario') {
        const dias = Math.min(90, Number(p.busca.get('dias') ?? 30) || 30)
        const desde = agora() - dias * DIA
        const por = new Map<
          string,
          { dia: string; agenteId: string; execucoes: number; entrada: number; saida: number }
        >()
        for (const e of execucoes) {
          if (e.criadoEm < desde) continue
          const d = new Date(e.criadoEm)
          const dia = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
          const k = `${dia}|${e.agenteId}`
          const u = por.get(k) ?? { dia, agenteId: e.agenteId, execucoes: 0, entrada: 0, saida: 0 }
          u.execucoes++
          u.entrada += e.tokensEntrada
          u.saida += e.tokensSaida
          por.set(k, u)
        }
        return [200, [...por.values()].sort((x, y) => x.dia.localeCompare(y.dia))]
      }
      const dias = Math.min(90, Number(p.busca.get('dias') ?? 7) || 7)
      const desde = agora() - dias * DIA
      const por = new Map<string, { agenteId: string; execucoes: number; entrada: number; saida: number }>()
      for (const e of execucoes) {
        if (e.criadoEm < desde) continue
        const u = por.get(e.agenteId) ?? { agenteId: e.agenteId, execucoes: 0, entrada: 0, saida: 0 }
        u.execucoes++
        u.entrada += e.tokensEntrada
        u.saida += e.tokensSaida
        por.set(e.agenteId, u)
      }
      return [200, [...por.values()]]
    }
  }
  return undefined
}
