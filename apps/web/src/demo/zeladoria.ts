import type { PainelZeladoria } from '@broto/tipos'

const HORA = 60 * 60_000
const GB = 1024 * 1024

let ligada = true

export function zeladoriaDeExemplo(
  metodo: string,
  corpo: { ligada?: boolean },
  agentes: { id: string }[],
): PainelZeladoria {
  if (metodo === 'PUT' && typeof corpo.ligada === 'boolean') ligada = corpo.ligada
  const agora = Date.now()
  const [a = 'ag-seiva', b = a, c = a] = agentes.map((x) => x.id)
  const achado = (
    id: string,
    tipo: PainelZeladoria['achados'][number]['tipo'],
    estado: PainelZeladoria['achados'][number]['estado'],
    motivo: string,
    ate: number | null,
    agenteId: string | null,
  ) => ({
    id,
    workspaceId: 'demo',
    tipo,
    chave: id,
    tarefaId: null,
    agenteId,
    pasta: null,
    motivo,
    pergunta: null,
    estado,
    decisao: null,
    ate,
    criadoEm: agora - 30 * HORA,
    atualizadoEm: agora - 2 * HORA,
  })
  return {
    ligada,
    zeladorId: c,
    achados: [
      achado(
        'z1',
        'tarefa_esquecida',
        'perguntado',
        'a tarefa #12 está em revisão há 4 dias e ninguém olhou',
        null,
        b,
      ),
      achado(
        'z2',
        'tarefa_parada',
        'cutucado',
        'a tarefa #9 está em andamento há 8 horas sem trabalho rodando: o último trabalho falhou',
        agora + 16 * HORA,
        b,
      ),
      achado(
        'z3',
        'cerebro',
        'adiado',
        'o cérebro do time tem 2 nota(s) vencida(s)',
        agora + 9 * 24 * HORA,
        null,
      ),
    ],
    pastas: [
      {
        agenteId: b,
        maquinaId: null,
        trabalhosKb: 3 * GB,
        pastaKb: 5 * GB,
        compartilhadaKb: 12 * GB,
        livreKb: 80 * GB,
        totalKb: 250 * GB,
        medidoEm: agora - HORA,
      },
      {
        agenteId: a,
        maquinaId: null,
        trabalhosKb: 0,
        pastaKb: 300 * 1024,
        compartilhadaKb: 12 * GB,
        livreKb: 80 * GB,
        totalKb: 250 * GB,
        medidoEm: agora - HORA,
      },
    ],
    feitos: [
      { em: agora - 3 * HORA, resumo: 'A zeladoria limpou 4 cópia(s) de trabalho, 6 ramo(s) já no remoto' },
      { em: agora - 27 * HORA, resumo: 'A zeladoria limpou 1 clone(s) sem uso (2,4 GB)' },
    ],
  }
}
