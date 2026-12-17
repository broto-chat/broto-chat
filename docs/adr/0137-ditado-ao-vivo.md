# 0137. Ditado ao vivo: a fala cortada nas pausas, o texto chegando enquanto se fala

Data: 16/12/2026 · Estado: aceito (amplia o ADR 0134)

## Contexto

O ADR 0134 trouxe o ditado por trecho: a pessoa falava, tocava em terminar e só então via o texto. Em fala longa, ficava sem saber se estava sendo entendida, e esperava a transcrição inteira no fim. Os modelos que usamos (Parakeet TDT v3, Whisper, as APIs compatíveis com OpenAI) transcrevem áudio pronto, não fluxo contínuo; modelos de fluxo em português são poucos e piores.

## Decisão

1. **O navegador corta a fala nas pausas.** O microfone fica aberto (Web Audio, com AudioWorklet e, sem ele, o processador antigo), o som é levado a 16 kHz e um fatiador decide por energia, contra o ruído de fundo que ele mesmo acompanha, onde há fala. Cada pausa de 0,7 s fecha um trecho; fala corrida passa de 20 s e é cortada no ponto mais quieto dos últimos 5 s. Silêncio sem fala não vira trecho.
2. **Cada trecho vai para a mesma rota do ditado** (`POST /voz/transcreve`, WAV mono de 16 kHz), um de cada vez e na ordem. O servidor não muda: o modo ao vivo é só a tela mandando pedaços menores.
3. **Texto provisório só com o modelo no próprio servidor.** Com motor local, o trecho em andamento é transcrito de novo a cada segundo enquanto cresce, e aparece no campo até o texto final dele chegar. Numa API, cada pedido custa, então o texto entra a cada pausa. A situação da voz (`GET /voz`) diz `local` para a tela saber.
4. **O texto aparece no campo enquanto a pessoa fala,** onde estava o cursor, e o campo fica só de leitura até acabar. Enter termina, Esc cancela e devolve o campo como estava. O tempo, o cancelar e o terminar ficam ao lado do campo.
5. **A mensagem de voz do menu + não muda:** grava o áudio inteiro, sobe e transcreve junto.

## Consequências

- Com o Parakeet na CPU de um Mac, a fala vira texto no campo com menos de um segundo de atraso; terminar é quase instantâneo, porque só falta o último trecho.
- O modelo vê um trecho por vez, sem o contexto dos anteriores. Na prática quase não muda, porque o corte cai nas pausas; nome próprio dito logo depois de um corte pode sair com outra grafia.
- O provisório local refaz o trecho aberto, então um trecho de 20 s pode ser transcrito umas 20 vezes; com o modelo a 20 vezes o tempo real, é menos de um segundo de CPU por vez, uma transcrição por vez no servidor.
- Ruído alto e constante que começa no meio do ditado demora a ser aprendido como fundo; até lá os trechos fecham pelo limite de 20 s, sem perder fala.
