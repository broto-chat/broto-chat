# 0152. O ciclo da reunião: a chamada pelo app que usa o microfone, perguntar uma vez, e parar quando ela acaba

Data: 17/12/2026 · Estado: aceito

## Contexto

O notch convidava para gravar quando *o microfone* ficava em uso por 20 s, sem saber qual app o usava. O resultado:

- ditado, Siri e gravadores de tela viravam "parece uma chamada";
- dispensar silenciava todos os convites por 30 min;
- não havia como dizer "nunca por este app";
- a gravação só parava pela pessoa: uma chamada que acabou continuava gravando o silêncio;
- o lembrete da agenda chegava só 1 min antes, e um evento remarcado não avisava de novo.

## Decisão

1. **O ajudante do notch diz quais apps usam o microfone.**
   - No macOS 14 ou mais novo, ele lê os processos do CoreAudio com a entrada ligada e sobe até o `.app` mais de fora (o ajudante do Chrome conta como Chrome).
   - O próprio broto não entra na lista.
   - Enquanto o microfone está ligado, confere a lista a cada 2 s.
   - O protocolo do notch ganha `apps` em `microfone` (opcional; sem ela, vale o comportamento antigo).
2. **Convite:**
   - depois de 15 s com um app de chamada no microfone;
   - o título traz o nome do app ("Parece uma chamada no zoom.us"), ou o do evento da agenda que começa até 15 min antes ou depois ("Você está em Daily?");
   - por app, no máximo uma vez a cada 10 min;
   - ditado, assistentes, gravadores de tela e editores de áudio nunca contam (`NAO_SAO_CHAMADA`).
3. **"Não perguntar para este app"** no convite, pela saída nova `ignorar`. A lista fica na configuração do app, e Este computador mostra cada app com "Voltar a perguntar".
4. **Parar quando a chamada acaba:**
   - gravando, os apps de chamada no microfone são os da reunião;
   - se todos soltam o microfone e não voltam em 5 s (uma troca de fone dura menos que isso), o notch pergunta "A reunião acabou?", com "Continuar gravando" e "Terminar";
   - sem resposta, para sozinho em 30 s;
   - "Continuar gravando" não pergunta de novo naquela gravação;
   - sem o notch ou num macOS sem a lista de apps, nada para sozinho.
5. **O lembrete da agenda chega 5 min antes**, e a chave do "dispensado" é o evento com a hora: um evento remarcado avisa de novo.

## Consequências

- A pergunta "A reunião acabou?" só existe com o notch ligado. Sem ele, a gravação para pela pessoa, como antes.
- O protocolo do notch continua na versão 1: os campos novos são opcionais e o motivo `fim` é novo. Um app antigo com um ajudante novo ignora a lista.
