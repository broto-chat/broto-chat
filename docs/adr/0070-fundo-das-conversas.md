# 0070. Fundo das conversas, escolha de cada pessoa

- Status: aceito
- Data: 2026-12-15

## Contexto

As pessoas passam o dia nas conversas e querem deixá-las com a cara delas, como em todo app de
chat. Hoje toda conversa é a mesma superfície lisa.

## Decisão

1. **De cada pessoa, neste navegador.** A escolha fica no `localStorage`, por workspace, como o
   tema. Ninguém mais vê. Há um fundo para todas as conversas e, se a pessoa quiser, um próprio por
   conversa, que vence. Voltar a escolha para "todas as conversas" tira o fundo próprio da
   conversa aberta.
2. **Cinco opções:**
   - nenhum (como era);
   - pontos (uma grade de pontos);
   - brotos (a flor do Broto repetida, quase apagada);
   - céu (degradê no alto e um pouco no pé);
   - cor (um tom chapado).
   Todos tomam a cor da conversa: a do agente numa conversa direta, a do workspace (o acento,
   ADR 0066) num canal.
3. **Legível:** cada fundo fica entre 6% e 22% da cor sobre a página, só atrás das mensagens. Com
   fundo, as bolhas ganham a sombra leve dos cartões.
4. **Onde escolher:** um botão de paleta ao lado da busca da conversa abre o painel com as cinco
   amostras, já na cor da conversa, e "Vale para: todas as conversas ou só esta".

## Consequências

- O fundo não vai para outro aparelho. Levá-lo junto exigiria guardar no servidor, o que fica
  para depois se pedirem.
- Não há foto de fundo: exigiria upload, guardar e servir o arquivo só para a dona.
