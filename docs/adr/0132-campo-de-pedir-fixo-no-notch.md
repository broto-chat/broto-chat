# 0132. O campo de pedir fica sempre embaixo do notch aberto

Data: 16/12/2026 · Estado: aceito (corrige o ADR 0049 no lugar do campo)

## Contexto

O campo para pedir algo à Seiva aparecia em dois lugares: no "Tudo em dia" da aba "pede você" e dentro do cartão da conversa. Pedidos de "Abrir no app" só saem da fila quando a pessoa os abre no app, então a fila quase nunca fica vazia e o campo da primeira aba quase nunca aparecia. Para pedir, a pessoa tinha de achar a aba da conversa.

## Decisão

- **Um campo só, embaixo das duas abas,** visível sempre que o notch está aberto. O aviso do cofre continua embaixo dele (ADR 0049).
- **O aberto tem a mesma altura nas duas abas:** a faixa, o cartão de 200 pt, o campo (70 pt) e a borda. É a altura que a conversa já tinha; a aba "pede você" cresce 70 pt e a troca de aba não muda mais o tamanho.
- No Windows, sem faixa em cima, as abas e o fechar ficam à esquerda do campo.

## Consequências

- Pedir à Seiva não depende mais de a fila estar vazia nem de trocar de aba.
- A conta de tamanho perde a aba: o ajudante em Swift e o do Windows deixam de saber qual aba está aberta para medir o notch.
