import type { AcaoDeReuniao, EventoAgenda, Reuniao, SituacaoAgenda, TrechoReuniao } from '@broto/tipos'
import { agora, avisa, DIA, ErroPedido, eu, reunioesDemo, trechosDemo, ws } from '../estado'
import { exige, type Pedido, type Resposta } from '../servidor'

const acoesDemo: AcaoDeReuniao[] = [
  {
    id: 'acao-1',
    reuniaoId: 'reuniao-1',
    texto: 'rascunho do anúncio',
    dono: 'Seiva',
    prazo: 'quarta',
    feita: false,
    tarefaId: null,
    criadaEm: 0,
  },
  {
    id: 'acao-2',
    reuniaoId: 'reuniao-1',
    texto: 'revisão final da versão',
    dono: 'Beto',
    prazo: 'quarta',
    feita: false,
    tarefaId: null,
    criadaEm: 0,
  },
  {
    id: 'acao-3',
    reuniaoId: 'reuniao-1',
    texto: 'aprovar o texto',
    dono: 'Você',
    prazo: 'quinta, 9h',
    feita: true,
    tarefaId: null,
    criadaEm: 0,
  },
]

const agendaDemo = { conectada: true, avisou: false }

const FRASES_DEMO = [
  'Então fica combinado assim para a próxima semana.',
  'Eu posso cuidar dessa parte até sexta.',
  'Vale a gente olhar os números antes de decidir.',
]

