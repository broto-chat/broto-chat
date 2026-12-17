# 0176. Zeladoria: o modelo vê se a tarefa foi substituída, e o time recebe o resumo da semana

- Status: aceito
- Data: 2026-12-17
- Relacionados: 0169 (zeladoria), 0173 (zeladoria limpa o espaço)

## Contexto

A zeladoria pergunta a uma pessoa o que fazer com uma tarefa parada ou esquecida (ADR 0169). Muitas
vezes a resposta está no próprio quadro: o trabalho mudou de rumo e continuou noutra tarefa, e a
antiga ficou para trás. A pessoa precisava descobrir isso sozinha antes de decidir. E o que a
zeladoria fazia durante a semana só aparecia para quem abria a tela Organização.

## Decisão

**Julgamento por modelo, só na hora de perguntar.** Quando a pergunta sobre uma tarefa parada ou
esquecida vai mesmo sair, a zeladoria faz uma chamada única ao modelo do zelador, sem ferramentas e
com esforço baixo. Ela manda:

- a tarefa parada (número, estado, título, começo da descrição e o último registro do diário);
- as outras tarefas do quadro criadas a partir do dia anterior a ela e mexidas no último mês, até 30.

O modelo responde em JSON se uma delas tomou o lugar da parada e por quê. A resposta só vale se o
número estiver entre as candidatas. Na dúvida, o pedido manda dizer que não.

Com um julgamento válido, a pergunta da pessoa ganha a frase "Parece que a #14 (título) tomou o lugar
dela: o porquê. Se for isso, descontinuar tira esta do quadro". **A decisão continua sendo da
pessoa**, com as mesmas três opções e aplicada em código (ADR 0169). O modelo só traz o contexto, e um
palpite errado não muda nada no quadro. Sem resposta válida, sem candidatas ou com o zelador no modo
de demonstração, a pergunta sai como antes. A chamada acontece uma vez por pergunta, nunca a cada
passada.

**Tarefa apagada.** O achado de uma tarefa que não existe mais é marcado como resolvido na passada
seguinte, em vez de esperar para sempre.

**Resumo da semana, sem modelo.** Uma semana depois do último resumo (ou de o zelador entrar no
time), o Zeca manda uma mensagem direta, escrita pelo código, para quem cuida dele. Ela traz:

- o que a zeladoria limpou sozinha (cópias, ramos, clones e o espaço deles, pastas de arquivados);
- as decisões do time (continuar, descontinuar, depois);
- quantos casos esperam decisão e quantos estão com os agentes.

Tudo sai da auditoria `zeladoria.*` e dos achados abertos. Semana sem nada limpo, decidido ou em
aberto não gera mensagem. O envio entra na auditoria (`zeladoria.resumo`), e é dele que conta a
semana seguinte, então reiniciar o servidor não repete o resumo.

## Consequências

- Quem decide sobre uma tarefa parada vê, na mesma pergunta, se o quadro já tem a substituta dela.
- O modelo roda uma vez por pergunta sobre tarefa, com um texto curto. O resto da zeladoria segue sem
  modelo.
- Quem cuida do time sabe, uma vez por semana, o que foi arrumado sem precisar abrir a tela.
