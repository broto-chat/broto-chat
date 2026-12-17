# 0185. Credencial AWS de curta duração no cofre

- Status: aceito
- Data: 2026-12-17
- Relacionados: 0062 (GitHub nos comandos), 0096 (cofre na tela), 0184 (banco por túnel SSH)

## Contexto

Para investigar produção (logs do CloudWatch, filas, funções), um agente precisa de uma credencial
da AWS nos comandos. Uma chave do cofre vira variável de ambiente como está. Uma chave da AWS de
longa duração ali fica no ambiente de cada comando, e se vazar por um log ou um script vale até
alguém trocá-la.

## Decisão

1. **O item diz que é AWS pelo conteúdo:** `aws_access_key_id=...`, `aws_secret_access_key=...`,
   `region=...` (padrão `us-east-1`) e, opcional, `role_arn=...`, separados por quebra de linha,
   espaço ou ponto e vírgula. O campo de senha do cofre tira as quebras, e o leitor aceita assim.
2. **O comando recebe só a sessão.** Quando um comando pede esse item, o servidor chama a STS da
   região (`GetSessionToken`, ou `AssumeRole` com `role_arn`, sessão `broto-<agente>`) por 15
   minutos, com a assinatura SigV4 feita aqui (`node:crypto`, conferida com o vetor oficial
   `get-vanilla`). O comando recebe `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`,
   `AWS_SESSION_TOKEN`, `AWS_REGION` e `AWS_DEFAULT_REGION`. A chave longa nunca entra no ambiente.
3. **A sessão é reaproveitada** em memória até faltarem 5 minutos para vencer. Os valores da
   sessão são escondidos da saída como qualquer segredo do comando.
4. **O erro diz o código da AWS** (`InvalidClientTokenId`, `AccessDenied`), nunca a chave.

## Consequências

- Uma credencial que vaza de um comando vence em até 15 minutos.
- A permissão real continua sendo a do usuário ou do papel da AWS: o time deve dar só leitura.
- Cada sessão nova custa uma chamada à STS. Sem acesso à STS, o comando com esse item falha com o motivo.
