import type { Agente, Delegacao, Proposta } from '@broto/tipos'
import { falasAntigasDoGeral } from '../conversaLonga'
import { criaEntrega, direta, disco } from '../criadores'
import { DIA, delegacoes, eu, HORA, MIN, memorias, novoId, type PessoaD, propostasDemo, ws } from '../estado'
import { aplicaDemo } from '../gestao'
import { documento } from '../planeja'
import type { semeiaConversas } from './conversas'
import type { semeiaTime } from './time'

export function semeiaProduto({
  ana,
  bia,
  caio,
  geral,
  lancamento,
  m,
  marina,
  max,
  passos,
  produto,
  rui,
  seiva,
  t0,
  teo,
}: ReturnType<typeof semeiaTime> & ReturnType<typeof semeiaConversas>) {
  m(produto.id, eu, '@Ana pesquisa como Nimbo, Orbita e Construct mostram as aprovações?', 3 * DIA)
  m(
    produto.id,
    ana,
    'Pesquisei os três. O Nimbo é o mais claro: cartão na conversa com aprovar, recusar e aprovar sempre. O Orbita mostra só no painel lateral, fácil de perder.',
    3 * DIA - 6 * MIN,
    {
      partes: [
        passos(3 * DIA, 'Abri Nimbo', 'Abri orbita.dev', 'Abri construct.computer', 'Comparei os fluxos'),
      ],
    },
  )
  m(
    produto.id,
    marina,
    'Vamos de cartão na conversa + bloco "Precisa de você" no topo da lista.',
    3 * DIA - 30 * MIN,
  )
  m(
    produto.id,
    bia,
    'Testei o composer no celular: o botão de enviar some atrás do teclado no iPhone. Abri a tarefa #3.',
    7 * HORA,
    {
      partes: [
        passos(7 * HORA, 'Abri o app no iPhone 15', 'Reproduzi o problema 3 vezes', 'Criei a tarefa #3'),
      ],
    },
  )
  m(
    produto.id,
    teo,
    'Corrigi com `env(safe-area-inset-bottom)`. Mudança pequena, aqui o antes e depois:',
    3 * HORA,
    {
      partes: [
        {
          tipo: 'mudanca',
          titulo: 'Composer respeita a área segura',
          antes: 'padding-bottom: 12px',
          depois: 'padding-bottom: max(12px, env(safe-area-inset-bottom))',
          motivo: 'No iPhone o teclado cobria o botão de enviar.',
        },
      ],
    },
  )

  const pede = (
    de: Agente,
    para: Agente,
    pedido: string,
    atras: number,
    fim: Partial<Delegacao>,
    conversaId: string | null,
  ) => {
    const d: Delegacao = {
      id: novoId('dl'),
      workspaceId: ws.id,
      deAgenteId: de.id,
      paraAgenteId: para.id,
      origemExecucaoId: novoId('ex'),
      chamadaId: novoId('ch'),
      execucaoId: null,
      conversaId,
      pedido,
      contexto: '',
      espera: true,
      estado: 'concluida',
      resultado: '',
      erro: null,
      profundidade: 0,
      cadeia: [de.id],
      prazoEm: t0 - atras + 30 * MIN,
      criadoEm: t0 - atras,
      atualizadoEm: t0 - atras + 4 * MIN,
      ...fim,
    }
    delegacoes.push(d)
    return d
  }
  const d1 = pede(
    teo,
    bia,
    'Rodar o teste no celular da build 0.9.3 e dizer se o composer aparece com o teclado aberto',
    6 * HORA,
    {
      resultado: 'Testei no iPhone 15 e no Pixel 8: o composer fica visível com o teclado. Nada a corrigir.',
    },
    produto.id,
  )
  m(produto.id, teo, 'Pedi à Bia o teste no celular antes de soltar a 0.9.3.', 6 * HORA, {
    partes: [{ tipo: 'delegacao', delegacaoId: d1.id }],
  })
  m(
    produto.id,
    bia,
    'Testei no iPhone 15 e no Pixel 8: o composer fica visível com o teclado.',
    6 * HORA - 4 * MIN,
  )
  m(produto.id, teo, 'Perfeito, a Bia confirmou. Pode subir a 0.9.3.', 6 * HORA - 5 * MIN)
  const d2 = pede(
    seiva,
    rui,
    'Somar o gasto de IA da semana por agente e apontar quem passou do teto',
    25 * MIN,
    { estado: 'trabalhando', prazoEm: t0 + 20 * MIN, atualizadoEm: t0 - 2 * MIN },
    geral.id,
  )
  m(geral.id, seiva, 'Pedi ao Rui o gasto da semana; trago o resumo assim que ele responder.', 25 * MIN, {
    partes: [{ tipo: 'delegacao', delegacaoId: d2.id }],
  })
  pede(
    max,
    ana,
    'Levantar o preço dos três concorrentes para a proposta da Padaria Flor',
    2 * DIA,
    { estado: 'expirou', erro: 'sem resposta em 30 min', atualizadoEm: t0 - 2 * DIA + 30 * MIN },
    lancamento.id,
  )
  pede(
    seiva,
    teo,
    'Resumir o que mudou no motor esta semana para a ata',
    1 * DIA,
    {
      resultado:
        'Três mudanças: aprovações retomam do mesmo ponto, rotinas aceitam cron e entregas viram cartão.',
    },
    geral.id,
  )
  pede(
    teo,
    ana,
    'Ver como os concorrentes mostram o pedido de ok',
    3 * DIA,
    {
      resultado: 'Nimbo mostra o motivo, Orbita só o comando. Recomendo mostrar o motivo.',
      atualizadoEm: t0 - 3 * DIA + 9 * MIN,
    },
    produto.id,
  )
  delegacoes.sort((a, b) => b.criadoEm - a.criadoEm)

  m(lancamento.id, eu, 'Plano: beta fechado com 20 times na primeira semana.', 2 * DIA)
  m(
    lancamento.id,
    max,
    'Separei uma lista de 32 times que pediram acesso. Quer que eu escreva o convite?',
    2 * DIA - 20 * MIN,
  )

  const dLia = direta(seiva)
  dLia.criadoEm = t0 - 40 * DIA
  m(
    dLia.id,
    seiva,
    `Oi, Enrick! Eu sou a Seiva. Posso escrever documentos, organizar tarefas, marcar retornos e chamar outros agentes. Por onde começamos?`,
    40 * DIA,
  )
  m(dLia.id, eu, 'Deixe o Max no modo automático, ele está pedindo ok para tudo', 3 * HORA)
  {
    const mu = aplicaDemo(
      { tipo: 'alterar_agente', agenteId: max.id, dados: { autonomia: { modo: 'automatico' } } },
      { tipo: 'agente', id: seiva.id },
      null,
      'pedia ok para cada e-mail; o verificador barra o que fugir do pedido',
    )
    mu.criadoEm = t0 - 3 * HORA + MIN
    m(
      dLia.id,
      seiva,
      'Pronto: o Max agora está no modo automático. Se não gostar, dá para desfazer aqui mesmo.',
      3 * HORA - MIN,
      {
        partes: [
          passos(3 * HORA, 'Vi como o Max está (ver_agente)', 'Mudei a autonomia do Max'),
          {
            tipo: 'mudanca',
            titulo: 'autonomia de Max',
            antes: 'herda do workspace (Equilibrado)',
            depois: 'Automático',
            motivo: mu.motivo,
            mudancaId: mu.id,
          },
        ],
      },
    )
  }
  m(dLia.id, eu, 'O Rui está gastando muito com relatórios simples. O que dá para fazer?', 50 * MIN)
  {
    const pr: Proposta = {
      id: novoId('pr'),
      workspaceId: ws.id,
      agenteId: seiva.id,
      execucaoId: null,
      conversaId: dLia.id,
      titulo: 'Baixar o custo do Rui',
      porque:
        'O Rui roda no modelo maior para tudo. Os relatórios de custo são repetitivos: um modelo menor e uma rotina semanal no lugar de pedidos avulsos resolvem.',
      itens: [
        {
          tipo: 'alterar_agente',
          agenteId: rui.id,
          dados: { modelo: 'claude-haiku-5-5', esforco: 'baixo', limiteMensal: 40 },
        },
        {
          tipo: 'criar_rotina',
          agenteId: rui.id,
          dados: {
            nome: 'Custos da semana',
            quando: '0 9 * * 1',
            instrucao: 'Feche os custos da semana e poste o resumo em #geral.',
          },
        },
      ],
      estado: 'aberta',
      decididaPor: null,
      decididaEm: null,
      erro: null,
      criadoEm: t0 - 48 * MIN,
    }
    propostasDemo.unshift(pr)
    m(dLia.id, seiva, 'Montei uma proposta com duas mudanças. Nada muda até você aplicar.', 48 * MIN, {
      partes: [
        passos(50 * MIN, 'Vi o gasto do Rui no mês', 'Li as rotinas e o modelo dele'),
        { tipo: 'proposta', propostaId: pr.id },
      ],
    })
  }
  m(dLia.id, eu, 'Me lembre amanhã de revisar o contrato com o Caio', 26 * HORA)
  m(dLia.id, seiva, 'Combinado. Volto amanhã às 09:00.', 26 * HORA - MIN, {
    partes: [passos(26 * HORA, 'Marquei um retorno')],
  })
  const plano = criaEntrega(
    seiva,
    'plano-da-semana.md',
    'Plano da semana',
    documento('Plano da semana', 'Organize a semana do beta', seiva),
    null,
  )
  plano.criadoEm = t0 - 3 * HORA
  plano.fixada = true
  m(dLia.id, eu, 'Organize a semana do beta num plano', 3 * HORA + 2 * MIN)
  m(dLia.id, seiva, 'Pronto. O plano está aqui embaixo, com o que já mudou e os próximos passos.', 3 * HORA, {
    partes: [
      passos(
        3 * HORA,
        'Li as tarefas abertas',
        'Juntei as decisões de #produto',
        'Escrevi plano-da-semana.md',
      ),
      {
        tipo: 'entrega',
        entregaId: plano.id,
        titulo: plano.titulo,
        formato: 'md',
        resumo: 'Três frentes da semana e o que vem depois do beta.',
      },
    ],
  })
  const memoBeta = memorias.find((x) => x.texto.startsWith('O beta fecha'))
  m(dLia.id, eu, 'Lembre que o beta fecha na sexta e a prioridade é aprovação e celular', 2 * DIA + 5 * MIN)
  if (memoBeta)
    m(dLia.id, seiva, 'Anotado. Vou lembrar disso nas próximas conversas.', 2 * DIA, {
      partes: [
        passos(2 * DIA, 'Guardar na memória'),
        { tipo: 'memoria', memoriaId: memoBeta.id, texto: memoBeta.texto },
      ],
    })
  dLia.lidaEm = t0 - 3 * HORA - MIN

  const dTeo = direta(teo)
  m(dTeo.id, eu, 'Teo, implementa o arrastar e soltar no quadro de tarefas e roda os testes', 25 * MIN)
  disco(teo.id).set('broto-chat/README.md', '# broto.chat\n\nOnde seus agentes brotam.\n')
  disco(teo.id).set('broto-chat/package.json', '{\n  "name": "broto-chat",\n  "private": true\n}\n')
  disco(teo.id).set(
    'notas/arrastar-e-soltar.md',
    '# Arrastar e soltar\n\n- usar a API nativa de drag\n- coluna destaca ao passar por cima\n- teclado: setas movem o cartão\n',
  )
  disco(teo.id).set(
    'notas/decisoes.md',
    '# Decisões técnicas\n\n- SQLite local primeiro\n- SSE em vez de WebSocket\n',
  )

  const dAna = direta(ana)
  m(dAna.id, eu, 'Ana, puxa os preços atuais do Nimbo pela API pública deles', 12 * MIN)
  disco(ana.id).set('fontes.md', '# Fontes\n\n- nimbo.dev/precos\n- orbita.dev/docs\n- construct.computer\n')

  const dRui = direta(rui)
  m(dRui.id, rui, 'Ajustei minha rotina de custos para sexta às 17h, como você pediu.', 2 * DIA, {
    partes: [
      {
        tipo: 'mudanca',
        titulo: 'Rotina "Custos da semana"',
        antes: 'toda segunda às 09:00',
        depois: 'toda sexta às 17:00',
        motivo: 'Pedido do Enrick em #geral.',
      },
    ],
  })
  m(dRui.id, rui, '', 4 * DIA, {
    partes: [{ tipo: 'erro', texto: 'O Ollama não respondeu em 60 s. Ele está rodando em localhost:11434?' }],
  })
  dRui.lidaEm = t0

  const dBia = direta(bia)
  m(dBia.id, bia, 'Terminei a rodada de testes no celular: 2 problemas, os dois viraram tarefa.', 6 * HORA)
  dBia.lidaEm = t0 - 7 * HORA

  const dMax = direta(max)
  m(dMax.id, max, 'Oi! Sou o Max, de vendas. Preparo propostas e acompanho contatos.', 6 * DIA)
  dMax.lidaEm = t0

  for (const f of falasAntigasDoGeral<PessoaD | Agente>([marina, caio, seiva, rui, eu], DIA, HORA))
    m(geral.id, f.autor, f.texto, f.atras)

  for (const c of [geral, produto, lancamento]) c.lidaEm = t0 - 6 * HORA
  geral.lidaEm = t0 - 4 * HORA
  return { dAna, dBia, dLia, dMax, dTeo, plano }
}
