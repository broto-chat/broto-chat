# 0133. Ditado no campo e motor de voz escolhido, com modelo local no servidor

Data: 16/12/2026 · Estado: aceito (amplia o ADR 0077)

## Contexto

O ADR 0077 trouxe a mensagem de voz: o microfone só aparecia com o campo vazio, gravava e já enviava o áudio. Para escrever falando, a pessoa queria ver o texto no campo, corrigir e só então mandar, em qualquer conversa. A transcrição dependia de uma conta OpenAI ou Groq, ou de um servidor Whisper que o time subisse à parte. Modelos abertos como o Parakeet TDT v3 transcrevem português bem e rodam na CPU.

## Decisão

1. **O microfone dita no campo.** Fica sempre à vista, com ou sem texto. Gravando, mostra "Ouvindo" e o tempo; ao terminar, o texto entra onde estava o cursor e a pessoa revisa antes de enviar. Até 5 minutos por ditado. A mensagem de voz com o áudio passou para o menu +.
2. **O áudio do ditado vai em WAV mono de 16 kHz.** O navegador decodifica a própria gravação e reamostra (Web Audio). Cinco minutos cabem no limite de 10 MB de um pedido, e todo motor lê WAV.
3. **Um motor de voz por workspace,** em Ajustes › IA e uso › Voz, escolhido por quem cuida das chaves de IA:
   - **neste servidor, de graça:** Parakeet TDT v3 (25 línguas europeias, o padrão) ou Whisper Small (quase 100 línguas, mais lento);
   - **uma conta de IA que o time já pôs** (OpenAI ou compatível, menos o OpenRouter), com a chave dela;
   - **uma chave só da voz** (OpenAI, Groq ou um serviço compatível do time), cifrada no segredo `VOZ_API_KEY`;
   - **automático,** o de antes: segredos `VOZ_*` ou a conta OpenAI ou Groq.
4. **O modelo local roda no próprio servidor, com o sherpa-onnx.** Nada de dependência no `package.json`: na primeira vez o servidor baixa o binário nativo da plataforma (do npm, versão e sha512 fixos) e os arquivos do modelo (do Hugging Face, revisão e sha256 fixos) para a pasta de dados. Arquivo que não confere é apagado. Assim o mesmo caminho vale no Docker, no código e no executável compilado do app de computador, que não leva `node_modules`.
5. **O modelo carrega quando alguém dita e sai da memória após 10 minutos parado.** Carregar e transcrever são assíncronos e não seguram o servidor; uma transcrição por vez.
6. **A mensagem de voz aproveita o ditado.** A tela sobe o áudio e transcreve em paralelo, e manda o texto junto (`voz.transcricao`). Sem esse texto, o servidor tenta como antes; o modelo local só lê WAV, então nesse caso fica sem transcrição.

## Consequências

- O primeiro uso local baixa perto de 700 MB (Parakeet) ou 410 MB (Whisper Small) mais uns 40 MB do binário. Com o modelo carregado, o servidor usa perto de 1 GB a mais de memória.
- Plataformas sem binário do sherpa-onnx (FreeBSD, por exemplo) não oferecem o modo local.
- O ditado é por trecho, não ao vivo: o texto aparece quando a pessoa termina de falar. Na CPU de um Mac, 6 segundos de fala viram texto em uns 0,2 s.
- O app de celular nativo ainda não tem o microfone; fica para depois.
- Licenças: sherpa-onnx (Apache-2.0), Parakeet TDT v3 (CC-BY-4.0), Whisper (MIT). Nenhum vem no repositório; o servidor baixa na hora.
