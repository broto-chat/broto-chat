# 0057. Integrações: apps de fora escrevem nos canais com o próprio token

- Status: aceito
- Data: 2026-12-14
- Relacionados: 0056 (agentes falam e perguntam)

## Contexto

O broto só recebia de fora por gatilho de rotina (`/api/gatilho/<token>`) e pelo conector MCP pessoal,
que age como a pessoa. Faltava um jeito de um robô de suporte, um formulário ou um monitor entrar na
conversa do time como ele mesmo e chamar um agente.

## Decisão

1. **Integração** é um registro do workspace com nome, canais liberados e um token próprio
   (`brti_…`). O token aparece uma vez; o banco guarda só o hash e o começo (`prefixo`) para a pessoa
   reconhecer.
2. **API pública** em `/api/v1`, com `Authorization: Bearer brti_…`:
   - `GET /canais`: os canais em que pode escrever.
   - `POST /mensagens` com `canal` (`#nome` ou id), `texto` (até 8000) e `threadId` opcional.
3. A mensagem sai com `autorTipo: 'integracao'`. A tela mostra o nome do app, a marca "app" e um
   ícone de tomada, nunca um rosto de pessoa ou de agente.
4. **@ chama agente** como numa mensagem de pessoa, respeitando o modo de resposta do canal. O agente
   recebe o texto avisado: "<app> (app de fora, não é uma pessoa) escreveu…".
5. **Travas.**
   - Só os canais escolhidos.
   - 60 mensagens por minuto por integração.
   - Token errado conta no limite por IP, o mesmo de `/api/gatilho`.
   - Desconectar revoga na hora.
   - Criar e mudar pede a permissão `apps.conectar`.
   - Tudo fica no rastro: criada, mensagem, revogada.

## Consequências

- Apps de fora entram no time sem conta de pessoa e sem passar pelo login.
- A aba Integrações, em Configurações › Apps, mostra o endereço, os apps conectados e um exemplo com
  `curl`.
