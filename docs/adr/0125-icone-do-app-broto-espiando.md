# 0125. O ícone dos apps é o Broto espiando; o Broto inteiro vira o logo

Data: 16/12/2026 · Estado: aceito (muda o ícone do #633)

## Contexto

O ícone dos apps era o Broto inteiro, centrado na placa. Lado a lado com os ícones de outros apps, ele parecia pequeno e genérico. O Broto espiando, maior, inclinado e saindo do pé da placa, é reconhecível já a 32 px.

## Decisão

- **Ícone dos apps** (celular, Mac, Windows e Linux): o mesmo Broto de vidro dourado de antes, a placa escura e o brilho, mas com o Broto inclinado 12° e cortado pela borda de baixo, os olhos à vista.
  - Mac: `apps/desktop/recursos/icone.svg` é a fonte do `icone.png` e do `broto.icns`, na grade do macOS (placa de 824 em 1024, com sombra).
  - Windows: `broto.ico` com a placa quase cheia, de 16 a 256 px.
  - iOS: `icone.png` quadrado e sem transparência; o sistema recorta os cantos.
  - Android: o ícone adaptável em duas camadas, `icone-fundo.png` (a placa) e `icone-frente.png` (o Broto, cortado na borda de baixo da área visível).
- **Abertura do celular:** o Broto inteiro, centrado (`abertura.png`), porque a tela de abertura mostra o desenho sem placa.
- **Logo do produto** (site e materiais): o Broto inteiro numa versão mais limpa, com fundo grafite neutro, uma luz só no alto e reflexos macios nos olhos. Os arquivos ficam com a marca, fora do app.
- Os ícones da versão web instalável (`apps/web/public/icones`) seguem como estão.

## Consequências

- O app se distingue melhor no Dock, na barra de tarefas e na tela inicial.
- Os arquivos gerados (PNG, ICNS, ICO) saem do SVG; mudou o desenho, gere de novo os quatro.
