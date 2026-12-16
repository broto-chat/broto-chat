# 0130. Em tela sem notch, o Mac desenha um notch

Data: 16/12/2026 · Estado: aceito (corrige o ADR 0039)

## Contexto

O ADR 0039 pôs uma pílula no topo das telas sem notch (Mac sem notch e monitor externo). Com o notch em todas as telas (ADR 0126), a pílula ficou ao lado do notch de verdade, com outro jeito. A página do notch também desenhava a pílula sempre encostada no topo do painel, sem a folga que a conta pedia, e ela parecia colada na borda.

## Decisão

- **Em tela sem notch, o ajudante desenha um notch:** a largura padrão (184 pt), centrado, encostado no topo e da altura da barra de menu, com a mesma aba de cada lado do notch de verdade.
- A ilha tem o mesmo jeito nas duas telas: cantos de cima retos, orelhas que escorrem para a borda e cantos de baixo redondos. A pílula sai do Mac.
- No Windows nada muda: a ilha flutua abaixo do topo (ADR 0124).

## Consequências

- Uma conta só de posição para as telas do Mac; o notch medido e o desenhado entram no mesmo caminho.
- Em tela sem notch, a ilha cobre o meio da barra de menu, da altura dela, como o notch de verdade cobre.
