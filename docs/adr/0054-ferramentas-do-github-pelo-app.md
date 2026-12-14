# 0054. Ferramentas do GitHub para os agentes pelo app do broto ou por token pessoal

- Status: aceito
- Data: 2026-12-14
- Relacionados: 0037 (app do GitHub do servidor), 0047 (confiança em ferramentas de apps MCP)

## Contexto

O app do GitHub (0037) já era criado por manifest, instalado e emitia token de instalação, mas nada o
usava: não havia tela nem ferramenta para os agentes. Quem instala o broto num servidor de cliente quer
duas entradas: um app com acesso só aos repositórios e à organização escolhidos, e, para começar rápido
(ou sem endereço público), o token pessoal clássico ou fine-grained.

## Decisão

1. **As ferramentas são as do servidor MCP do GitHub** (`https://api.githubcopilot.com/mcp/`), as mesmas
   do catálogo. Nada de ferramenta própria para issue, PR ou código.
2. **Pelo app:** instalado o app, o servidor cria uma conexão `GitHub (app do broto)` com autenticação
   `github-app`, uma por workspace, liberada para os agentes como qualquer conexão nova (escrita pede ok).
   O motor pede o token de instalação na hora de abrir o cliente; o token dura cerca de 1 h, é renovado
   quando faltam 15 min e fica só em memória. Clientes remotos são reabertos a cada 10 min, então nunca
   seguram token vencido.
3. **O token do app só vai para o GitHub.** O motor recusa abrir uma conexão `github-app` cujo endereço
   não seja `https://api.githubcopilot.com`; a rota recusa mudar o endereço ou colar token nela, e só o
   GitHub do catálogo aceita esse tipo de autenticação, depois de o app estar instalado.
4. **Por token pessoal:** a conexão do catálogo com token, como antes. A dica explica o fine-grained
   (repositórios escolhidos; Contents, Issues e Pull requests) e o clássico (`repo`, `read:org`).
5. **Tela:** Configurações › GitHub cria o app (na conta ou numa organização), instala, testa (lista os
   repositórios), desconecta e leva ao token pessoal. Só quem é dono do servidor conecta o app. A volta
   do GitHub cai em `/w/<ws>/ajustes/github`.

## Consequências

- Os agentes agem no GitHub como o app (`broto-xxxx[bot]`), com as permissões da instalação.
- Desinstalar no GitHub ou desconectar aqui faz a conexão falhar e ficar em erro até o app voltar.
- O app precisa de `PUBLIC_URL` https público; sem isso, fica o token pessoal.
