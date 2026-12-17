# 0181. Importar de repositório privado pelo app do GitHub do time

- Status: aceito
- Data: 2026-12-17
- Relacionados: 0101 (habilidades por link do GitHub), 0108 (trazer agentes do Claude Code)

## Contexto

As habilidades por link (0101) e o time do Claude Code por link (0108) liam só repositório público,
sem token. As skills e os subagentes de um time costumam morar no repositório privado da empresa, e
o app do GitHub ligado ao time já alcança esse repositório. A saída era escolher a pasta no
computador, que só funciona para quem tem o projeto clonado.

## Decisão

1. **Primeiro sem token.** A leitura começa anônima, como antes. Repositório público continua sem
   gastar nem expor credencial nenhuma.
2. **Com o token do time só quando precisa.** Se o GitHub responde 404 (o que ele responde a um
   repositório privado sem conta) ou corta pela cota, o servidor tenta de novo com o token do GitHub
   ligado ao time (`tokenGithubDoTime`: app do GitHub, token ou OAuth de uma conexão oficial). O
   token vai só para `api.github.com` e `raw.githubusercontent.com`, e o link continua sem escolher
   o host.
3. **A prévia diz.** A resposta traz `comAppDoGithub`, e a tela avisa "lido com o app do GitHub do
   time". Sem acesso, o erro diz para ligar o app ao time ou dar a ele acesso ao repositório.

## Consequências

- Quem pode importar habilidades lê o que o GitHub do time alcança, só pelos caminhos de skills e
  de `.claude/`. É o mesmo alcance que os agentes com o GitHub liberado já têm.
- Um link errado para um repositório público inexistente gasta uma consulta a mais, com token.
