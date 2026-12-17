# 0174. Versão do Claude Code em IA e uso

Data: 17/12/2026 · Estado: aceito

## Contexto

O servidor só sabia se o `claude` existia (`Bun.which`). Agentes com Claude Code rodavam com a versão que estivesse instalada, e ninguém via quando ela ficava para trás.

## Decisão

- **Versão instalada:** `claude --version` no servidor, guardada por 10 minutos.
- **Versão mais nova:** a etiqueta `latest` de `@anthropic-ai/claude-code` no registro do npm, guardada por 6 horas. Com o registro fora do ar, vale a última conhecida; sem nenhuma, a tela só mostra a instalada.
- **Atualizar:** `claude update`, pedido por quem tem `chaves.ia`, um por vez, com prazo de 3 minutos. As sessões que já estão rodando seguem com a versão antiga até terminarem.
- Rotas em `rotas/claudeCode.ts`; a tela mostra a linha "Claude Code neste servidor" em IA e uso com o selo "Atualização disponível".

## Consequências

- Uma consulta ao npm a cada 6 horas por servidor.
- O broto ainda não guarda a própria cópia do `claude`: quem instalou fora do alcance do `claude update` vê o erro na tela.
