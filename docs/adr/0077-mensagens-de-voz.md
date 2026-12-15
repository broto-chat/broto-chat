# 0077. Mensagens de voz

- Status: aceito
- Data: 2026-12-15
- Relacionados: 0068 (anexos)

## Contexto

No celular e com as mãos ocupadas, falar é mais rápido que digitar. Os agentes leem texto, e o app
não tinha como gravar.

## Decisão

1. **A mensagem é o áudio, e o agente lê o que foi dito.**
   - O áudio vai como anexo (ADR 0068), marcado com `voz: { duracaoMs, transcrita }`.
   - O texto da mensagem é a transcrição. Assim menções, roteamento, busca e histórico funcionam
     como em qualquer mensagem.
   - Na conversa aparece um player, com "Mensagem de voz · 0:12" e o texto que foi dito.
2. **Transcrição no formato da OpenAI** (`/audio/transcriptions`), que é também o do Groq e dos
   servidores Whisper locais. O motor é escolhido assim:
   - o próprio da voz, se houver (`VOZ_URL`, `VOZ_API_KEY`, `VOZ_MODELO`, entre os segredos do
     workspace ou no ambiente);
   - senão, a conta compatível com OpenAI que o time já pôs: OpenAI (`whisper-1`) ou Groq
     (`whisper-large-v3-turbo`). OpenRouter não transcreve.

   Os nomes dos agentes e dos canais vão como dica, para o motor escrever certo.
3. **O servidor transcreve ao receber, antes de gravar a mensagem,** com prazo de 90 s. Sem motor,
   ou se ele falhar, a mensagem vai só com o áudio (`transcrita: false`). A linha do anexo então
   diz ao agente que não deu para ouvir e que peça por escrito. Nada do que foi dito se perde.
4. **Gravar no campo:**
   - com o campo vazio, o botão de enviar vira um microfone;
   - gravando, aparecem o ponto vermelho, o tempo e "Cancelar";
   - enviar sobe o áudio e manda;
   - o formato é Opus em WebM (Chrome, Firefox) ou MP4 (Safari), até 10 minutos;
   - menos de 0,7 s é descartado.

## Consequências

- Um `VOZ_URL` do workspace é chamado pelo servidor sem a proteção de rede dos agentes, como as
  chaves de provedor. Quem pode pôr esse endereço é quem cuida das chaves de IA.
- A transcrição deixa o envio mais lento, pelo tempo do motor. Transcrever enquanto a pessoa fala
  fica para depois.
