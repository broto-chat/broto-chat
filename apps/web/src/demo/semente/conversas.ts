import type { Agente, Execucao, Parte, Participante } from '@broto/tipos'
import {
  criaConexao,
  criaConversa,
  criaEntrega,
  criaExecucao,
  criaMensagem,
  disco,
  registra,
} from '../criadores'
import { DIA, entregas, eu, HORA, MIN, type PessoaD, pessoas, ws } from '../estado'
import { usoDaPessoa } from '../servidor'
import type { semeiaTime } from './time'

export function semeiaConversas({ ana, bia, max, rui, seiva, t0, teo }: ReturnType<typeof semeiaTime>) {
  const github = criaConexao('github', { id: 'cx-github', criadoEm: t0 - 25 * DIA })
  const slack = criaConexao('slack', { criadoEm: t0 - 20 * DIA })
  const notion = criaConexao('notion', { criadoEm: t0 - 8 * DIA })
  criaConexao('linear', {
    criadoEm: t0 - 2 * HORA,
    estado: 'precisa-entrar',
    erro: 'Entre na sua conta para ligar esta conexão.',
    ferramentas: [],
  })
  for (const ag of [seiva, teo, ana, rui, bia, max]) {
    ag.acessos[`app:${slack.id}`] = 'escrever'
    ag.acessos[`app:${notion.id}`] = ag === rui ? 'ler' : 'escrever'
    if (ag === teo || ag === bia || ag === seiva)
      ag.acessos[`app:${github.id}`] = ag === bia ? 'ler' : 'escrever'
  }

  const todos: Participante[] = pessoas.map((p) => ({ tipo: 'pessoa', id: p.id }))
  const geral = criaConversa(
    'canal',
    'geral',
    [...todos, ...[seiva, rui].map((a) => ({ tipo: 'agente' as const, id: a.id }))],
    {
      id: 'cv-geral',
      descricao: 'Todo mundo do time',
      criadoEm: t0 - 40 * DIA,
    },
  )
  const produto = criaConversa(
    'canal',
    'produto',
    [...todos, ...[seiva, teo, ana, bia].map((a) => ({ tipo: 'agente' as const, id: a.id }))],
    { id: 'cv-produto', descricao: 'Decisões do produto e do design', criadoEm: t0 - 30 * DIA },
  )
  const lancamento = criaConversa(
    'canal',
    'lancamento',
    [...todos, { tipo: 'agente', id: max.id }, { tipo: 'agente', id: ana.id }],
    {
      id: 'cv-lancamento',
      descricao: 'Plano de lançamento do beta',
      criadoEm: t0 - 8 * DIA,
    },
  )

  const m = (
    conversaId: string,
    autor: PessoaD | Agente,
    texto: string,
    atras: number,
    extra: { partes?: Parte[]; threadId?: string } = {},
  ) =>
    criaMensagem({
      conversaId,
      autorTipo: 'workspaceId' in autor ? 'agente' : 'pessoa',
      autorId: autor.id,
      texto,
      criadoEm: t0 - atras,
      partes: extra.partes ?? [],
      threadId: extra.threadId ?? null,
    })
  const passos = (atras: number, ...t: string[]): Parte => ({
    tipo: 'passos',
    itens: t.map((x, i) => ({ texto: x, estado: 'feito', em: t0 - atras + i * 4000 })),
  })
  const [marina, caio] = [pessoas[1] as PessoaD, pessoas[2] as PessoaD]
  m(
    produto.id,
    marina,
    '@Enrick consegue decidir a cor do botão principal até amanhã? O Teo precisa para fechar o PR.',
    3 * HORA,
  )
  m(
    produto.id,
    bia,
    '@Enrick terminei o teste no iPhone: o composer ainda some atrás do teclado quando a conversa tem thread aberta. Deixei os passos na tarefa #4.',
    50 * MIN,
  )
  m(produto.id, max, 'Preparei duas versões do anúncio do beta. Qual vai para o blog?', 25 * MIN, {
    partes: [
      {
        tipo: 'escolhas',
        pergunta: 'Qual versão do anúncio vai para o blog?',
        opcoes: ['A, mais curta', 'B, com o vídeo', 'Nenhuma ainda'],
      },
    ],
  })

  const historico = (
    a: Agente,
    titulo: string,
    atras: number,
    estado: Execucao['estado'] = 'pronta',
    conversaId: string | null = null,
  ) => {
    const e = criaExecucao({ agenteId: a.id, pedido: titulo, titulo, conversaId, criadoEm: t0 - atras })
    Object.assign(e, {
      estado,
      tokensEntrada: 15_000 + Math.round(Math.random() * 90_000),
      tokensSaida: 2_000 + Math.round(Math.random() * 24_000),
      pessoaId:
        Math.random() < 0.7
          ? (a.responsavelId ?? eu.id)
          : (['p-enrick', 'p-marina', 'p-caio', 'p-julia'][Math.floor(Math.random() * 4)] ?? eu.id),
      atualizadoEm: t0 - atras + 40_000,
      passos: [{ texto: 'Feito', estado: estado === 'falhou' ? 'falhou' : 'feito', em: t0 - atras }],
      ...(estado === 'falhou' ? { erro: 'O Ollama não respondeu em 60 s.' } : {}),
    })
    return e
  }
  const tarefasDia = [
    ['Resumo da manhã', 'Ata da reunião', 'Organizar a agenda', 'Responder o Caio', 'Plano do beta'],
    [
      'Revisar PR do composer',
      'Corrigir teste do motor',
      'Rodar o build',
      'Tela de rotinas',
      'Atualizar dependências',
    ],
    ['Comparar preços', 'Radar de concorrentes', 'Ler docs do Orbita', 'Fontes sobre aprovações'],
    ['Fechar custos do dia', 'Conferir assinaturas'],
    ['Testar tela de tarefas', 'Teste noturno do celular', 'Conferir tema claro'],
    ['Proposta Acme', 'Lista de contatos do beta'],
  ]
  for (let d = 0; d < 7; d++) {
    for (const [i, a] of [seiva, teo, ana, rui, bia, max].entries()) {
      const vezes = [3, 4, 2, 1, 2, 1][i] ?? 1
      for (let k = 0; k < vezes; k++) {
        if (a === max && d < 2) continue
        historico(
          a,
          tarefasDia[i]?.[(d * 3 + k) % (tarefasDia[i]?.length ?? 1)] ?? 'Pedido',
          d * DIA + (k + 1) * 2 * HORA + i * 7 * MIN,
          a === rui && d === 3 ? 'falhou' : 'pronta',
        )
      }
    }
  }

  const gastoCaio = usoDaPessoa('p-caio').gasto
  ws.ajustes.limites = {
    padrao: 40,
    porCargo: { 'ct-vendas': 25 },
    porPessoa: { 'p-caio': Math.max(0.5, Math.round((gastoCaio / 0.86) * 100) / 100) },
    noLimite: 'parar',
    aviso80: true,
  }
  for (const [de, para, vezes] of [
    [seiva, teo, 2],
    [teo, bia, 3],
    [ana, seiva, 1],
    [max, rui, 1],
  ] as const)
    for (let i = 0; i < vezes; i++)
      registra(
        'agente.chamou',
        `${de.nome} pediu ajuda a ${para.nome}`,
        { tipo: 'agente', id: de.id },
        { para: para.id },
      )

  m(
    geral.id,
    eu,
    'Bom dia, time! Semana de fechar o beta. Prioridade é o fluxo de aprovação e o celular.',
    2 * DIA + 3 * HORA,
  )
  m(geral.id, marina, 'Combinado. Vou revisar as telas de configurações hoje.', 2 * DIA + 2.8 * HORA)
  const custos = criaEntrega(
    rui,
    'custos-semana.md',
    'Custos de IA da semana',
    '# Custos de IA da semana\n\nRui · sexta\n\n| Agente | Execuções | Custo |\n|---|---|---|\n| Teo | 28 | R$ 41,20 |\n| Seiva | 21 | R$ 18,90 |\n| Ana | 14 | R$ 33,10 |\n| Bia | 14 | R$ 6,40 |\n| Rui | 7 | R$ 0,00 (Ollama) |\n\nTotal: R$ 99,60, 12% abaixo da semana passada.\n\n## Onde economizar\n\n- Ana usa o modelo maior até em buscas simples\n- Teo roda o build completo a cada teste\n',
    null,
  )
  custos.criadoEm = t0 - 1 * DIA - 5 * HORA
  const antigas: [Agente, string, string, string, number][] = [
    [
      ana,
      'pesquisa/concorrentes.md',
      'Radar de concorrentes',
      '# Radar de concorrentes\n\nOrbita, Nimbo e Coucou: preços, apps e o que cada um faz melhor.\n',
      2,
    ],
    [
      ana,
      'pesquisa/precos.csv',
      'Preços dos concorrentes',
      'produto,plano,preco\nOrbita,Pro,20\nNimbo,Time,15\n',
      3,
    ],
    [
      teo,
      'notas/arquitetura-maquinas.md',
      'Como as máquinas ligam',
      '# Máquinas\n\nA máquina liga para o servidor por WebSocket.\n',
      4,
    ],
    [teo, 'scripts/limpa-cache.sh', 'Script para limpar o cache', '#!/bin/sh\nrm -rf .cache\n', 5],
    [
      bia,
      'qa/roteiro-celular.md',
      'Roteiro de testes no celular',
      '# Roteiro\n\n1. Abrir a conversa\n2. Mandar uma mensagem com o teclado aberto\n',
      6,
    ],
    [
      seiva,
      'atas/reuniao-produto.md',
      'Ata da reunião de produto',
      '# Ata\n\nDecidimos fechar o beta na sexta.\n',
      7,
    ],
    [
      max,
      'vendas/proposta-acme.md',
      'Proposta para a Acme',
      '# Proposta\n\nPlano Time para 12 pessoas.\n',
      9,
    ],
    [
      rui,
      'financeiro/assinaturas.csv',
      'Assinaturas do mês',
      'servico,valor\nAnthropic,320\nOpenAI,85\n',
      11,
    ],
  ]
  for (const [a, caminho, titulo, conteudo, dias] of antigas) {
    const en = criaEntrega(a, caminho, titulo, conteudo, null)
    en.criadoEm = t0 - dias * DIA - 3 * HORA
  }
  entregas.sort((x, y) => Number(y.fixada) - Number(x.fixada) || y.criadoEm - x.criadoEm)
  m(
    geral.id,
    rui,
    'Resumo de custos da semana: **R$ 99,60**, 12% abaixo da semana passada. A Ana é quem mais gasta por execução.',
    DIA + 5 * HORA,
    {
      partes: [
        passos(
          DIA + 5 * HORA,
          'Li o uso dos últimos 7 dias',
          'Calculei o custo por agente',
          'Escrevi custos-semana.md',
        ),
        {
          tipo: 'entrega',
          entregaId: custos.id,
          titulo: custos.titulo,
          formato: 'md',
          resumo: 'Total de R$ 99,60, com custo por agente e onde economizar.',
        },
      ],
    },
  )
  const fio = m(geral.id, caio, '@Seiva consegue juntar as decisões da reunião de ontem numa ata?', 5 * HORA)
  m(geral.id, seiva, 'Claro. Escrevi a ata com as 4 decisões e os responsáveis.', 5 * HORA - 2 * MIN, {
    threadId: fio.id,
    partes: [
      passos(
        5 * HORA,
        'Li as mensagens de ontem',
        'Separei decisões e responsáveis',
        'Escrevi ata-reuniao.md',
      ),
    ],
  })
  m(geral.id, caio, 'Perfeito, valeu!', 5 * HORA - 6 * MIN, { threadId: fio.id })
  disco(seiva.id).set(
    'ata-reuniao.md',
    '# Ata da reunião\n\n## Decisões\n\n- Beta fecha na sexta\n- Ouro só para "precisa de você"\n- Celular entra no beta\n- Convites ficam para depois\n',
  )
  m(
    geral.id,
    marina,
    'Subi as novas cores no Figma. Ouro só para o que precisa de você, como combinamos.',
    40 * MIN,
  )
  return { caio, geral, lancamento, m, marina, passos, produto }
}
