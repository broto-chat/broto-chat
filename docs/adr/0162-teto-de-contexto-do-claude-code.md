# 0162. Teto de contexto do Claude Code e o cache na conta de uso

Data: 17/12/2026 · Estado: aceito (continua o ADR 0160)

## Contexto

Cada vez de um agente no Claude Code é um `claude -p` novo, e o contexto cresce dentro da execução, a cada ferramenta chamada. Um trabalho em segundo plano roda até três horas (ADR 0122). Com um modelo de 1M, o Claude Code só compactava perto da janela inteira, e cada passo relia tudo até lá.

A conta de uso desse provedor também lia só `input_tokens`. Numa execução longa, quase toda a entrada vem do cache (`cache_read_input_tokens`, `cache_creation_input_tokens`), então o uso e o custo estimado do Claude Code saíam muito abaixo do real. O provedor da API já contava o cache.

## Decisão

- O Claude Code recebe `CLAUDE_CODE_AUTO_COMPACT_WINDOW=200000`: compacta ao chegar a 200K, qualquer que seja o modelo. Quem já define a variável no próprio ambiente fica com o seu valor.
- A entrada do Claude Code conta o cache como a da API: gravar vale 1,25× a entrada e ler vale 0,1×.

## Consequências

- Execuções longas ficam mais baratas e rápidas por passo; o começo de uma execução muito longa chega resumido, não palavra por palavra.
- O uso do Claude Code nas telas de custo sobe, porque passa a contar o que já era gasto. Comparar com antes desta versão engana.
- Um teto por agente, escolhido na tela, fica para quando alguém precisar de mais que 200K numa execução.
