# 0093. Escala para 50 agentes: capacidade, fila com prioridade, uma cópia por trabalho e painel

- Status: aceito
- Data: 2026-12-15
- Relacionados: 0017 (caixa de entrada do agente), 0084 (segundo plano), 0087 a 0092 (contrato)

## Contexto

O motor rodava no máximo 4 trabalhos ao mesmo tempo por servidor, na ordem em que chegavam. Com
50 agentes, 46 esperavam, e uma rotina noturna podia passar na frente de alguém esperando resposta
na conversa. Vários agentes no mesmo repositório também pisavam um no outro quando dividiam o clone,
e não havia um lugar para ver o time inteiro trabalhando.

## Decisão

1. **Capacidade por servidor**: `EXECUCOES_SIMULTANEAS` no config. Sem valor, sai da memória da
   máquina: 2 trabalhos por GB, de 4 a 50. Para 50 agentes ao mesmo tempo, uns 25 GB de memória ou o
   valor explícito.
2. **Fila com prioridade**: pedido numa conversa passa na frente; depois tarefa do quadro; depois
   rotina, gatilho e trabalho em segundo plano. Dentro de cada grupo, o mais antigo. Continua valendo
   um trabalho por agente de cada vez.
3. **Uma cópia por trabalho** (`preparar_copia`): um clone compartilhado em `compartilhada/repos`
   (feito uma vez, depois só atualizado) e, para cada trabalho, um `git worktree` num ramo novo em
   `trabalhos/`. `remover_copia` recusa apagar cópia com mudança sem commit ou commit sem push, a
   menos que o agente force. O prompt de quem roda comandos manda usar.
4. **Painel de operação** (Trabalho → Operação, `/trabalho/operacao` no mapa):
   - capacidade em uso, fila e quem espera;
   - o que ficou pronto e falhou em 24 horas, com o tempo médio;
   - cada agente com o trabalho atual e quantos esperam;
   - a fila na ordem em que vai rodar;
   - os contratos dos projetos em 30 dias: quantas verificações passaram e o que mais falha.

   Trabalho de conversa de que a pessoa não participa aparece sem o título.

## Consequências

- Mais trabalhos juntos pedem mais das contas de IA: os limites e o rodízio de contas (ADR 0028)
  passam a importar mais.
- O clone compartilhado guarda os worktrees de todos: apagar a pasta dele quebra as cópias abertas.
