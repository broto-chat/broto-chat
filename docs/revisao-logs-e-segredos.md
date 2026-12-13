# Revisão de logs e erros: segredos fora do registro (#224)

Data: 13/12/2026. Escopo: tudo que escreve em `console.*` no servidor, no motor, na máquina e no banco. Base: ADR 0011 e `packages/tipos/src/logSeguro.ts`.

## O que existe

- Redação: `redige`, `descreveErro`, `argsSemSegredo` e `urlSemSegredo` (testes em `packages/tipos/src/logSeguro.test.ts`).
- Log estruturado do servidor com campos sensíveis em `[oculto]` e caminho sem token de gatilho, convite e MCP (`docs/observabilidade.md`).
- Erro de conta de IA: o texto bruto do provedor só vai ao log, por `redige`; no chat vai só a mensagem curta.
- CI: `bun audit --audit-level=high` falha com vulnerabilidade alta conhecida (job `auditoria`).

## O que achei (22 chamadas de `console.*` revisadas)

- `packages/motor/src/motor.ts` (fila e tarefa atrasada): escreviam `e.message` cru. Agora passam por `descreveErro`.
- `apps/maquina/src/main.ts`: o `log` da máquina escrevia a mensagem crua. Agora passa por `redige`.
- As demais são texto fixo, porta, caminho de dados ou já passam por redação.

## Trava

`scripts/logsSemSegredo.test.ts` varre servidor, motor, máquina e banco: `console.*` com texto montado (`${...}`, `.message`, erro cru) sem redação falha o `bun test`. Sem a correção acima o teste falha nas três linhas; com ela passa.

## Fica de fora desta revisão

Cofre, sessões e permissões já foram revisados PR a PR (SSO e SCIM no #688, #709 e #708; escopo da caixa no #277; SSE no #257). Uma auditoria própria do cofre continua aberta na #224.
