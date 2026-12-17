# 0139. As Reuniões seguem o Google Agenda de cada pessoa e avisam na hora, com o gravar a um toque

Data: 16/12/2026 · Estado: aceito (amplia o ADR 0138)

## Contexto

Com as reuniões transcritas (ADR 0138), faltava o que faz a pessoa lembrar de gravar: saber que a reunião começou. Ferramentas como o Granola seguem a agenda e oferecem gravar na hora, já com o nome da reunião e quem foi convidado. A maioria dos times usa o Google Agenda.

## Decisão

1. **Cada pessoa liga a própria agenda**, nas Reuniões, pela conta Google: OAuth com PKCE, só leitura dos eventos (`calendar.events.readonly`) e o e-mail. O `state` vale uma vez, por 10 minutos, e só volta pelo navegador que pediu (cookie preso a ele). A chave de renovar fica cifrada no cofre do workspace, com um nome por pessoa (`agenda-google:<pessoa>`), lido só por esse nome: agente nenhum chega nela. Desligar revoga no Google e apaga a chave.
2. **O app do Google é do servidor**: `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`, com a volta em `PUBLIC_URL/api/agenda/google/volta`. Sem eles, a agenda simplesmente não aparece.
3. **A tela mostra as próximas 24 horas**, com "Entrar e gravar" (abre a chamada e grava) ou "Gravar", e "Abrir" no que já tem reunião gravada. Os eventos ficam guardados por 2 minutos no servidor.
4. **Na hora, um aviso.** A cada 30 s o servidor olha as agendas ligadas e, de 1 minuto antes até 5 minutos depois do começo, avisa uma vez cada reunião de verdade: com hora, sem recusa e com link de chamada ou outra pessoa convidada. O aviso vai só para quem tem a agenda (SSE): no app, uma faixa no topo com "Entrar e gravar" e "Só gravar"; fora de foco, uma notificação do sistema.
5. **O gravar é sempre um toque da pessoa.** O navegador só libera o som da chamada com um gesto, então o broto não começa sozinho; e o som da chamada é pedido antes de tudo, inclusive antes de abrir a janela da chamada, que gastaria o gesto.
6. **A reunião gravada de um evento leva o título, o link e os participantes dele**, que entram no pedido do resumo.

## Consequências

- Cada servidor precisa do próprio app OAuth no Google Cloud. Enquanto o app não passa pela verificação do Google, a tela de consentimento avisa que o app não foi verificado e aceita até 100 pessoas de teste.
- Outlook e outras agendas ficam para depois; o evento já guarda o provedor.
- O aviso depende do app ou da aba abertos: sem o broto aberto, a reunião passa sem aviso.
- O notch do Mac ainda não mostra o aviso de reunião.
