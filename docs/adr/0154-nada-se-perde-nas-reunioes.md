# 0154. Nada se perde nas reuniões: o áudio guardado antes de virar texto, os trechos guardados no aparelho e a reunião retomada

Data: 17/12/2026 · Estado: aceito

## Contexto

Um trecho de reunião existia só na memória da página até o servidor transcrevê-lo:

- se o motor de voz falhava 4 vezes, o trecho se perdia;
- se o app caía, a página recarregava ou a rede sumia, a fila em memória ia junto;
- uma reunião que ficou gravando (o app fechou no meio) só podia ser terminada, nunca retomada;
- sair do app ou o Mac dormir no meio da gravação não avisava nem encerrava nada.

## Decisão

1. **O servidor guarda o áudio de cada trecho antes de transcrever.** O arquivo vai para `DATA_DIR/reunioes/<id>/` e a linha para `reuniao_audios`.
   - Se o motor falhar, o trecho fica **pendente** e o servidor responde 202. Um trabalho tenta de novo a cada minuto, até `TENTATIVAS_DO_TRECHO` vezes.
   - Ao terminar, os pendentes daquela reunião têm uma última chance antes das notas.
   - O áudio fica `DIAS_DO_AUDIO_DA_REUNIAO` dias depois do fim, para dar para retranscrever, e sai junto quando a reunião é apagada.
2. **A página guarda no IndexedDB cada trecho cortado** (o WAV, quem falou, quando e de que reunião) e só o esquece quando o servidor o recebe.
   - Sem servidor agora, o trecho fica guardado. A casca manda o que ficou ao abrir e de novo a cada 2 minutos.
   - O servidor recusando de vez (reunião apagada ou terminada) também esquece o trecho.
3. **Uma reunião que ficou gravando pode ser retomada.** "Continuar gravando" volta a gravar na mesma reunião, com os tempos contando do começo de verdade. "Terminar e escrever as notas" manda antes o que ficou guardado no aparelho.
4. **No app:**
   - sair no meio de uma gravação pergunta antes; "Parar e sair" termina a reunião e espera até 15 s;
   - o Mac indo dormir termina a reunião limpa, e o que não chegou fica guardado no aparelho.

## Consequências

- O servidor passa a guardar o áudio das reuniões por 30 dias. Antes, só o texto ficava.
- Um trecho pode chegar ao texto minutos depois de falado, quando o motor de voz voltar. A transcrição ao vivo mostra quando ele chega.
