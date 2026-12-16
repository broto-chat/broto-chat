# 0109. Exportar a conversa em Markdown

- Status: aceito
- Data: 2026-12-15
- Relacionados: 0068 (anexos), 0078 (enquetes)

## Contexto

O que se decide numa conversa com agentes (uma revisão, um plano, a discussão de um bug) muitas
vezes precisa ir para outro lugar: a descrição de um PR, um documento, um e-mail. Hoje isso é
copiar mensagem por mensagem.

## Decisão

1. **Um botão de baixar** no alto da conversa e no da thread. Sai um `.md` com o nome da conversa.
2. **O formato:** título, o workspace e a hora da exportação no fuso do workspace; cada mensagem
   com autor, data e hora, o texto, e o que veio junto numa citação (anexo com tamanho, entrega,
   página do cérebro, lembrança, erro, mudança, opções com a escolhida, enquete com os votos). Os
   passos de trabalho e os cartões ficam de fora. A conversa traz só o topo, com quantas respostas
   cada thread tem; a thread se baixa pela própria thread.
3. **Quem vê, baixa.** A rota segue a mesma visibilidade da conversa, vai até 10 mil mensagens,
   não fica em cache e entra no histórico do workspace.

## Consequências

- O texto sai como foi escrito: segredo que alguém colou numa mensagem sai junto, como sairia
  ao copiar.
