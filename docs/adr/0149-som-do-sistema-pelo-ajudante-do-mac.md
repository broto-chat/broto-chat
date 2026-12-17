# 0149. O som do sistema das reuniões pelo ajudante do Mac, que se refaz sozinho

Data: 17/12/2026 · Estado: aceito

## Contexto

No app de Mac, o som dos outros na reunião vinha do Chromium, pelo `getDisplayMedia` com áudio de loopback. Ele já usa uma tap do CoreAudio, mas não diz nada do que acontece com ela. Numa gravação real, o som do computador parou aos 41 s, e o microfone continuou. Três coisas quebram uma tap:

- a saída de som muda (fone, AirPods);
- o fone Bluetooth troca de perfil, e o formato muda;
- o serviço de áudio do Mac reinicia.

O Chromium não avisa nenhum dos casos nem refaz a captura. Para piorar, sem permissão a faixa chega já encerrada e sem erro.

## Decisão

1. **Um ajudante novo em Swift, `broto-som`**, no mesmo pacote do notch (`apps/desktop/notch`). O app o liga quando uma reunião começa e o desliga quando ela termina. Os dois conversam por JSON em linhas pelo stdin/stdout. O ajudante não abre rede, não grava arquivo e leva o próprio Info.plist dentro do binário, com a frase da permissão.
2. **A captura:**
   - uma tap privada do CoreAudio (macOS 14.2 ou mais novo) de todo o Mac menos o próprio ajudante, mono, que não cala o som para a pessoa;
   - um dispositivo agregado privado que contém só a tap, sem a saída, então trocar de saída nunca tira um aparelho de baixo dele;
   - o áudio sai em 16 kHz mono, PCM de 16 bits, cada bloco com o ms em que começa.
3. **A captura é refeita:**
   - quando a saída padrão muda;
   - quando o formato da tap muda;
   - quando o serviço de áudio reinicia;
   - quando nada chega há 3 s **e** algum app está tocando som. Uma tap não entrega nada enquanto nada toca, então silêncio de verdade não conta como queda.

   Antes de reabrir, espera 250 ms para assentar. Se não abrir, tenta de novo a cada 1 s até a reunião acabar. A reunião nunca para por isso.
4. **A página põe o áudio no tempo da reunião.** Um buraco vira silêncio, até 10 min de uma vez, e os tempos da transcrição seguem certos. Enquanto a captura é refeita, a pílula mostra "voltando".
5. **A permissão "Áudio do sistema" aparece em Este computador**, lida do Mac de verdade:
   - Permitir liga a captura por um instante, que é o que faz o Mac perguntar, e abre o painel `Privacy_AudioCapture` se continuar negada;
   - sem permissão, o ajudante segue tentando, e a gravação volta a ouvir os outros assim que o Mac deixar.
6. **Com fone, o microfone abre sem o cancelamento de eco**, que só abafaria a voz da pessoa.
7. **Fora do Mac, com macOS antigo ou sem o ajudante, segue o caminho do navegador**, com o religar automático.

## Consequências

- O app de Mac leva dois binários Swift em `Resources`. O lançamento confere o `broto-som`: universal, com o runtime endurecido e com o Info.plist dentro.
- A permissão do áudio do sistema é pedida pelo ajudante, mas fica com o app que o liga.
