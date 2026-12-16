# 0121. O Início mostra o que pede você antes do trabalho em andamento

Data: 16/12/2026 · Estado: aceito

## Contexto

No primeiro uso real, com o time inteiro trabalhando, o Início tinha 20 linhas de "trabalhando agora" (execuções rodando, trabalhos em segundo plano e avisos de processo que terminou) antes da lista do que espera a pessoa. As perguntas dos agentes estavam lá, mas abaixo da dobra, e pareciam não aparecer. Além disso, um agente que perguntou de novo a mesma coisa deixava duas perguntas iguais esperando.

## Decisão

- "Trabalhando agora" mostra 3 trabalhos, os que estão rodando primeiro, e um "Mais N trabalhando, M na fila" que abre o resto.
- Na caixa, um agente que pergunta de novo na mesma conversa (e thread) substitui a pergunta anterior que ainda não teve resposta: espera só a mais nova.

## Consequências

- O que pede a pessoa cabe na primeira tela mesmo com o time inteiro trabalhando.
- A pergunta antiga continua na conversa, com as opções, para quem quiser responder lá.
