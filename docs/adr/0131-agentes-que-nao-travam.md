# 0131. Agentes que não travam: terminal pelo papel, tarefa que espera, hora no fuso e arquivos que chegam

Data: 16/12/2026 · Estado: aceito

## Contexto

Primeiro uso de um time de desenvolvimento de verdade (MASP, 14 a 16/12/2026: PM, três devs e uma QA no Claude Code). Das tarefas, só um dev conseguia ir de ponta a ponta. O resto parava em pontos que não eram do trabalho:

- A Seiva criou o time sem dizer os acessos, e os agentes nasceram com comandos desligados. Só o Rui ganhou o terminal depois. A Nina pediu "religar o rodar_comando" seis vezes, e a QA não abriu um zip nem leu o log do Actions.
- Sem terminal, os agentes tentavam o GitHub pelo navegador e pediam que alguém entrasse na conta. O conector devolvia "baixou o arquivo" sem o texto, porque o conteúdo vem numa parte `resource` do MCP, que o broto descartava.
- Sem máquina própria, o agente não ouvia que podia instalar o que faltasse, e perguntava antes de instalar o `gh`. O git sem nome de autor falhava no commit.
- Cada pedido de ok no Claude Code virava uma mensagem "Preciso do seu ok para continuar.", sem dizer o quê: sete seguidas numa resposta.
- O pedido "assuma a minha tela" expirava em 5 minutos, com o mesmo prazo das aprovações de risco, e a QA ficou quatro vezes parada no login.
- Uma tarefa com item aberto voltava ao agente na hora, mesmo quando ele dizia que esperava uma pessoa: oito voltas em um minuto, oito mensagens quase iguais, e a tarefa ia para "pronta para revisão" sem nada feito.
- "Volto às 20:02" quando eram 17:02: as horas que voltavam das ferramentas saíam em UTC, e o agente remarcava achando que tinha errado.
- O que um agente entregava na conversa (zip, vídeo) não chegava à pasta de quem lia.
- Prova e plano só aceitavam a tarefa da própria execução.
- O limite da conta de IA virava erro final, e alguém precisava mandar "tente novamente".

## Decisão

- **Acessos pelo papel.** Criar um agente cuja função começa por dev, QA, engenheiro, front-end, back-end, mobile ou devops liga `comandos` e `arquivos` para escrever, por baixo do que veio pedido. A função é lida só até o primeiro ":" ou ",", para "PM: distribui entre os devs" continuar PM. Alterar acessos devolve o que ficou valendo, e o braço direito confere com `ver_time` antes de contar.
- **Sem terminal, o agente diz por quê.** O prompt de quem não roda comandos diz o acesso que falta e quem libera, em vez de "a ferramenta sumiu".
- **GitHub pelo git e pelo gh.** O prompt manda ler código, PR, diff e log do Actions com `git` e `gh` (`gh pr diff`, `gh run view --log-failed`) e nunca pedir login no navegador. O resultado de um app MCP junta o texto das partes `resource` e cita as `resource_link`.
- **Instalar sem pedir.** Sem máquina, o prompt diz o que o servidor tem e que dá para instalar na pasta do agente: `npm i -g` cai em `.ferramentas/` (`NPM_CONFIG_PREFIX`), que entra no PATH, junto com `.ferramentas/bin`. Comando que não existe devolve como instalar. O git ganha `EMAIL` de reserva, sem sobrescrever o que o repositório já tem. O instalador e a imagem Docker trazem `gh` e Node.
- **Um pedido de ok por mensagem, dizendo o quê.** Os pedidos de uma mesma execução entram na mensagem anterior enquanto ninguém escreveu depois dela (aviso `mensagem-alterada`), e o texto diz a ação.
- **Pedido para uma pessoa não expira sozinho.** Ferramentas que pedem uma ação da pessoa (`pedePessoa`, como a ajuda na tela) ficam fora do prazo de expiração das aprovações. Se o agente cansa de esperar, o pedido continua aberto, e quem atende acorda o agente (`acordaSeJaParou`).
- **Tarefa que espera não volta sozinha.** A tarefa não reabre na hora quando a execução marcou o próprio retorno (inclusive o retorno que o broto marca pela promessa), tem pedido de ok aberto ou espera um colega. E uma volta sem avanço (nenhum item, diário ou prova novos) para o laço: a tarefa fica em "fazendo" com um comentário do motivo, em vez de cair em revisão vazia.
- **Hora sempre no fuso do workspace.** `horaNoFuso`, `dataHoraNoFuso` e `quandoNoFuso` em `@broto/tipos`. A regra `hora-no-fuso` do contrato barra `toLocale*String(` no motor e no servidor.
- **Entregas chegam a quem lê.** As entregas de uma conversa vão para `recebidos/` de cada agente, como os anexos (ADR 0068), até 100 MB.
- **Plano e prova pelo número.** `planejar`, `marcar_item`, `anexar_prova` e `registrar_progresso` aceitam `tarefa` (o número) fora da execução da tarefa.
- **Limite de uso retoma sozinho.** No limite da conta, a execução volta à fila para a hora em que o limite volta (ou 30 minutos, sem hora), até três vezes, e a mensagem diz a hora no fuso. Uma falha sem motivo do provedor tenta de novo uma vez.

## Consequências

- Um time criado pela conversa já sai programando. Quem quiser um dev sem terminal precisa dizer `comandos: nenhum`.
- Os agentes que já existem não mudam: o dono liga o acesso na tela do agente.
- A conversa fica mais curta: um cartão de ok por vez, sem rodadas de status repetido.
- Uma tarefa travada aparece como "fazendo" com o motivo no comentário, e não como pronta para revisão.
- Copiar entregas grandes ocupa disco na pasta de cada agente da conversa.
