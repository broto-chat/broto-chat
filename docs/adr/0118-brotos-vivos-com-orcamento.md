# 0118. Brotos vivos com orçamento

Data: 16/12/2026 · Estado: aceito

## Contexto

Nos primeiros usos com o time inteiro trabalhando, a tela inicial tinha 64 `<broto-pet>`, 33 à vista, todos vivos, e a página caía para 9 quadros por segundo. O tempo não estava no JavaScript (1 ms por quadro), e sim na pintura:

- Um Broto animado obrigava a página a repintar todos os outros, com os filtros do SVG e o chapéu 3D de cada um. Mesmo com um só vivo, a página ficava em 26 quadros.
- Cada Broto vivo custa, por conta própria, 3 a 4 ms por quadro numa máquina ocupada pelos agentes.

## Decisão

- Cada `<broto-pet>` ganha camada própria (`will-change: transform`). Um Broto vivo repinta só a si mesmo.
- A página tem um orçamento de 6 Brotos vivos (`ui/orcamentoBroto.ts`). A ordem de prioridade é:
  1. o que a pessoa toca (interativo);
  2. o que está reagindo;
  3. o de quem está trabalhando;
  4. entre iguais, o maior.
- Fora da tela, o Broto não pede vez. Os que ficam de fora param numa pose.
- Uma reação que chega a um Broto parado dá a vez a ele por 3 segundos. A reação toca quando ele volta a se mexer.

## Consequências

- Medido na máquina de quem usa, com 13 agentes trabalhando:
  - todos parados e isolados: perto de 117 quadros por segundo;
  - com 4 vivos: 57;
  - com 8 vivos: 36.
- Numa lista longa, a maioria dos Brotos fica parada. Os que importam naquele momento continuam se mexendo.
- O chapéu 3D de cada Broto vivo ainda pesa. Desenhar os pequenos pelas fotos, que são mais leves, fica para o repositório do mascote.
