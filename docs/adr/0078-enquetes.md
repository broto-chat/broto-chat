# 0078. Enquetes do agente

- Status: aceito
- Data: 2026-12-15
- Relacionados: 0064 (cartão de opções)

## Contexto

Num canal, o agente que precisa da decisão do grupo (a data da reunião, qual proposta seguir)
pergunta em texto, e as respostas se espalham pela conversa. Ninguém conta os votos, e o agente
não sabe quando parar de esperar. O cartão de opções (0064) é a escolha de uma pessoa só: a
primeira que toca decide.

## Decisão

1. **Nova ferramenta `abrir_enquete({ pergunta, opcoes, multipla, horas })`:**
   - de 2 a 8 opções, sem repetir, uma enquete por resposta;
   - prazo padrão de 24 h, no máximo 7 dias;
   - só numa conversa com pessoas: em rotina, a ferramenta diz ao agente para só fazer o trabalho;
   - a enquete vai na resposta do agente como a parte `enquete`, com os votos dentro.
2. **Quem vota:** cada pessoa participante da conversa, por `POST /mensagens/:id/voto` com a lista
   das opções escolhidas.
   - Votar de novo troca o voto, e a lista vazia tira o voto.
   - Sem `multipla`, vale uma opção só.
   - Quem não participa recebe 403, e uma enquete fechada recebe 409.
3. **Fecha quando todos votaram ou no prazo.** O servidor confere os prazos a cada minuto e na
   subida. Ao fechar, a enquete fica encerrada para todos, e o resultado (votos por opção e quem
   votou) vai ao agente como mensagem da caixa de entrada, uma vez só (`enquete:<id>`). Assim ele
   segue o trabalho com a decisão do grupo.
4. **Na tela:**
   - cada opção vem com uma barra do tamanho dos votos, a contagem e, ao passar o mouse, quem
     votou nela;
   - a opção que a pessoa marcou fica destacada;
   - o rodapé mostra quantos votos há e quando fecha;
   - encerrada, a enquete destaca a opção vencedora.

## Consequências

- Os votos ficam na própria mensagem: quem vê a conversa vê quem votou em quê. Não há voto
  secreto.
- Pessoas que entram na conversa depois de aberta a enquete também votam, e o "todos votaram"
  conta quem está na conversa na hora de cada voto.
