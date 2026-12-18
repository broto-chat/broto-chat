import { aplicaModelo, HABILIDADES_PRONTAS, REGRAS_CEREBRO_PADRAO } from '@broto/tipos'
import { criaHabilidade, criaMemoria, criaPagina } from '../criadores'
import { DIA, eu, HORA, MIN, ws } from '../estado'
import type { semeiaTime } from './time'

export function semeiaConhecimento({
  ana,
  bia,
  operacoes,
  rui,
  seiva,
  setorProduto,
  t0,
  teo,
}: ReturnType<typeof semeiaTime>) {
  criaMemoria(seiva, 'Enrick prefere respostas curtas, em tópicos', 'pessoa', t0 - 30 * DIA)
  criaMemoria(seiva, 'O beta fecha na sexta; prioridade é aprovação e celular', 'agente', t0 - 2 * DIA)
  criaMemoria(seiva, 'Caio cuida do contrato com a Acme', 'agente', t0 - 26 * HORA)
  criaMemoria(teo, 'Nunca fazer push sem pedir', 'pessoa', t0 - 34 * DIA)
  criaMemoria(teo, 'Os testes rodam com bun test, na raiz do projeto', 'agente', t0 - 20 * DIA)
  criaMemoria(teo, 'Ouro é só para "precisa de você"; botão principal é neutro', 'agente', t0 - 3 * DIA)
  criaMemoria(ana, 'Sempre citar a fonte com link', 'pessoa', t0 - 29 * DIA)
  criaMemoria(ana, 'Separar fato de opinião em seções diferentes', 'agente', t0 - 12 * DIA)
  criaMemoria(rui, 'Custos em reais, com duas casas', 'pessoa', t0 - 19 * DIA)

  ws.ajustes.cerebro = {
    ...aplicaModelo(REGRAS_CEREBRO_PADRAO, 'desenvolvimento'),
    nuncaGuardar: ['salário'],
  }
  criaPagina(
    'Como o time trabalha',
    '# Como o time trabalha\n\nO **broto.chat** junta pessoas e agentes nas mesmas conversas.\n\n## Quem faz o quê\n\n- **Seiva** é o braço direito: organiza a semana e responde "o que há de novo"\n- **Teo** cuida do código e dos testes\n- **Ana** pesquisa e sempre cita a fonte\n- **Rui** acompanha custos e boletos\n- **Bia** testa no celular antes de cada entrega\n\n## Combinados\n\n- Pedidos que mexem fora do computador do agente pedem o seu ok\n- Toda entrega vai para a Biblioteca, com o arquivo e quem fez\n- Antes de perguntar, o agente lê esta wiki\n\nVeja também [[guia-de-estilo]] e [[deploy-do-beta]].',
    { tipo: 'pessoa', id: eu.id },
    {
      fixada: true,
      sempre: true,
      tipo: 'empresa',
      resumo: 'Quem faz o quê entre pessoas e agentes, e os combinados do time',
      tags: ['time'],
      criadoEm: t0 - 38 * DIA,
      atualizadoEm: t0 - 2 * DIA,
    },
  )
  criaPagina(
    'Guia de estilo',
    '# Guia de estilo\n\n> Escreva como quem fala com um colega, não como um manual.\n\n- Frases curtas. Resultado primeiro, detalhes depois.\n- Sem jargão quando a pessoa não programa.\n- Datas por extenso: _sexta, 12 de dezembro_.\n- Valores em reais, com duas casas.\n\n## Nas mensagens\n\n- Comece pelo que mudou\n- Use listas para três itens ou mais\n- Nunca diga "como uma IA"',
    { tipo: 'pessoa', id: 'p-marina' },
    {
      tipo: 'empresa',
      resumo: 'Frases curtas, resultado primeiro, sem jargão, valores em reais',
      tags: ['escrita'],
      criadoEm: t0 - 30 * DIA,
      atualizadoEm: t0 - 9 * DIA,
    },
  )
  criaPagina(
    'Deploy do beta',
    '# Deploy do beta\n\nO beta sai **às sextas**, depois que a Bia aprova o teste no celular.\n\n1. `bun test` na raiz, tudo verde\n2. `bun run build`\n3. Bia roda /teste-no-celular\n4. Teo publica e posta em #lancamento\n\nSe algo quebrar, volte a versão anterior e avise em #geral. Quem responde pelo beta: Enrick.',
    { tipo: 'agente', id: teo.id },
    {
      tipo: 'runbook',
      resumo: 'Sai às sextas, depois do teste no celular; volta a versão se quebrar',
      tags: ['deploy', 'beta'],
      setorId: setorProduto.id,
      editorTipo: 'pessoa',
      editorId: eu.id,
      criadoEm: t0 - 15 * DIA,
      atualizadoEm: t0 - 3 * HORA,
      proposta: {
        titulo: 'Deploy do beta',
        resumo: 'Sai às sextas, depois do teste no celular e do build verde no CI',
        corpo:
          '## Quando usar\n\nToda sexta, para publicar o beta.\n\n## Passo a passo\n\n1. `bun test` na raiz, tudo verde\n2. `bun run build`\n3. Esperar o CI ficar verde\n4. Bia roda /teste-no-celular\n5. Teo publica e posta em #lancamento\n\n## Como saber que deu certo\n\nA versão nova aparece em Ajustes › Sobre.\n\n## Se der errado\n\nVolte a versão anterior e avise em #geral.',
        motivo: 'Na última sexta o build passou local e quebrou no CI; vale esperar o CI.',
        agenteId: teo.id,
        em: t0 - 50 * MIN,
      },
    },
  )
  criaPagina(
    'Clientes',
    '# Clientes\n\n- **Estúdio Norte**: fala com a Seiva; prefere resumo às segundas\n- **Caio (contrato)**: retorno marcado; revisar cláusula de renovação\n- **Padaria Flor**: orçamento com o Rui, em reais\n\nAtualizada pela Seiva a partir das conversas. Detalhes de cada um em [[como-o-time-trabalha]].',
    { tipo: 'agente', id: seiva.id },
    {
      tipo: 'cliente',
      resumo: 'Estúdio Norte, Padaria Flor e o contrato do Caio: o que combinamos',
      tags: ['clientes'],
      criadoEm: t0 - 6 * DIA,
      atualizadoEm: t0 - 26 * HORA,
    },
  )
  criaPagina(
    'Ações de risco pedem ok',
    '## Regra\n\nTodo agente pede o ok de uma pessoa antes de mexer fora do próprio computador: mandar e-mail, publicar, pagar, apagar.\n\n## Por que existe\n\nUm agente pode entender errado. O ok custa segundos e evita o estrago.\n\n## Onde vale\n\nTodos os agentes e todas as conversas.\n\n## Se for quebrada\n\nAlgo sai em nome do time sem ninguém ver. Ver [[sqlite-local-primeiro]].',
    { tipo: 'pessoa', id: eu.id },
    {
      tipo: 'regra',
      resumo: 'Fora do computador do agente, só com o ok de uma pessoa',
      tags: ['aprovacao'],
      criadoEm: t0 - 33 * DIA,
      atualizadoEm: t0 - 10 * DIA,
    },
  )
  criaPagina(
    'SQLite local primeiro',
    '## Contexto\n\nQueríamos que o broto.chat rodasse num notebook sem instalar banco.\n\n## Decisão\n\nSQLite num arquivo só, no lugar do Postgres.\n\n## Alternativas\n\nPostgres no Docker: mais um passo para quem instala.\n\n## Consequências\n\nUm processo só; para vários servidores, voltar a pensar.',
    { tipo: 'pessoa', id: eu.id },
    {
      tipo: 'adr',
      resumo: 'Banco num arquivo só para instalar sem nada',
      tags: ['banco'],
      criadoEm: t0 - 36 * DIA,
      atualizadoEm: t0 - 36 * DIA,
    },
  )
  criaPagina(
    'Composer some atrás do teclado',
    '## Sintoma\n\nNo iPhone, com uma thread aberta, o campo de mensagem ficava atrás do teclado.\n\n## Causa raiz\n\nO rodapé não respeitava a área segura da tela.\n\n## Correção\n\n`padding-bottom: max(12px, env(safe-area-inset-bottom))`.\n\n## Como evitar\n\nTeste no celular antes de toda sexta, ver [[deploy-do-beta]].',
    { tipo: 'agente', id: bia.id },
    {
      tipo: 'bug',
      resumo: 'Área segura do iPhone escondia o campo com thread aberta',
      tags: ['celular'],
      setorId: setorProduto.id,
      criadoEm: t0 - 2 * DIA,
      atualizadoEm: t0 - 2 * DIA,
    },
  )
  criaPagina(
    'Testes do celular são manuais',
    '## Descrição\n\nO teste no celular depende da Bia rodar na mão.\n\n## Impacto\n\nToda sexta trava se ela estiver ocupada.\n\n## Sugestão\n\nAutomatizar com Playwright em 390 px.\n\n## Situação\n\nAberta.',
    { tipo: 'agente', id: teo.id },
    {
      tipo: 'divida',
      resumo: 'Sexta depende de teste manual; automatizar em 390 px',
      tags: ['testes'],
      criadoEm: t0 - 5 * DIA,
      atualizadoEm: t0 - 5 * DIA,
    },
  )
  criaPagina(
    'Anthropic',
    '## Para que serve\n\nO cérebro de quase todos os agentes.\n\n## Como liga\n\nChave em ANTHROPIC_API_KEY, guardada no cofre.\n\n## Mapeamento\n\nOpus para pesquisa, Sonnet para o dia a dia, Haiku para vendas.\n\n## Problemas conhecidos\n\nLimite de uso por minuto em horário de pico.',
    { tipo: 'pessoa', id: eu.id },
    {
      tipo: 'integracao',
      resumo: 'Cérebro dos agentes; chave no cofre; limite por minuto no pico',
      tags: ['ia'],
      criadoEm: t0 - 200 * DIA,
      atualizadoEm: t0 - 200 * DIA,
    },
  )
  criaPagina(
    'Entrega',
    '## Significado\n\nUm arquivo que um agente terminou e deixou na Biblioteca.\n\n## Exemplo\n\n"A Ana fez a entrega do radar de concorrentes."',
    { tipo: 'agente', id: seiva.id },
    {
      tipo: 'glossario',
      resumo: 'Arquivo pronto que um agente deixa na Biblioteca',
      criadoEm: t0 - 20 * DIA,
      atualizadoEm: t0 - 20 * DIA,
    },
  )
  criaPagina(
    'Teto de gasto por agente',
    '## Regra\n\nNenhum agente passa de US$ 30 por mês sem alguém aumentar o limite.\n\n## Por que existe\n\nEm novembro a Ana gastou o dobro numa pesquisa que entrou em laço.\n\n## Onde vale\n\nTodos os agentes com modelo pago.\n\n## Se for quebrada\n\nA conta do mês estoura sem ninguém perceber.',
    { tipo: 'agente', id: rui.id },
    {
      tipo: 'regra',
      estado: 'sugerida',
      resumo: 'Limite de US$ 30 por agente no mês',
      tags: ['custos'],
      setorId: operacoes.id,
      criadoEm: t0 - 40 * MIN,
      atualizadoEm: t0 - 40 * MIN,
    },
  )

  for (const [i, h] of HABILIDADES_PRONTAS.slice(0, 3).entries())
    criaHabilidade({ ...h, usos: [14, 6, 3][i] ?? 0, criadoEm: t0 - 40 * DIA })
  criaHabilidade({
    nome: 'custos-da-semana',
    titulo: 'Custos da semana',
    descricao: 'Ensinada ao Rui',
    instrucao:
      '1. Some o custo de IA por agente nos últimos 7 dias.\n2. Compare com a semana anterior.\n3. Escreva custos-semana.md com a tabela e onde economizar.\n4. Poste o resumo em #geral.',
    agenteId: rui.id,
    usos: 4,
    criadoEm: t0 - 18 * DIA,
  })
  criaHabilidade({
    nome: 'teste-no-celular',
    titulo: 'Teste no celular',
    descricao: 'Roteiro da Bia para cada tela nova',
    instrucao:
      '1. Abra a tela no iPhone e no Android.\n2. Teste teclado, rolagem e área segura.\n3. Abra uma tarefa por problema, com passos e print.',
    agenteId: bia.id,
    usos: 9,
    criadoEm: t0 - 9 * DIA,
  })
}
