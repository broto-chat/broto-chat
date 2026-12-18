import type { Agente, Aprovacao, Tarefa } from '@broto/tipos'
import { criaEntrega, criaExecucao, criaRotina, criaTarefa, defineEstado } from '../criadores'
import {
  aprovacoes,
  continuacoes,
  DIA,
  espera,
  eu,
  eventos,
  filas,
  HORA,
  MIN,
  novoId,
  type PessoaD,
  tarefas,
  ws,
} from '../estado'
import { anda, salva, termina } from '../execucao'
import type { semeiaConversas } from './conversas'
import type { semeiaProduto } from './produto'
import type { semeiaTime } from './time'

export function semeiaTrabalho({
  ana,
  bia,
  caio,
  dAna,
  dBia,
  dLia,
  dMax,
  dTeo,
  geral,
  lancamento,
  m,
  marina,
  max,
  produto,
  rui,
  seiva,
  t0,
  teo,
}: ReturnType<typeof semeiaTime> & ReturnType<typeof semeiaConversas> & ReturnType<typeof semeiaProduto>) {
  const tf = (titulo: string, estado: Tarefa['estado'], a: Agente | null, atras: number, descricao = '') => {
    const t = criaTarefa({
      titulo,
      estado,
      agenteId: a?.id ?? null,
      descricao,
      criadoEm: t0 - atras,
      atualizadoEm: t0 - atras / 2,
    })
    return t
  }
  tf(
    'Escrever o convite do beta',
    'a_fazer',
    max,
    2 * DIA,
    'Tom direto, 3 parágrafos, com o link de cadastro.',
  )
  Object.assign(tarefas[tarefas.length - 1] as Tarefa, {
    prazo: new Date(t0 + 2 * DIA).setHours(0, 0, 0, 0),
    prioridade: 'alta',
    comentarios: [
      {
        id: 'cm1',
        autorTipo: 'pessoa',
        autorId: 'p-marina',
        texto: 'Use o tom da página de cadastro.',
        em: t0 - DIA,
      },
    ],
  })
  tf('Revisar textos das telas vazias', 'a_fazer', null, DIA)
  tf(
    'Botão de enviar some atrás do teclado no iPhone',
    'feita',
    teo,
    7 * HORA,
    'Passos: abrir conversa no iPhone 15, tocar no composer, o botão some.',
  )
  const quadro = tf(
    'Arrastar e soltar no quadro de tarefas',
    'fazendo',
    teo,
    30 * MIN,
    'Com teclado também. Rodar os testes antes de mandar.',
  )
  Object.assign(quadro, {
    voltas: 2,
    plano: [
      {
        id: '1',
        texto: 'Ler como o quadro guarda a ordem',
        feito: true,
        verificacao: 'li o código e os 4 testes do quadro',
      },
      {
        id: '2',
        texto: 'Arrastar com o mouse entre colunas',
        feito: true,
        verificacao: 'arrastei 5 cartões; a ordem volta igual depois de recarregar',
      },
      { id: '3', texto: 'Mover com o teclado (espaço e setas)', feito: false, verificacao: '' },
      { id: '4', texto: 'Rodar os testes e abrir o PR', feito: false, verificacao: '' },
    ],
    progresso: [
      { em: t0 - 40 * MIN, texto: 'Ordem salva por posição; li os testes do quadro.' },
      { em: t0 - 12 * MIN, texto: 'Arrastar com mouse pronto e conferido. Falta teclado e testes.' },
    ],
  })
  tf('Comparar preços dos concorrentes', 'fazendo', ana, 15 * MIN)
  tf('Relatório de custos de outubro', 'revisao', rui, 3 * DIA)
  tf('Testar a tela de rotinas no celular', 'a_fazer', bia, 5 * HORA)
  tf('Ata da reunião de produto', 'feita', seiva, 5 * HORA)
  const planoBeta = tf('Plano da semana do beta', 'revisao', seiva, 3 * HORA)
  Object.assign(planoBeta, {
    provas: [
      {
        id: 'pv-1',
        tipo: 'estados',
        titulo: 'Como o plano anda, do ponto de vista de quem usa',
        texto:
          'Rascunho -> Em revisão: Seiva entrega\nEm revisão -> Aprovado: você aprova\nEm revisão -> Rascunho: você pede ajuste',
        em: t0 - 2 * HORA,
      },
      {
        id: 'pv-2',
        tipo: 'saida',
        titulo: 'O contrato do projeto passou',
        texto: 'plano-beta · 4c1e9a2\n12 regras em dia\npassou  lint\npassou  testes',
        em: t0 - 2 * HORA,
      },
    ],
  })

  const rt = (
    a: Agente,
    nome: string,
    quando: string,
    instrucao: string,
    conversaId: string | null,
    ultima?: number,
  ) => {
    const r = criaRotina({ agenteId: a.id, nome, quando, instrucao, conversaId, criadoEm: t0 - 20 * DIA })
    if (ultima) Object.assign(r, { ultimaEm: t0 - ultima, ultimoEstado: 'pronta' })
    return r
  }
  rt(
    seiva,
    'Resumo da manhã',
    '30 8 * * 1-5',
    'Resuma o que andou desde ontem e o que precisa de mim hoje.',
    dLia.id,
    11 * HORA,
  )
  rt(
    rui,
    'Custos da semana',
    '0 17 * * 5',
    'Some o custo de IA por agente e poste em #geral.',
    geral.id,
    DIA + 5 * HORA,
  )
  rt(
    bia,
    'Teste noturno do celular',
    '0 22 * * *',
    'Abra as telas principais no celular e registre o que quebrou.',
    dBia.id,
    20 * HORA,
  )
  rt(ana, 'Radar de concorrentes', '0 10 * * 1', 'Veja novidades de Nimbo, Orbita e Construct.', produto.id)
  const desligada = rt(
    max,
    'Follow-up de contatos',
    '0 14 * * 2,4',
    'Lembre dos contatos sem resposta há 3 dias.',
    dMax.id,
  )
  desligada.ativa = false
  desligada.proximaEm = null
  criaRotina({
    agenteId: max.id,
    nome: 'Novo contato no site',
    quando: 'webhook',
    gatilho: 'webhook',
    token: 'k3J9qPz2vX8mR4tL6wYc1nB5',
    proximaEm: null,
    instrucao: 'Leia o contato que chegou do formulário do site e prepare uma resposta.',
    conversaId: lancamento.id,
    ultimaEm: t0 - 5 * HORA,
    ultimoEstado: 'pronta',
  })
  criaRotina({
    agenteId: seiva.id,
    nome: 'Retorno: conferir se o Caio respondeu sobre o contrato',
    quando: 'uma vez',
    instrucao: 'Confira se o Caio respondeu sobre o contrato',
    conversaId: dLia.id,
    proximaEm: t0 + 3 * MIN,
  })

  const eTeo = criaExecucao({
    agenteId: teo.id,
    pedido: 'Implementa o arrastar e soltar no quadro de tarefas e roda os testes',
    titulo: 'Arrastar e soltar no quadro',
    conversaId: dTeo.id,
    tarefaId: quadro.id,
    criadoEm: t0 - 24 * MIN,
  })
  eTeo.estado = 'rodando'
  eTeo.passos = [
    { texto: 'Li Trabalho.tsx e o estilo do quadro', estado: 'feito', em: t0 - 23 * MIN },
    { texto: 'Escrevi o arrastar com a API nativa', estado: 'feito', em: t0 - 15 * MIN },
    { texto: 'Adicionei o teclado: setas movem o cartão', estado: 'rodando', em: t0 - 4 * MIN },
  ]
  teo.estado = 'trabalhando'
  teo.atividade = 'Adicionei o teclado: setas movem o cartão'
  teo.estadoDesde = t0 - 24 * MIN

  const eAna = criaExecucao({
    agenteId: ana.id,
    pedido: 'Puxa os preços atuais do Nimbo pela API pública deles',
    titulo: 'Preços do Nimbo',
    conversaId: dAna.id,
    criadoEm: t0 - 11 * MIN,
  })
  eAna.estado = 'esperando'
  eAna.passos = [
    { texto: 'Achei a documentação da API', estado: 'feito', em: t0 - 11 * MIN },
    { texto: 'Chamar api.nimbo.dev/v1/planos', estado: 'esperando', em: t0 - 10 * MIN },
  ]
  const apAna: Aprovacao = {
    id: novoId('ap'),
    workspaceId: ws.id,
    execucaoId: eAna.id,
    agenteId: ana.id,
    conversaId: dAna.id,
    ferramenta: 'chamar_api',
    argumentos: { url: 'https://api.nimbo.dev/v1/planos', metodo: 'GET' },
    titulo: 'Chamar api.nimbo.dev/v1/planos',
    resumo: 'GET https://api.nimbo.dev/v1/planos\nsem corpo, sem credenciais',
    risco: 'medio',
    motivo: 'Modo cuidadoso de Ana (muda algo)',
    liberavel: true,
    estado: 'pendente',
    decididaPor: null,
    decididaEm: null,
    criadoEm: t0 - 10 * MIN,
  }
  aprovacoes.push(apAna)
  m(dAna.id, ana, 'Achei a API pública. Vou chamar um endereço de fora, então preciso do seu ok.', 10 * MIN, {
    partes: [{ tipo: 'aprovacao', aprovacaoId: apAna.id }],
  }).execucaoId = eAna.id
  ana.estado = 'esperando'
  ana.atividade = apAna.titulo
  ana.estadoDesde = t0 - 10 * MIN

  const ev = (tipo: string, resumo: string, atras: number, ator: PessoaD | Agente) =>
    eventos.push({
      id: novoId('ev'),
      workspaceId: ws.id,
      tipo,
      atorTipo: 'workspaceId' in ator ? 'agente' : 'pessoa',
      atorId: ator.id,
      iniciador: 'workspaceId' in ator ? 'nao_registrado' : 'pessoa',
      iniciadorId: 'workspaceId' in ator ? null : ator.id,
      resumo,
      dados: {},
      criadoEm: t0 - atras,
    })
  ev('aprovacao.pedida', 'Pediu: Chamar api.nimbo.dev/v1/planos', 10 * MIN, ana)
  ev('tarefa.movida', 'Moveu #4 para Fazendo', 24 * MIN, teo)
  ev('agente.alterado', 'Mudou acessos de Teo', 2 * HORA, eu)
  ev('aprovacao.aprovada', 'Aprovou: Rodar bun test', 7 * HORA, marina)
  ev('entrega.criada', 'Entregou Custos de IA da semana', DIA + 5 * HORA, rui)
  ev('rotina.alterada', 'Mudou o horário de Custos da semana', 2 * DIA, rui)
  ev('aprovacao.recusada', 'Recusou: Apagar pasta dist/', 3 * DIA, eu)
  ev('agente.criado', 'Criou o agente Max', 6 * DIA, eu)
  ev('agente.criado', 'Criou a agente Bia', 10 * DIA, marina)
  ev('pessoa.entrou', 'Caio Lima entrou no workspace', 12 * DIA, caio)
  ev('segredo.salvo', 'Salvou ANTHROPIC_API_KEY', 39 * DIA, eu)
  ev('workspace.criado', 'Criou o workspace Time Broto', 40 * DIA, eu)
  eventos.sort((a, b) => b.criadoEm - a.criadoEm)

  setTimeout(async () => {
    const ok = await anda(eTeo, teo, ['Rodei os testes do quadro', 'Conferi no celular'])
    if (!ok) return
    const conteudo =
      '# Arrastar e soltar\n\nTeo · hoje\n\n- Cartões arrastam entre colunas com a API nativa\n- Setas movem o cartão com o teclado\n- A coluna destaca ao passar por cima\n\nTestes: 36 passaram, 0 falharam.\n'
    const en = criaEntrega(teo, 'notas/entrega-arrastar.md', 'Arrastar e soltar no quadro', conteudo, eTeo.id)
    termina(
      eTeo,
      teo,
      'Pronto: o quadro aceita arrastar e soltar, com teclado também. Os 36 testes passaram. Deixei a tarefa em revisão.',
      [
        {
          tipo: 'entrega',
          entregaId: en.id,
          titulo: en.titulo,
          formato: 'md',
          resumo: 'O que mudou no quadro e o resultado dos testes.',
        },
      ],
    )
  }, 9000)
  filas.set(teo.id, espera(16_000))
  filas.set(
    ana.id,
    new Promise<void>((fim) => {
      continuacoes.set(eAna.id, async () => {
        continuacoes.delete(eAna.id)
        const aprovada = apAna.estado === 'aprovada'
        salva(eAna, {
          estado: 'rodando',
          passos: eAna.passos.map((p) =>
            p.estado === 'esperando' ? { ...p, estado: aprovada ? 'feito' : 'falhou' } : p,
          ),
        })
        defineEstado(ana, 'trabalhando', aprovada ? 'Lendo a resposta da API' : 'Procurando outro caminho')
        await espera(1600)
        termina(
          eAna,
          ana,
          aprovada
            ? 'A API respondeu. Planos atuais do Nimbo:\n\n- **Grátis**: 1 agente, 100 execuções/mês\n- **Time**: R$ 49 por pessoa, agentes ilimitados\n- **Empresa**: sob consulta, com SSO\n\nQuer que eu compare com o nosso plano no documento de preços?'
            : 'Tudo bem, não chamei a API. Posso ler a página de preços pública no lugar, se preferir.',
          [],
        )
        fim()
      })
    }),
  )
}
