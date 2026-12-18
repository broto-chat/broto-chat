import type { Agente, ContaIa, Provedor } from '@broto/tipos'

export type ProvedorDaLista = Exclude<Provedor, 'demo'>

export const ORDEM_DOS_PROVEDORES: { id: ProvedorDaLista; nome: string }[] = [
  { id: 'claude-code', nome: 'Claude' },
  { id: 'codex', nome: 'Codex' },
  { id: 'anthropic', nome: 'API da Anthropic' },
  { id: 'openai', nome: 'OpenAI e compatíveis' },
  { id: 'ollama', nome: 'Modelo local' },
]

export interface ResumoDoProvedor {
  id: ProvedorDaLista
  nome: string
  contas: number
  agentes: number
  conectado: boolean
  atencao: 'invalida' | 'limite' | null
  texto: string
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

export function resumoDosProvedores(
  contas: ContaIa[],
  agentes: Agente[],
  extra: { claudeDetectado: boolean; chaves: ProvedorDaLista[] },
): ResumoDoProvedor[] {
  return ORDEM_DOS_PROVEDORES.map(({ id, nome }) => {
    const deste = contas.filter((c) => c.provedor === id && !c.removidaEm)
    const ativas = deste.filter((c) => c.estado === 'ativa' || c.estado === 'limite')
    const usam = agentes.filter((a) => a.provedor === id).length
    const atencao = deste.some((c) => c.estado === 'invalida')
      ? 'invalida'
      : ativas.length > 0 && ativas.every((c) => c.estado === 'limite')
        ? 'limite'
        : null
    const porFora = (id === 'claude-code' && extra.claudeDetectado) || extra.chaves.includes(id)
    const conectado = ativas.length > 0 || porFora
    const partes = [
      deste.length
        ? plural(deste.length, 'conta', 'contas')
        : porFora
          ? id === 'claude-code'
            ? 'Detectado neste servidor'
            : 'Chave do cofre'
          : 'Não conectado',
      usam ? `${plural(usam, 'agente usa', 'agentes usam')}` : '',
    ].filter(Boolean)
    return { id, nome, contas: deste.length, agentes: usam, conectado, atencao, texto: partes.join(' · ') }
  })
}
