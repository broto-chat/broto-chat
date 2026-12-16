# 0120. A tarefa espera o próprio trabalho em segundo plano

Data: 16/12/2026 · Estado: aceito (ajusta o ADR 0084 e o laço de voltas da tarefa)

## Contexto

No primeiro uso real, 12 das 14 tarefas começadas foram para revisão em meia hora, sem nenhum item do plano feito e sem PR. O agente planejava e passava o trabalho longo para o segundo plano, como pede a ferramenta. Aí aconteciam três coisas:

- A sessão da tarefa terminava, e o laço chamava o agente de novo ("Continue do ponto em que parou").
- Ele respondia que o trabalho estava rodando, e o laço chamava de novo. Depois de 8 voltas, a tarefa ia para revisão.
- O trabalho em segundo plano nascia sem `tarefaId`. Por isso não andava o plano da tarefa, e o fim dele não voltava para ela.

## Decisão

- O trabalho em segundo plano criado numa sessão de tarefa leva o `tarefaId` dela.
  - Ele pode marcar os itens do plano.
  - Quando termina, a tarefa segue pelo caminho de sempre: continua, vai para a avaliação ou vai para revisão.
- No fim de uma sessão, se o agente tem um trabalho em segundo plano dessa tarefa na fila ou rodando, a tarefa fica em "fazendo" e espera. Não gasta volta nem chama o agente.

## Consequências

- Uma tarefa só vai para revisão quando o trabalho dela terminou, ou quando as voltas acabam de verdade.
- Quem olha o quadro vê "fazendo" enquanto o segundo plano roda, e não uma revisão sem nada para revisar.
