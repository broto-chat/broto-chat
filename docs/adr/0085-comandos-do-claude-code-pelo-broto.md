# 0085. Os comandos do Claude Code passam pelo broto

- Status: aceito
- Data: 2026-12-15

## Contexto

O agente com cérebro Claude Code roda o `claude -p` com `--permission-mode acceptEdits`. Nesse
modo, sem ninguém no terminal, o Bash do próprio Claude Code recusa todo comando que não está
liberado com "This command requires approval". O pedido de ok nunca chega à conversa, então
`git clone`, `gh auth status` ou `npm install` simplesmente não rodam. A ponte MCP ainda
escondia do Claude Code o `rodar_comando` do broto, que é o caminho que leva o GitHub do time
(ADR 0062), roda na máquina do agente e passa pela autonomia e pelos pedidos de ok.

Mesmo se o Bash rodasse, rodaria na pasta do agente no servidor, e não no computador dele.

## Decisão

1. **Terminal pelo broto.** A ponte oferece sempre as ferramentas de `comandos` do broto
   (`rodar_comando`, `processo_iniciar`, `processo_ver`, `processo_parar`), e o Claude Code
   recebe `--disallowedTools` com o próprio terminal (`Bash`, `BashOutput`, `KillShell`).
2. **Arquivos onde estão.** Sem máquina, o Claude Code segue com as próprias ferramentas de
   arquivo na pasta do agente. Com máquina, elas também ficam desligadas e os arquivos vão pelas
   ferramentas do broto (ADR 0083), porque estão no computador do agente.
3. O prompt do agente com Claude Code diz isso numa linha.

## Consequências

- Comandos do Claude Code pedem ok na conversa como os de qualquer agente, "aprovar sempre"
  vale, e o GitHub ligado ao time funciona sem chave.
- Perde-se o terminal interativo do Claude Code (saída ao vivo, shell persistente entre
  comandos); `processo_iniciar` cobre os comandos longos.
- Uma ferramenta nova de terminal do Claude Code precisa entrar na lista para ficar desligada.
