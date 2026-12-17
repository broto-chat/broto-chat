# 0185. O favicon é o ícone do app, só a placa

Data: 17/12/2026 · Estado: aceito (muda parte do ADR 0125)

## Contexto

O ADR 0125 trocou o ícone dos apps pelo Broto espiando e deixou os ícones da versão web como estavam. O favicon (`apps/web/public/icones/broto.svg`) ainda era o Broto antigo: um ovo dourado sobre fundo transparente, ocupando menos da metade do quadro. Na aba do navegador, a 16 px, virava um ponto amarelo sem olhos, e não parecia o app.

## Decisão

- O favicon é o ícone do app (`apps/desktop/recursos/icone.svg`) recortado na placa: `viewBox` só da placa de 824, sem a margem da grade do macOS e sem a sombra. A placa enche a aba e o Broto, os olhos e o fundo escuro continuam legíveis a 16 e 32 px.
- Mudou o desenho do ícone do app, gere o favicon de novo pelo mesmo recorte.
- Os PNGs da versão instalável (192, 512, maskable e apple-touch) seguem como estão por enquanto.

## Consequências

- A aba do navegador mostra o mesmo ícone do Dock e da barra de tarefas.
- O favicon tem fundo próprio: em aba clara ou escura, aparece a placa escura.
- O SVG pesa cerca de 36 KB, por causa do contorno do Broto; o navegador guarda em cache.
