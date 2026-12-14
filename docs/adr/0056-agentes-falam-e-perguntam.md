# 0056. Agentes falam em canais e com pessoas, e perguntam com opções

- Status: aceito
- Data: 2026-12-14
- Relacionados: 0047 (autonomia), #364 e #365 (pergunta com opções)

## Contexto

Um agente só falava onde foi chamado: respondia na conversa da execução e pedia trabalho a colegas
com `chamar_agente` (que espera a resposta) ou `mandar_fazer`. Não tinha como avisar um canal, marcar
um colega numa conversa do time, mandar recado a uma pessoa, nem fazer uma pergunta fechada à pessoa
e seguir com a resposta. O cofre já pedia segredos por um cartão (`cofre_pedir`).

## Decisão

1. **`falar`** (grupo conversas, nível escrever): `para` é `#canal` ou o nome de uma pessoa do time.
   - Canal: só um canal em que o agente está; a mensagem sai no canal como do agente.
   - Pessoa: vai para a conversa direta dela com o agente (criada se não existir).
   - Na conversa da própria execução, a ferramenta recusa: ali é só responder.
   - No canal, `@Nome` acorda o colega com um evento `mensagem` (chave `fala:<mensagem>:<agente>`),
     que responde no canal.
   - **Sem pingue-pongue:** uma execução acordada por outro agente (`fala:`) não acorda mais ninguém.
     Ela pode falar, mas o @ não chama.
   - No máximo 5 falas por execução.
   - A conversa da execução ganha a parte `fala` ("Falou em #produto"), que leva até lá.
2. **`perguntar`** (pede pessoa, como `cofre_pedir`): pergunta com 2 a 5 opções e, por padrão,
   resposta livre. A execução espera. A pessoa toca uma opção ou escreve; o servidor guarda a resposta
   em `aprovacoes.resposta` (só enquanto pendente) e aprova; a ferramenta devolve "A pessoa respondeu:
   …". "Não responder" recusa, e o agente segue sem a resposta.
3. Com `outra: false`, o servidor só aceita uma das opções.

## Consequências

- Agentes combinam entre si em canais, à vista do time, sem laço infinito.
- Perguntas aparecem onde os pedidos de ok já aparecem (Conversa e Caixa). O notch ainda não
  responde: aprovar ali sem resposta é recusado pelo servidor, e a pessoa responde no app.
- Migração: `aprovacoes.resposta`.
