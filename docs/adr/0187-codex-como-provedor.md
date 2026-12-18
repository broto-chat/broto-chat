# 0187. Codex como provedor

Data: 17/12/2026 · Estado: aceito (segue as ADRs 0025, 0028, 0029, 0053, 0085, 0100, 0162 e 0174)

## Contexto

O broto roda agentes com o Claude Code e com modelos por API. Quem assina o ChatGPT tem o Codex, o CLI de código da OpenAI, e não tinha como pôr esse plano para trabalhar no time. O Codex não foi testado com login nesta decisão: o comportamento abaixo vem da ajuda e do próprio binário (`codex-cli 0.179.0`).

## Decisão

- **Provedor `codex`**, ao lado do `claude-code`, com `CODEX_BIN` (padrão `codex`) e modelo `padrão`.
- **Como roda:** `codex exec --json --skip-git-repo-check --ephemeral --ignore-user-config -`, na pasta do agente.
  - O pedido vai pela entrada padrão, que fecha logo depois: o Codex espera a entrada terminar antes de começar.
  - A resposta vem do arquivo de `-o`.
  - O uso vem do `turn.completed`, e o cache de entrada conta a 10%, como no Claude (ADR 0162).
  - Apps, plugins, navegador e uso do computador do próprio Codex ficam desligados. A configuração de quem instalou é ignorada.
- **Ponte do broto (ADR 0025):** o servidor MCP `broto` entra por `-c mcp_servers.broto.*`, com o token numa variável de ambiente (`bearer_token_env_var`), nunca na linha de comando, e 30 minutos de espera por ferramenta.
- **Terminal próprio (ADR 0085):** o Codex não tem como desligar só o terminal. Então ele roda na proteção dele:
  - agente com máquina: `-s read-only`, e arquivos e comandos vão pelas ferramentas do broto;
  - sem máquina: `-s workspace-write` com rede, só na pasta do agente.
- **Contas:** uma pasta por conta como `CODEX_HOME`, com o login do próprio Codex (código de dispositivo do ChatGPT), ou uma chave da OpenAI passada em `CODEX_API_KEY`. O login de fora (`OPENAI_API_KEY`, `CODEX_*`) sai do ambiente quando a conta é do broto.
- **Instalação sob demanda:** o Codex não vem na imagem (o pacote do Linux tem perto de 430 MB). Em IA e uso, quem cuida das chaves de IA instala com um botão: `npm install -g --prefix <dados>/ferramentas/codex @openai/codex@<versão fixa>`, sem root, no Docker e na VPS. Sem `codex` no PATH e com `CODEX_BIN` no padrão, o motor, o login e a versão usam essa cópia.
- **Erros:** "Not logged in" vira conta desconectada e "You've hit your usage limit" vira limite (ADR 0100). A conta seguinte entra no rodízio.

## Consequências

- Agentes com Codex usam o plano ChatGPT de quem cadastrou a conta, com as mesmas regras de autonomia e aprovação do broto.
- Sem teste com login, o primeiro uso de verdade pode revelar diferenças no formato da saída. O adaptador lê o mínimo (arquivo da última mensagem, uso e erro) para errar pouco.
- O terminal próprio do Codex, quando liberado sem máquina, fica preso à pasta do agente pela proteção dele, não pelo broto.
