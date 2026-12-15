# 0095. Fluxos entre pessoas e agentes: quem acorda, até onde a cadeia vai, e o trabalho não para

- Status: aceito
- Data: 2026-12-15
- Relacionados: 0017 (caixa de entrada do agente), 0056 (agentes falam e perguntam), 0084 (segundo plano)

## Contexto

Num time de verdade (PM, três devs e QA, com #tarefas, #pr-review e #pr-producao), a conversa
travava o tempo todo:

- A Lia aprovava o PR e escrevia "@Rui, pode fazer o merge"; o Rui nunca ficava sabendo. A pessoa
  tinha de mandar "@Rui" de novo, e isso aconteceu várias vezes num dia.
- A pessoa escrevia "já passei a conta no cofre" no canal, e ninguém respondia até ela mandar "@Lia"
  numa segunda mensagem.
- O Max mandou 7 status quase iguais em 2 minutos ("A Tarefa #1 continua parada..."), um a cada
  evento que o acordava.
- "Volto a olhar daqui a duas horas", "sigo quando as checagens terminarem": o agente dizia e o
  trabalho parava ali.
- O trabalho que a Seiva repassava ao Max acontecia na conversa direta, longe do canal combinado.
- A Seiva pediu 7 oks seguidos para uma configuração só; a Lia, 3 para um teste.
- Uma resposta vazia virava uma bolha em branco.

As causas: só a ferramenta `falar` para outro canal acordava quem era marcado; a resposta final não
acordava ninguém. Quem era acordado por outro agente não podia acordar mais ninguém, o que matava a
cadeia PM, dev e QA. No canal, só @ chamava. Fora de rotina, o agente não tinha como ficar quieto.

## Decisão

1. **A resposta de um agente num canal acorda quem ela chama**: @Nome, ou o nome no começo
   ("Rui, ...") ou seguido de vírgula ou dois-pontos. Quem pediu o trabalho por delegação não é
   acordado de novo, porque a resposta já volta para ele.
2. **A cadeia tem limite de passos, não de um passo**: até 6 agentes seguidos sem uma pessoa no meio
   (a profundidade vai na chave do evento), e no máximo 8 chamadas entre os mesmos dois agentes em
   30 minutos. Passou disso, o broto registra e a cadeia para ali. Vale para a resposta e para `falar`.
3. **Mensagem da pessoa num canal sem @**:
   - o nome no começo ou seguido de vírgula chama o agente do canal;
   - sem nome, responde quem está na conversa: o último agente da thread; ou o último que falou no
     canal nas últimas 3 horas; ou, se o canal tem um agente só, ele;
   - o modo "nunca" de cada agente continua valendo.
4. **Fica quieto quando nada mudou**:
   - quando quem acordou o agente foi um colega ou o sistema (não uma pessoa nem uma delegação), o
     pedido diz isso e ele pode responder a marca de silêncio;
   - se ele for repetir quase o mesmo que disse ali há menos de 30 minutos, sem ninguém no meio, o
     broto não posta e registra `agente.calou`.
5. **Promessa vira retorno**: se a resposta promete voltar ("volto a olhar daqui a duas horas", "te
   conto quando ele responder", "sigo quando terminarem") e o trabalho não marcou retorno, vigia,
   rotina, processo ou trabalho em segundo plano, o broto marca um retorno único no tempo dito (30
   minutos por padrão), na mesma conversa.
6. **`chamar_agente` com `onde`**: o trabalho pedido pode acontecer num canal ("#tarefas"), à vista do
   time, em vez da conversa de quem pediu.
7. **Aprovar o resto deste trabalho**: no cartão de ok, ao lado de "Aprovar sempre", aprova este
   pedido e os próximos do mesmo trabalho que podem ser liberados e voltam atrás. Os que já esperam
   saem junto. Irreversível e pedido de pessoa continuam perguntando.
8. Resposta vazia e sem anexo não vira mensagem.

## Consequências

- Mais agentes acordam sozinhos: o teto de trabalhos por agente (freios) e o limite da cadeia
  seguram o excesso.
- Falar de alguém no meio da frase ("o Rui ainda não começou") não chama ninguém; chamar pede o
  nome no começo, com vírgula, ou o @.
