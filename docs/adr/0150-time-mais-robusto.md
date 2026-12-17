# 0150. Time mais robusto: a PM move o quadro, conta reconectando não derruba ninguém, chamado vale sobre "sempre" e queda sem barulho

Data: 17/12/2026 · Estado: aceito

## Contexto

A segunda rodada do time do broto.chat no Mac (17/12/2026) mostrou quatro atritos:

- A PM fez a triagem em um minuto com `ver_quadro`, mas não conseguia mudar estado nem dono. Passou a lista para a pessoa mover à mão.
- A pessoa reconectou a conta do Claude bem quando a PM chamou 4 devs. A conta saiu e voltou em segundos, mas as 7 execuções daquele instante falharam com "conta desconectada", postaram 7 bolhas de erro no canal e os devs pararam.
- Uma mensagem que marcava só a PM e a Seiva acordou 13 agentes: no #tarefas, 12 estavam no modo "sempre", que respondia a qualquer mensagem.
- Cada queda do servidor (disco cheio) pôs "O motor foi reiniciado no meio deste trabalho" uma vez por agente em cada conversa, também nos trabalhos em segundo plano e nos retornos.

## Decisão

- **`mover_tarefa`** (tarefas em escrever): muda estado, dono e prioridade, ou arquiva (nada se apaga), sempre com um motivo, que vira comentário na tarefa. Segue a regra de quem vê o quê do quadro e não começa o trabalho de ninguém. O prompt manda usar em vez de pedir a uma pessoa.
- **Conta desconectada ou login vencido espera**: a execução volta à fila e confere a cada 2 minutos, por até meia hora, e retoma de onde parou. Quem pediu lê o aviso uma vez; retorno e colega esperam calados. Depois de meia hora sem conta, falha como antes.
- **Chamado vale sobre "sempre"**: com alguém chamado na mensagem (@Nome ou pelo nome), só os chamados respondem. "Sempre" vale para a mensagem que não chama ninguém. "Nunca" continua valendo sempre.
- **Queda do motor sem barulho**: a volta fica nos passos da execução. Na conversa, a linha aparece só quando uma pessoa pediu o trabalho (não retorno, não segundo plano, não colega) e só na primeira queda daquela execução.

## Consequências

- Quem colocou um agente em "sempre" para ele ouvir tudo deixa de vê-lo responder quando a mensagem chama outro. Para ele participar, é preciso chamá-lo também.
- Uma conta desconectada de verdade segura o trabalho por até meia hora antes de falhar; o aviso ao dono continua saindo uma vez.
- O PM agora move o quadro sozinho: arquivar uma tarefa por engano se desfaz pela tela, e o motivo fica no comentário.
