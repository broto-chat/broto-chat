# 0138. Reuniões transcritas: o app ouve a chamada, a transcrição sai ao vivo e o resumo parte das notas da pessoa

Data: 16/12/2026 · Estado: aceito (usa o ADR 0134 e o 0137)

## Contexto

O time quer, dentro do broto, o que ferramentas como o Granola fazem: gravar a reunião sem robô na chamada, ver a transcrição enquanto acontece, escrever as próprias notas e, no fim, ter um resumo com decisões e próximos passos. O broto já tem o motor de voz por workspace (ADR 0134), o fatiador que corta a fala nas pausas (ADR 0137), um app de computador em Electron e a IA do workspace.

## Decisão

1. **Uma seção "Reuniões"**, por pessoa: cada reunião é só de quem gravou (lista, página, avisos em tempo real).
2. **Dois lados, duas fontes.** O microfone é a pessoa ("eu"); o som do sistema é o resto da chamada ("outros"). Cada fonte tem o próprio fatiador (pausa de 0,6 s, trecho de até 15 s) e manda os trechos em WAV de 16 kHz para `POST /reunioes/:id/trechos`, com a posição exata na gravação. O servidor transcreve com o motor de voz do workspace e guarda trecho por trecho, então a transcrição sobrevive a recarregar a página.
3. **O som da chamada vem sem robô.** No app de computador, o Electron entrega o áudio do sistema à página (`setDisplayMediaRequestHandler` com `loopback`; no Mac 14.2+, o tap do CoreAudio), sem escolher tela; o vídeo que o Chromium exige é descartado. No navegador, a pessoa compartilha a aba da chamada com o áudio. Sem o som da chamada, grava só o microfone e avisa.
4. **Eco descartado no servidor.** Sem fone, o microfone repete o alto-falante. Um trecho do microfone que cruza no tempo com um do sistema e repete a maior parte das palavras dele é eco: fica só o do sistema.
5. **A gravação vive fora das telas.** Dá para navegar pelo app sem parar; um lembrete leva de volta. Fechar a página pergunta antes. Trecho que falha tenta de novo; reunião de mais de 4 horas para sozinha.
6. **A página é uma folha, não um painel.** Gravando, a pessoa vê o título, quando foi, quem foi convidado e uma folha limpa para anotar; a transcrição fica escondida atrás de uma pílula embaixo (barrinhas que sobem com a voz, o tempo e o terminar) e abre num painel ao lado, em balões: a pessoa de um lado, a chamada do outro.
7. **No fim, "Notas da IA" e "Minhas notas".** Nas notas da IA, a linha que veio de uma nota da pessoa aparece em destaque e o que a IA completou fica mais suave; ao passar o mouse (ou focar), aparece a fala da transcrição que sustenta a linha. As duas coisas são calculadas na tela, por palavras em comum, sem pedir nada à IA.
8. **Modelos de notas** (geral, daily, 1:1, conversa com cliente, entrevista, planejamento) mudam as seções que a IA escreve; trocar o modelo escreve de novo.
9. **Pergunte.** Embaixo da reunião, uma barra de perguntas com sugestões (tarefas, e-mail de retorno, o que ficou em aberto) responde com as notas, o resumo e a transcrição; na lista, a mesma barra pergunta sobre as reuniões recentes, pelos resumos. As respostas ficam só na tela. As notas vão para uma conversa ou canal do broto pelo menu de enviar.
10. **O resumo parte das notas da pessoa.** Ao terminar, o agente principal do workspace recebe as notas, a transcrição (com hora e lado) e os participantes, e escreve em markdown: abertura, assuntos, decisões e próximos passos com responsável, mais um título sugerido, que só substitui o título automático. Sem IA (demonstração), as notas e as falas vão juntas, sem inventar decisões. O resumo pode ser editado e refeito.

## Consequências

- No Mac, o som do sistema pede as permissões de gravação de tela e de áudio do sistema, que só aparecem no app empacotado e assinado; em desenvolvimento, grava só o microfone.
- "Outros" é a chamada inteira: o resumo só dá nome a quem falou quando o contexto deixa claro. Separar cada participante fica para depois.
- A reunião passa pelo motor de voz do workspace: com o Parakeet local, nada sai do servidor; com uma API, cada trecho é um pedido pago.
- A agenda (Google) e o aviso na hora da reunião vêm num passo seguinte, ligando a reunião ao evento e aos participantes (o campo `evento` já existe).
