# 0188. Claude Code só com o que é do broto

Data: 17/12/2026 · Estado: aceito (segue as ADRs 0025, 0100 e 0162; registra o `--strict-mcp-config` do PR #815)

## Contexto

Medimos o uso real das execuções pelos registros do próprio Claude Code (o `usage` de cada chamada e a forma do pedido). A primeira chamada de uma execução simples já começava com 106 mil tokens de contexto na mediana, e numa das contas com 774 mil. Um "oi" custava perto de 100 mil tokens de entrada.

A causa: o `claude -p` carrega tudo que a conta de quem fez o login tem. Os conectores do claude.ai, os plugins e as habilidades vinham inteiros em cada chamada. Numa conta, eram 732 ferramentas (1,8 MB de definições), 563 delas de um único conector, mais 15 mil tokens de lista de habilidades e 9 mil de instruções de MCP. As 71 ferramentas do broto somavam uns 12 mil tokens. Com `ENABLE_TOOL_SEARCH=false` (ADR 0100), nada disso ficava adiado. A estimativa daquela decisão ("algumas centenas de tokens") valia só para as ferramentas do broto.

Isso esgota o limite de 5 horas das assinaturas em poucas tarefas, e cada chamada fica mais lenta.

## Decisão

- O Claude Code roda com `--strict-mcp-config`: só o MCP do broto, passado por `--mcp-config`, entra. Os conectores da conta, os MCP de plugins e os de configuração local ficam de fora.
- O Claude Code roda com `--disable-slash-commands`: as habilidades e os comandos da conta ficam de fora. As habilidades do time seguem pelo broto (`usar_habilidade`).
- `ENABLE_TOOL_SEARCH=false` continua: sem as ferramentas de fora, as do broto cabem à vista.

É o mesmo que o Codex já faz com `--ignore-user-config` (ADR 0187).

## Consequências

- A parte fixa de cada chamada cai de centenas de milhares de tokens para a base do Claude Code mais as ferramentas do broto.
- Um conector que a pessoa ligou na conta dela não chega ao agente pelo Claude Code. O caminho para o agente usar um app é ligá-lo no broto, com as regras de acesso e aprovação dele.
