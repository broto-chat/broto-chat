# 0175. Voz falada e conversa por voz

Data: 17/12/2026 · Estado: aceito (amplia a ADR 0131)

## Contexto

O broto transforma fala em texto (ADR 0131, ditado ao vivo), mas nunca fala. Conversar por voz com um agente, de mãos livres, pede as duas pontas e um jeito de revezar a vez sem esperar a resposta inteira.

## Decisão

- **Voz falada neste servidor:** o Supertonic 3 (145 MB, 31 línguas, português incluído) roda no mesmo sherpa-onnx do ditado, baixado do mesmo jeito (revisão e hash fixos, nada no repositório nem na imagem). Sai da memória depois de 10 minutos parado.
- **Rota `POST /w/:ws/voz/fala`:** devolve WAV. O texto passa antes por uma limpeza: sem blocos de código, links, tabelas e marcadores. Até 1.200 caracteres por pedido, uma fala por vez no servidor (a fila é a mesma da transcrição). `rapido` usa menos passos, para a primeira frase sair logo.
- **As rotas de modelo local** saem do `app.ts` para `rotas/voz.ts`, que recebe o `VozLocal` pelo contexto.
- **Conversa por voz na tela, sem modelo de tempo real:**
  - O fim da vez é medido no navegador, pelo volume do microfone, com piso de ruído que se ajusta. A fala começa com 240 ms acima do piso e a vez acaba com 1,5 s de silêncio.
  - A gravação vira WAV e passa pelo motor de voz do workspace. O texto vai para a conversa como mensagem da pessoa.
  - A resposta do agente é cortada em frases. A primeira sai curta e rápida, e a próxima já é pedida enquanto a atual toca.
  - Falar por cima pausa a resposta.
  - Também dá para segurar a barra de espaço para falar.
- A barra da conversa por voz fica no topo da conversa, com um lugar só para sair.

## Consequências

- Uma frase curta leva perto de 1 a 2 s para começar a tocar com o modelo já carregado (medido num Mac com 8 núcleos ocupados). Num VPS pequeno, mais.
- Mais 145 MB no disco e uma fatia de memória enquanto a voz está em uso.
- Voz de tempo real em nuvem (fala para fala) fica para depois, como opção, sem tirar o modo local.
