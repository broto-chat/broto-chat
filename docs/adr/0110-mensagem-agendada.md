# 0110. Mensagem agendada

- Status: aceito
- Data: 2026-12-15
- Relacionados: 0049 (conversa rápida), 0068 (anexos)

## Contexto

Muita coisa que a pessoa quer dizer ao time tem hora certa: o pedido para quando a conta de IA
voltar do limite, a tarefa para a manhã de segunda, o lembrete para o canal antes da reunião.
Sem agendar, ela precisa estar no computador na hora, ou criar uma rotina para algo que acontece
uma vez só.

## Decisão

1. **Enviar depois** no campo de mensagem (conversa e thread): um relógio ao lado de Enviar abre os
   horários prontos (daqui a 1 hora, amanhã às 9:00, segunda às 9:00) e um dia e hora à escolha.
   Entre 1 minuto e 1 ano à frente; até 100 pendentes por pessoa; só texto, sem anexo.
2. **No horário, sai como a pessoa.** O envio da rota virou `enviaMensagem`, usada pela rota e pelo
   relógio das agendadas: as mesmas conferências de permissão (canal, falar com o agente), as
   mesmas menções e o mesmo despertar de quem responde, com a pessoa e o cargo lidos do banco na
   hora, não os de quando ela agendou.
3. **Uma vez só.** A agendada troca de estado antes de enviar, numa troca condicional: com dois
   servidores, só um envia. Se não der (a pessoa saiu do workspace, perdeu a permissão, o canal foi
   arquivado), fica como falhou, com o motivo, e a conversa mostra isso no lugar da agendada.
4. **Só de quem escreveu.** A lista, o cancelar e os avisos em tempo real são só da pessoa.

## Consequências

- O relógio confere a cada 20 s: a mensagem sai até 20 s depois do horário.
- O texto fica guardado no banco até sair, como um rascunho no servidor.
