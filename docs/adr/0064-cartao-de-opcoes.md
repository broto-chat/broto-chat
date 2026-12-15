# 0064. Cartão de opções no fim da resposta

- Status: aceito
- Data: 2026-12-14
- Relacionados: a ferramenta `perguntar` (pergunta no meio do trabalho, que espera a resposta)

## Contexto

Agentes muitas vezes terminam uma resposta com um menu em texto ("posso fazer de dois jeitos:
1. … 2. … qual prefere?"). A pessoa então escreve "a 2", ou uma frase que repete a opção. A
ferramenta `perguntar` já mostra botões, mas para o trabalho e espera, e a resposta fica no
pedido, fora da conversa. Isso serve para uma decisão no meio do trabalho, não para uma oferta
no fim de uma resposta.

## Decisão

1. **Nova ferramenta `oferecer_escolhas`** (`pergunta` e de 2 a 6 opções):
   - não espera: põe uma parte `escolhas` na resposta do agente, e o agente termina com uma linha
     curta, sem repetir as opções;
   - é uma por resposta, e as opções são curtas e não se repetem;
   - a descrição diz quando usar e manda usar `perguntar` para uma decisão no meio do trabalho.
2. **Um toque responde:** `POST /api/w/:ws/mensagens/:id/escolha` com o número da opção.
   - A escolha fica gravada no cartão: quem escolheu, qual opção e quando.
   - Em seguida vira mensagem da pessoa, pela mesma rota de quem escreve. As permissões são as
     mesmas (falar com o agente, escrever no canal), e o agente recebe como qualquer mensagem.
   - O texto da mensagem cita a pergunta e traz a opção (`> pergunta` e a opção). O agente lê a
     pergunta no próprio histórico, mesmo sem ver o cartão. No canal, a mensagem chama o agente
     com @.
   - Se a mensagem não sai, o cartão volta a ficar aberto.
3. **Uma vez só:** uma segunda resposta recebe 409. Num canal, quem responder primeiro decide, e
   o cartão mostra para todos o que foi escolhido e por quem.
4. **Na tela:**
   - as opções vêm numeradas, e as teclas 1 a 6 escolhem;
   - respondido, o cartão marca a opção escolhida, esmaece as outras e diz quem respondeu e quando.

## Consequências

- Um agente que ignora a ferramenta continua escrevendo a lista em texto. Nada impede.
- A escolha começa uma execução como uma mensagem digitada começaria.
- Não há "outra resposta" no cartão: para isso a pessoa escreve no campo de sempre.
