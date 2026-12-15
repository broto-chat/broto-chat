# 0086. A caixa de entrada própria e os pedidos que esperam você

- Status: aceito
- Data: 2026-12-15

## Contexto

A caixa de entrada morava dentro do Início e só trazia pedidos de ok, propostas, revisões,
menções, falhas, entregas e páginas da wiki. Três coisas ficavam de fora:

- **Perguntas com opções** e **enquetes** de agente esperavam a pessoa, mas só apareciam na
  conversa onde foram feitas.
- **Mensagens diretas** e **respostas nas threads** da pessoa não tinham lugar nenhum além da
  lista de conversas.
- Um agente parado esperando um ok mostrava o cadeado na lista, mas a conversa direta com ele
  não mostrava o pedido quando ele tinha sido feito num canal, numa thread ou numa rotina sem
  conversa. A pessoa abria o agente e não achava o que liberar.

## Decisão

1. **Página própria**, "Caixa" no trilho, em `/caixa`, com o contador do que espera você. O
   Início continua com o pedido rápido e quem está trabalhando.
2. **Esperando você fica sempre em cima**, com a ação ali mesmo: aprovar ou recusar, escolher a
   opção de uma pergunta, votar numa enquete, revisar. Entram:
   - pedidos de ok, propostas, revisões e problemas do servidor (como antes);
   - **perguntas com opções** sem escolha, de qualquer conversa da pessoa, enquanto nenhuma pessoa
     tiver escrito depois na mesma conversa e thread;
   - **enquetes abertas** em que a pessoa ainda não votou.
3. **O resto por dia** (hoje, ontem, nesta semana, antes), com o que ainda não foi visto marcado:
   menções nos canais, **mensagens diretas não lidas** (uma linha por conversa) e **respostas nas
   threads** em que a pessoa escreveu (uma linha por thread; quem a marcou fica só como menção).
   Cada linha diz quem, onde e quando. Filtros: Tudo, Esperando você, Menções, Diretas, Threads,
   Problemas.
4. **Na conversa direta com um agente**, os pedidos de ok dele de qualquer lugar aparecem no
   "Precisa de você" acima do campo, e as perguntas e enquetes dele de outro lugar aparecem com a
   resposta ali mesmo e o link para onde foram feitas.
5. O resumo de volta continua só com o trabalho: diretas e threads ficam fora dele.

## Consequências

- Quem vê um agente esperando acha o que liberar no próprio agente ou na Caixa, sem caçar a
  conversa.
- A caixa faz duas consultas a mais por carga (perguntas abertas e respostas em threads), com
  janela de 14 dias e limite de linhas.
- Pergunta respondida por escrito em vez de pelo cartão sai da caixa quando alguém escreve depois
  dela na mesma conversa, mesmo que não seja uma resposta direta.
