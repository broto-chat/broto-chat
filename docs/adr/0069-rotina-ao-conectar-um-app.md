# 0069. Uma rotina sugerida ao conectar um app

- Status: aceito
- Data: 2026-12-15

## Contexto

Quem conecta um app (Stripe, GitHub, um CRM) para por aí. É uma rotina que mostra o agente
trabalhando no que foi conectado sem ninguém pedir. Mas criar uma exige saber que Rotinas existe e
escolher agente, horário e texto, e quase ninguém chega lá.

## Decisão

1. **Uma rotina fixa por app**, numa tabela na web (`rotinaDoApp`). App sem rotina na tabela
   (Notion, Slack, servidor próprio) não mostra nada.

   | Apps | Rotina | Quando |
   |---|---|---|
   | GitHub | PRs esperando revisão | dias úteis, 9h |
   | Sentry | Erros novos | dias úteis, 9h e 15h |
   | Intercom | Clientes esperando resposta | dias úteis, 9h e 14h |
   | Linear, Asana, ClickUp, Monday, Atlassian | Tarefas atrasadas | dias úteis, 9h |
   | Stripe, PayPal, Square | Pagamentos que falharam | todo dia, 9h |
   | HubSpot, Pipedrive, Attio, Close | Leads novos | dias úteis, 9h |
   | Vercel, Netlify | Deploys que falharam | dias úteis, 9h |

   O texto de toda rotina termina com "Se não houver nada, não poste nada".
2. **Onde aparece, sem passo novo:**
   - abaixo de "Conta conectada", na volta do OAuth (`?conectado=<id>`);
   - na página da conexão.

   O cartão mostra o nome, quando roda, o texto, "Quem faz" e os botões "Criar rotina" e
   "Agora não".
3. **Quem faz:** só agentes com acesso ao app (`app:<id>` diferente de `nenhum`), com o principal
   por último. Sem nenhum, o cartão diz para dar acesso a um agente em vez de criar.
4. **Na conversa de quem criou com o agente,** porque o que o app mostra pode ser só daquela
   pessoa. Criada, a rotina roda a primeira vez na hora, e o cartão diz quando roda de novo.
5. **Some:**
   - quando a rotina é criada;
   - com "Agora não", lembrado neste navegador;
   - quando já existe uma rotina com o mesmo nome.

## Consequências

- Tudo roda por horário, nunca por evento do app: um evento por e-mail ou pagamento acordaria o
  agente a cada um.
- A tabela é fixa e em português. Um app novo no catálogo só ganha rotina quando entrar nela.
