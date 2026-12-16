# 0126. O notch abre com uma pausa, segue o workspace do app e aparece em todas as telas

Data: 16/12/2026 · Estado: aceito (corrige os ADRs 0123 e 0124)

## Contexto

No primeiro uso em Mac, o notch saiu ruim de usar:

- Abria a cada passada do mouse. Com duas telas, uma em cima da outra, o mouse cruza o notch o tempo todo.
- Depois de aberto, às vezes não fechava mais, mesmo com o mouse longe. Ao abrir na conversa, o campo pegava o foco sozinho, e o foco no campo segurava o notch aberto. Esperar a resposta do braço direito também segurava.
- Trocar de workspace no app não trocava o notch: ele mostrava sempre o primeiro workspace com braço direito.
- Quando o provedor falhava (limite de uso, conta sem crédito), o notch ficava "pensando" por 3 minutos. A execução falhava e postava só o erro, sem texto, e o notch só aceitava resposta com texto.
- Só dava para ligar ou desligar o notch, e no Mac ele vinha ligado só em tela com notch.

## Decisão

- **Abrir pede uma pausa.** O mouse precisa ficar 0,3 s sobre a ilha para ela abrir. Sair antes cancela. Um clique na ilha fechada abre na hora.
- **Só o texto escrito segura o notch aberto.** Com o campo vazio, o mouse que sai recolhe em 0,6 s, mesmo com o campo em foco ou com a resposta a caminho. A resposta continua chegando e aparece na próxima vez que abrir. A página avisa quando o campo tem texto (`texto {tem}`) e não pega o foco sozinha ao abrir.
- **O notch mostra o workspace aberto no app.** O app segue o endereço da janela (`/w/<id>`) e avisa o assinante. O assinante mostra só esse workspace: braço direito, time, pedidos, execuções, avisos e conversa. Sem janela, mostra o primeiro workspace com braço direito. As conexões continuam abertas em todos, para a troca ser na hora. Se o braço direito muda, a conversa do notch começa de novo.
- **A falha chega na hora.** Se a execução da fala falha, o notch espera até 3 s pela mensagem com o motivo. Uma mensagem só com a parte de erro vira a resposta ("Não consegui responder: …"). Se o motivo não chega, ou se a execução foi parada, o notch mostra o erro de sempre e oferece o app.
- **Uma ilha por tela.** Por padrão, o notch aparece em todas as telas, no Mac e no Windows, com ou sem notch. Só a tela do mouse mostra o aberto. As outras ficam fechadas ou com o aviso, e só a tela aberta recebe o teclado.
- **Escolher as telas.** Nos ajustes, "Telas do notch" oferece "Todas" ou "Escolher", com uma chave por tela. O app guarda a escolha (`notchTelas`, número da tela no sistema) e a manda ao ajudante por uma mensagem nova da ponte, `telas {ids}` (null quer dizer todas). Uma escolha sem nenhuma tela ligada vale como todas. Desligar de vez continua no ajuste "Broto no notch".

## Consequências

- Passar o mouse por cima não abre mais o notch, e ele não fica preso aberto. O preço é 0,3 s a mais para abrir com o mouse.
- Com várias telas, há um painel por tela. Cada um tem a própria página, mas o estado é um só.
- Execuções, agentes e pedidos guardam o workspace de cada um. Um pedido de outro workspace não vira aviso no notch.
- O lado em Swift só compila e testa no CI do macOS.