export function rotas(p: Pedido): Resposta | undefined {
  const [, , r2, r3, r4, r5] = p.partes
  const b = p.corpo
  const m = p.metodo
  switch (r2) {
    case 'agenda': {
      if (m === 'DELETE') {
        agendaDemo.conectada = false
        return [204, null]
      }
      if (r3 === 'google' && r4 === 'ligar') {
        agendaDemo.conectada = true
        return [200, { url: `${location.pathname}?agenda=ligada` }]
      }
      if (r4 === 'antes')
        return [
          200,
          {
            abertura: 'O lançamento ficou para quinta, às 10h: hoje é conferir se a revisão de quarta saiu.',
            pontos: [
              'Seiva ficou de mandar o rascunho do anúncio até quarta.',
              'Beto faz a revisão final da versão.',
              'Pergunte se o app de celular entra junto ou depois.',
            ],
            de: [{ id: 'reuniao-1', titulo: 'Planejamento do lançamento', inicio: agora() - DIA }],
          },
        ]
      const daqui = (min: number) => Math.round((agora() + min * 60_000) / 300_000) * 300_000
      const ev = (
        id: string,
        titulo: string,
        min: number,
        dur: number,
        link: string | null,
        n: number,
      ): EventoAgenda => ({
        id,
        titulo,
        inicio: daqui(min),
        fim: daqui(min + dur),
        diaInteiro: false,
        link,
        participantes: Array.from({ length: n }, (_, i) => ({ nome: null, email: `p${i}@exemplo.com` })),
        recusado: false,
        reuniaoId: null,
      })
      const eventos = agendaDemo.conectada
        ? [
            ev('demo-daily', 'Daily do produto', 3, 15, 'https://meet.google.com/abc-defg-hij', 6),
            ev('demo-1a1', '1:1 com o Beto', 90, 30, 'https://acme.zoom.us/j/123456', 2),
            ev('demo-review', 'Revisão do lançamento', 240, 60, null, 4),
          ]
        : []
      if (eventos[0] && !agendaDemo.avisou) {
        agendaDemo.avisou = true
        const daily = eventos[0]
        setTimeout(() => avisa({ tipo: 'reuniao-comecando', pessoaId: eu.id, evento: daily }), 1200)
      }
      return [
        200,
        {
          disponivel: true,
          conectada: agendaDemo.conectada,
          email: agendaDemo.conectada ? 'voce@exemplo.com' : null,
          erro: null,
          eventos,
        } satisfies SituacaoAgenda,
      ]
    }

    case 'reunioes': {
      if (!r3) {
        if (m === 'POST') {
          const r: Reuniao = {
            id: `reuniao-${reunioesDemo.length + 1}`,
            workspaceId: ws.id,
            pessoaId: eu.id,
            titulo: String(b.titulo ?? 'Reunião'),
            notasInicio: '',
            serie: null,
            inicio: agora(),
            fim: null,
            estado: 'gravando',
            notas: '',
            resumo: null,
            modelo: 'geral',
            erro: null,
            evento: null,
            criadaEm: agora(),
          }
          reunioesDemo.unshift(r)
          avisa({ tipo: 'reuniao', reuniao: r })
          return [201, r]
        }
        return [200, reunioesDemo]
      }
      const resposta = (pergunta: string) =>
        /tarefa|prometi|passos/i.test(pergunta)
          ? '- [ ] Seiva: rascunho do anúncio (quarta)\n- [ ] Beto: revisão final da versão (quarta)\n- [ ] Você: aprovar o texto (quinta, 9h)'
          : /e-mail|email/i.test(pergunta)
            ? 'Oi, pessoal,\n\nObrigado pela conversa. Fechamos o lançamento para quinta, às 10h, depois da revisão de quarta. A Seiva rascunha o anúncio, o Beto faz a revisão final e eu aprovo o texto na quinta cedo.\n\nAbraço'
            : 'Na reunião **Planejamento do lançamento**, ficou decidido lançar na quinta, às 10h, sem esperar o app de celular [0:33].'
      if (r3 === 'pergunta' && m === 'POST')
        return [200, { pergunta: b.pergunta, resposta: resposta(String(b.pergunta)) }]
      if (r3 === 'acoes') {
        if (!r4)
          return [
            200,
            acoesDemo.filter((a) => !a.feita).map((a) => ({ ...a, titulo: 'Planejamento do lançamento' })),
          ]
        const a = exige(acoesDemo.find((x) => x.id === r4))
        if (r5 === 'tarefa') {
          a.tarefaId = a.tarefaId ?? `tarefa-${a.id}`
          return [201, { id: a.tarefaId, numero: 42, titulo: a.texto }]
        }
        if (typeof b.feita === 'boolean') a.feita = b.feita
        return [200, a]
      }
      const r = exige(reunioesDemo.find((x) => x.id === r3))
      if (r4 === 'pergunta' && m === 'POST')
        return [200, { pergunta: b.pergunta, resposta: resposta(String(b.pergunta)) }]
      if (!r4) {
        if (m === 'DELETE') {
          reunioesDemo.splice(reunioesDemo.indexOf(r), 1)
          avisa({ tipo: 'reuniao', reuniao: r, removida: true })
          return [204, null]
        }
        if (m === 'PATCH') {
          for (const k of ['titulo', 'notas', 'resumo'] as const) if (typeof b[k] === 'string') r[k] = b[k]
          avisa({ tipo: 'reuniao', reuniao: r })
        }
        return [
          200,
          m === 'PATCH'
            ? r
            : {
                reuniao: r,
                trechos: trechosDemo.filter((t) => t.reuniaoId === r.id),
                acoes: r.id === 'reuniao-1' ? acoesDemo : [],
                resumos: [],
              },
        ]
      }
      if (r4 === 'trechos') {
        if (r.estado !== 'gravando') throw new ErroPedido(409, 'Esta reunião já terminou.')
        const n = trechosDemo.filter((t) => t.reuniaoId === r.id).length
        const t: TrechoReuniao = {
          id: `t-${r.id}-${n}`,
          reuniaoId: r.id,
          quem: p.busca.get('quem') === 'outros' ? 'outros' : 'eu',
          inicioMs: Number(p.busca.get('inicio') ?? 0),
          fimMs: Number(p.busca.get('fim') ?? 0),
          texto: FRASES_DEMO[n % FRASES_DEMO.length] as string,
        }
        trechosDemo.push(t)
        avisa({ tipo: 'reuniao-trecho', reuniaoId: r.id, pessoaId: r.pessoaId, trecho: t })
        return [201, { trecho: t }]
      }
      if (r4 === 'termina' || r4 === 'resume') {
        if (r4 === 'termina') r.fim = agora()
        if (typeof b.modelo === 'string') r.modelo = b.modelo as Reuniao['modelo']
        if (r.id === 'reuniao-1') {
          avisa({ tipo: 'reuniao', reuniao: r })
          return [200, r]
        }
        r.estado = 'pronta'
        r.resumo = `${r.notas.trim() ? `### Suas notas\n${r.notas.trim()}\n\n` : ''}_Resumo da demonstração: ligue um provedor em Ajustes › IA e uso para as decisões e os próximos passos._`
        avisa({ tipo: 'reuniao', reuniao: r })
        return [200, r]
      }
      break
    }
  }
  return undefined
}
