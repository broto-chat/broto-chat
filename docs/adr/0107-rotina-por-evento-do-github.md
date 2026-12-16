# 0107. Rotina por evento do GitHub

- Status: aceito
- Data: 2026-12-15
- Relacionados: 0037 (app do GitHub do servidor), 0054 (ferramentas do GitHub), 0062 (credencial git)

## Contexto

Um time de agentes que trabalha num repositório quer reagir ao que acontece nele: revisar o PR
que abriu, triar a issue nova, responder ao comentário, conferir a branch principal depois do
push. Até aqui isso só se fazia com rotina por horário, que acorda o agente para olhar e quase
sempre não acha nada, gastando o limite da conta à toa. O app do GitHub do servidor já recebia
entregas assinadas, mas descartava tudo que não fosse instalação, e o manifest não pedia evento
nenhum. E o broto local, no computador da pessoa, não recebe webhook: o GitHub não chega nele.

## Decisão

1. **Gatilho novo `github`.** A rotina escuta um evento (PR aberto, pronto para revisão, juntado,
   revisão enviada, issue aberta, etiqueta posta, comentário, push na branch principal) e,
   opcionalmente, um repositório `dono/repo`. O filtro mora no campo `quando`
   (`github:pr.aberto@dono/repo`), sem coluna nova.
2. **Duas vias, uma chave.** No servidor público com o app do GitHub, a entrega assinada dispara na
   hora (o manifest passa a pedir `issues`, `issue_comment`, `pull_request`, `pull_request_review`
   e `push`, todos cobertos pelas permissões que o app já tinha). Em qualquer servidor, com o
   GitHub conectado, o broto lê `GET /repos/{repo}/events` a cada minuto, com ETag (304 não gasta
   a cota) e respeitando o intervalo que o GitHub pede. Os dois caminhos viram o mesmo fato com a
   mesma chave (`pr.aberto:dono/repo:7`), e a caixa do agente não aceita a mesma chave duas vezes.
3. **A primeira leitura só marca o ponto de partida**: nada do passado dispara ao criar a rotina.
4. **O evento é dado, nunca instrução.** O agente recebe um resumo curto (título, endereço, autor,
   etiquetas e o texto cortado) dentro do envelope de dado de fora, como no webhook comum. Cada fato
   tem título próprio no freio de alertas repetidos: cinco PRs abertos são cinco fatos, não um
   alerta repetido.
5. **O servidor só fala com api.github.com**, com o token do GitHub do time (conexão oficial ou app
   do broto), e o repositório passa por uma regra estreita. Quando a leitura falha (repositório
   privado sem GitHub conectado, limite do GitHub), a rotina mostra o motivo na lista.
6. **O agente da rotina precisa de ao menos leitura numa conexão oficial do GitHub.** O token é do
   time, mas o conteúdo vai ao agente; sem esse acesso, o leitor não lê o repositório da rotina e o
   webhook não a dispara. Com duas conexões do GitHub, o leitor usa o token da primeira ligada, e o
   que vale é o acesso do agente a qualquer uma delas.
7. **Teto de 20 disparos por hora por rotina**, na memória do servidor (zera ao reiniciar). O que
   passa do teto é descartado e a lista de rotinas diz que fatos ficaram de fora.
8. **Repositório público leva aviso** na lista: qualquer pessoa pode escrever título e comentário
   que o agente vai ler. Continua dado de fora, nunca ordem.

## Consequências

- Apps do GitHub criados antes desta versão não assinam eventos: o dono marca os eventos nas
  configurações do app no GitHub, ou espera a leitura por minuto, que já funciona.
- A lista de eventos do GitHub atrasa de segundos a alguns minutos e traz menos campos em alguns
  eventos; o webhook, quando existe, é a via rápida.
