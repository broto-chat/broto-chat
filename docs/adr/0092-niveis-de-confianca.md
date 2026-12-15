# 0092. Níveis de confiança por projeto: o laço só se automatiza depois de se provar

- Status: aceito
- Data: 2026-12-15
- Relacionados: 0087 (contrato), 0089 (laço de alta confiança), 0090 (provas)

## Contexto

O ganho grande com muitos agentes vem de deixar que juntem os próprios PRs, mas automatizar um laço
ruim só multiplica o erro e o gasto. A ordem certa é: regra, limpeza, verificação, e só então
automação. Precisávamos de um jeito de dizer, por projeto, quanto o laço já merece de confiança, e
de uma trava que o próprio agente não consiga afrouxar.

## Decisão

1. **Nível no contrato** (`confianca.nivel`): 0, a pessoa revisa tudo; 1, a pessoa revisa as provas;
   2, junta sozinho com portões e provas; 3, junta sozinho com portões. Sem nível, vale 0.
2. **Vale o contrato do ramo principal do remoto**, lido depois de um `git fetch`. Subir o nível no
   ramo do agente não muda nada: o nível só muda quando uma pessoa junta o `broto.json`.
3. **Juntar (`gh pr merge` ou `merge_pull_request` do app) pede, além do contrato passando:**
   - nível 2 ou 3, e portões no contrato;
   - no nível 2, uma prova anexada à tarefa além da do contrato;
   - o laço provado nos últimos 30 dias do ramo principal: ao menos 10 entregas, até 2% de
     reversões ("Revert ..."), e ao menos 5 verificações registradas, com 80% passando.
   Fora disso, o PR não é juntado, e o agente recebe os motivos e o pedido de chamar a pessoa.
4. **Toda verificação vira evento** (`contrato.verificado`, com repositório, ramo, commit, se passou,
   regras e portões que falharam): é a base das métricas e da prontidão.
5. Corrige o que faltava do ADR 0090: a verificação que passa dentro de uma tarefa anexa a prova
   "O contrato do projeto passou".

## Consequências

- Projeto novo começa no nível 0 e só junta sozinho depois de semanas de entregas saudáveis.
- Reversão é medida pelo título do commit; reverter "na mão" com outro título não conta.
- O app do GitHub só junta ramo que o próprio agente conferiu, porque é a conferência que diz onde
  está a pasta do repositório.

## Limites conhecidos (revisão de segurança, 15/12/2026)

As travas do broto são um aviso firme para um agente que segue as regras, não uma barreira contra
um agente que as quer contornar. A barreira real é a **proteção de branch do remoto** (revisão
obrigatória de uma pessoa e CI verde antes de juntar na `main`), que o agente não consegue mudar com
o token que usa. O que o código faz e não faz:

- **A trava do `gh` é um padrão no texto do comando** e passa por: `bash -c "gh pr merge"`, caminho
  absoluto (`/usr/bin/gh pr merge`), `gh -R dono/repo pr merge`, `gh api -X PUT .../merge`, um
  script salvo em arquivo e `git push origin HEAD:main`. Nenhum desses é barrado pelo broto.
- **O nível e o histórico vêm do git do clone do agente** (`origin/main` depois de um `git fetch`).
  Um agente que forja `refs/remotes/origin/main` ou troca o `origin` muda o que o broto lê. Ler o
  contrato e a lista de arquivos do PR pelo conector do GitHub do servidor, e negar a junção
  automática de PR que altera `broto.json`, a catraca, o mapa, as provas ou `.github/`, fica numa
  segunda etapa (issue #1064).
- **Juntar pelo app exige a verificação do mesmo commit** (`merge_pull_request` só passa se o
  `verificar_projeto` passou no commit atual da pasta do ramo), em qualquer nível e mesmo sem
  `broto.json`. O registro é da memória do servidor, não do agente. Ele atesta o clone do agente,
  não o commit que o remoto tem no PR.
- O registro de verificações vive na memória do servidor: reiniciar apaga, e o agente confere de
  novo.

Por isso o nível 2 ou 3 só deve ser ligado num repositório com proteção de branch no remoto. Quem
decide o escopo dessa proteção é a pessoa dona da conta.
