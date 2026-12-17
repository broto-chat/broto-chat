# 0171. Movimento por token

Data: 17/12/2026 · Estado: aceito

## Contexto

O app web anima com valores soltos: durações entre 0,12 s e 0,5 s e curvas escritas à mão em quatro arquivos de CSS, cada animação com o seu bloco de movimento reduzido (umas param, outras só ficam mais lentas). O modal, a faixa de atualização e as novidades aparecem e somem de uma vez, e nenhum componente anima ao sair. Duas animações diferentes tinham o mesmo nome (`balao-entra`), e a que carregava depois apagava a outra. Só o notch tem movimento pensado (ADR 0105), com molas próprias que nunca chegaram à web.

## Decisão

- **Durações e curvas são tokens** em `packages/tokens` (`duracoes`, `curvas`) e variáveis CSS (`--duracao-*`, `--curva-*`), com um teste que confere os dois lados:
  - rápido 120 ms (troca pequena, dica), normal 180 ms, lento 240 ms;
  - entra 240 ms e sai 160 ms: o que abre entra um pouco mais devagar do que sai;
  - espera 400 ms: o tempo antes de mostrar um "carregando", para não piscar em espera curta;
  - curvas `sai` (rápida no começo, assenta devagar, a padrão), `ida-e-volta`, e `mola` e `volta`, as mesmas do notch.
- **Hover troca de cor sem transição.** Transição fica para o que muda de lugar, de tamanho ou aparece.
- **Entrar desloca pouco:** `--desloca-entra` (6 px) e `--escala-entra` (0,96).
- **Movimento reduzido num lugar só:** dentro de `prefers-reduced-motion`, as durações viram 0,01 ms e o deslocamento e a escala somem. As animações seguem disparando `animationend`, então quem espera a saída para desmontar não precisa de caso especial.
- **Regra `movimento-so-por-token`** no `broto.json`: duração ou `cubic-bezier` solto no CSS do app web é recusado, com catraca para os casos antigos.

## Consequências

- Mudar o ritmo do app é mudar um token; movimento reduzido vale para toda animação que usa os tokens.
- Animação em loop (spinner, pulso do agente) tem duração própria e entra nos tokens quando for convertida.
- Os 93 casos antigos descem na catraca à medida que cada tela é mexida.
