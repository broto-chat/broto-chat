# 0192. Tamanho do notch

Data: 18/12/2026 · Estado: aceito (segue as ADRs 0105, 0124 e 0130)

## Contexto

A ilha aberta do notch tinha largura fixa (660 pt no Mac, 660 px na janela do Windows). Quem lê muito no notch queria mais espaço, e em tela pequena a ilha cobria demais.

## Decisão

- **Tamanho do notch** em Ajustes › Este computador: Menor (90%), Padrão e Maior (115%). Muda só a largura da ilha aberta. Recolhida, aviso e altura ficam iguais, e a página do notch, que já se ajusta à área, só ganha ou perde espaço. Sem zoom, para as coordenadas da página e do ajudante continuarem as mesmas.
- **Protocolo v1:** `prefs` ganha `escala` opcional, entre 0,8 e 1,3; sem ela, vale 1. Os dois lados (Swift e TypeScript) leem os mesmos exemplos.
- O app manda o `prefs` junto com as telas: ao ligar o notch e a cada mudança.
- **Windows:** a janela transparente passa de 700 para 900 px de largura, para caber a ilha maior. Fora da ilha o clique continua atravessando.

## Consequências

- Uma escolha por computador (fica no config do app), não por pessoa.
- Para mudar a altura um dia, a página precisa saber da escala; por isso ela ficou de fora agora.
