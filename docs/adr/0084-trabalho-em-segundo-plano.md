# 0084. Trabalho em segundo plano do próprio agente

- Status: aceito
- Data: 2026-12-15

## Contexto

Uma execução segura o agente: enquanto ela roda, o que chega para ele espera a próxima. Num
pedido longo (investigar logs, montar um projeto, revisar um repositório inteiro) a pessoa fica
sem resposta para qualquer outra coisa até o fim, e o limite de 12 voltas corta o trabalho no
meio. Delegar a outro agente não serve quando o trabalho é do próprio agente.

## Decisão

1. **`trabalhar_em_segundo_plano({ titulo, pedido })`** (grupo `tarefas`, escrever, risco
   baixo) cria uma execução do mesmo agente, na mesma conversa e thread, marcada
   `segundo_plano` (coluna nova em `execucoes`). Ela vê a conversa como qualquer execução, vai
   até o fim sem pedir confirmação a cada passo e responde com o relatório, que aparece na
   conversa como a resposta dela.
2. **Não ocupa o agente.** `agentesOcupados` ignora execuções em segundo plano: a mensagem que
   chega no meio vira uma execução nova, e o agente responde enquanto o trabalho anda.
3. **Vai mais longe**: até 40 voltas (ou 3 vezes o limite configurado), em vez de 12.
4. **Limites**: até 3 trabalhos andando por agente; um trabalho em segundo plano não abre outro.
5. **`ver_trabalhos`** lista os recentes com estado e **`parar_trabalho`** para um pelo id.
6. O prompt diz, a quem tem `tarefas` para escrever: trabalho de mais que alguns passos vai
   para o segundo plano, com uma linha do que vai ser feito, e a vez termina ali.

## Consequências

- A conversa segue respondendo; o relatório chega sozinho, sem rotina nem conferência em loop.
- Duas execuções do mesmo agente podem usar a mesma máquina ao mesmo tempo (tela, navegador,
  pasta); é o mesmo agente, e as ferramentas já tratam a tela como de um dono só por vez.
- Mais voltas custam mais; o teto de 3 trabalhos e os freios de autonomia continuam valendo.
- Sem orientar o trabalho no meio por enquanto: para mudar o rumo, para e começa outro.
