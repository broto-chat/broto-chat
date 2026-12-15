# 0096. Cofre na tela e uma ponte que espera a pessoa

- Status: aceito
- Data: 2026-12-15
- Relacionados: 0059 (ajuda na tela), 0085 (comandos pelo broto), 0095 (fluxos entre pessoas e agentes)

## Contexto

A QA do time precisava entrar no homolog. A pessoa pôs o login no cofre e liberou o item para ela.
Mesmo assim a agente não conseguia digitar a senha:

- `cofre_digitar` era uma ferramenta de escrita no cofre, e o acesso padrão ao cofre é leitura. Ela
  via o item, podia pedir um login, mas não tinha como usá-lo.
- Ela pediu ajuda na tela. O pedido "expirou depois de 5 minutos", mas a pessoa aprovou logo
  depois, e a aprovação se perdeu: ninguém acordou a agente.

Os 5 minutos não vêm do broto, que espera até 30. Vêm do cliente HTTP do Claude Code: uma resposta
sem cabeçalho por 5 minutos é cortada, e proxies costumam cortar antes.

## Decisão

1. **Digitar o que recebeu é leitura.** `cofre_digitar` passa ao nível de leitura do cofre. O item
   já é liberado agente por agente e o valor nunca chega ao modelo; o acesso de escrita fica para
   usar chaves em comandos. A ação segue com risco médio, então a política de autonomia decide se
   pede o ok.
2. **Direto no campo.** `cofre_digitar` aceita `campo_da_pagina` (rótulo, placeholder ou seletor) e
   `enviar`: preenche no navegador sem depender do cursor. O texto da página que volta ao agente
   troca o valor por `••••`, e o rótulo de um campo de senha nunca usa o valor dele.
3. **A ponte responde em fluxo.** Uma chamada de ferramenta pela ponte do MCP, quando o cliente
   aceita `text/event-stream`, recebe o cabeçalho na hora e um comentário de ping a cada 20 s até a
   resposta, que sai como uma mensagem do fluxo. A espera de até 30 minutos por uma pessoa deixa de
   cair em 5.
4. **Decisão tardia acorda o agente.** Se a pessoa aprova ou recusa depois que o trabalho já
   terminou, o agente é acordado na mesma conversa com o que ela decidiu e o recado, para retomar de
   onde parou. Conta como pedido de pessoa: ele não fica em silêncio.

## Consequências

- O agente com o cofre em leitura e o item liberado entra sozinho em sites de homologação, com o ok
  da pessoa quando a política pede.
- Nenhuma decisão de pessoa se perde: ou a chamada ainda espera, ou o agente acorda.
- Clientes que não aceitam fluxo continuam recebendo JSON, como antes.
