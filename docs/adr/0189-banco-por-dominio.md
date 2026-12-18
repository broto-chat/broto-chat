# 0189. O Banco por domínio: uma classe por área em `packages/db/src/dominios/`

Data: 18/12/2026 · Estado: aceito (segue as ADRs 0087, 0159 e 0165)

## Contexto

`packages/db/src/index.ts` tinha cerca de 5.100 linhas: a classe `Banco` inteira, com mais de 300
métodos, e os conversores de linha. Como o `app.ts` do servidor (ADR 0165), era a raiz que todo
agente editava para pôr uma consulta, e a catraca `arquivo-grande` (ADR 0159) só impedia que
crescesse. Os chamadores (servidor, motor, testes) usam `db.metodo(...)` em milhares de lugares;
mudar essa forma de chamar não estava em jogo.

## Decisão

- **Uma classe por domínio** em `packages/db/src/dominios/<area>.ts` (pessoas, sso, time, push,
  agentes, conversas, reuniões, agendadas, execuções, resumos, gestão, aprovações, entregas,
  habilidades, cartões, gravações, máquinas, cofre, integrações, auditoria). Cada uma estende
  `BaseBanco` (`base.ts`: a conexão, as migrações, `um`, `todos`, `roda` e os dois métodos
  estáticos de cópia), e os conversores de linha ficam em `linhas.ts`.
- **O `Banco` é montado no `index.ts`:** os métodos de cada domínio são copiados para o protótipo
  de uma classe que estende `BaseBanco`, e o tipo `Banco` é a interseção de `BaseBanco` com os
  domínios. `new Banco(caminho)`, `Banco.copiaDe(...)` e `db.metodo(...)` seguem iguais.
- **Método que chama outro domínio declara `this: Banco`.** Dentro do domínio, `this` só conhece
  a própria classe e a base; o parâmetro `this` diz ao TypeScript que, na hora de rodar, o objeto é
  o `Banco` inteiro. Some no JavaScript e não muda quem chama.
- **Consulta nova vai no arquivo do domínio dela**; domínio novo é um arquivo novo e uma linha na
  lista `DOMINIOS` do `index.ts`.

## O porquê que estava nos comentários do código

- O banco abre em WAL com chaves estrangeiras; só o dono lê o arquivo e os auxiliares do WAL (#137).
- O segredo do endereço de webhook das rotinas nunca fica em texto: guarda-se o hash, e na subida
  os segredos antigos em texto viram hash (a URL antiga segue valendo). O segredo só volta uma vez,
  ao criar ou trocar.
- A fila de trabalhos põe primeiro o pedido numa conversa, depois tarefa do quadro, depois rotina,
  gatilho e segundo plano; dentro de cada grupo, o mais antigo. Pegar o próximo trabalho é atômico
  (um worker ganha, nunca dois do mesmo agente ao mesmo tempo), com lease que vence se o worker
  morrer; quem está vivo renova o lease, e execução parada de propósito (disco quase cheio) volta à
  fila como se o worker tivesse caído.
- A versão de um pedido de ok é a impressão do que a pessoa vê e do que vai rodar: se o pedido
  muda, a decisão dada sobre a versão velha não vale (#533). Execução que esperava só volta para a
  fila se ainda esperava, para duas decisões não porem a mesma execução duas vezes.
- TOTP: gastar um passo só grava se for depois do último aceito, de forma atômica; segredo novo ou
  desligado zera o passo. O uso de uma sessão é marcado no máximo uma vez por minuto.
- Sessões e tokens aparecem pelo começo do hash, nunca pelo token.
- SSO: a conta criada pelo SSO ou SCIM é `dona` e nunca volta a falso; a mesma identidade não
  fica em duas contas; dois workspaces que provam o mesmo domínio ao mesmo tempo ficam com o
  primeiro, pelo índice único (#712).
- Apagar a conta (LGPD, #635): o que tem chave estrangeira some por cascata; o que guarda só o id
  da pessoa sem chave (gravações, cartões, ações de cartão, escopos) é limpo à mão. Mensagens e
  trilha ficam com o id solto.
- Cada time nasce com um símbolo seu, nunca o Broto, para a lista de workspaces ficar legível.
- `copiaDe` abre o banco só para leitura e faz `VACUUM INTO`, sem migrar nem escrever (a cópia
  noturna da VPS, com o servidor ligado, #456), e falha se a origem não existe em vez de criar um
  banco vazio. `defineEstadoNoArquivo` grava o estado sem abrir o `Banco`.
- Redução de escopo de uma conversa (#294) lembra a anterior, para o desfazer; sem leitura, vale o
  mais restrito.
- Mensagem agendada só troca de estado se ainda estiver no estado de antes: com dois servidores,
  só um envia. A rotina só avança se ninguém avançou antes.
- Efeito de ferramenta que escreve é anotado antes de rodar; na retomada, devolve o anotado.
  Evento da caixa com chave repetida devolve o que já existe.
- Proposta da gestão é decidida por troca condicional: dois cliques não aplicam duas vezes.
- Ação de cartão roda uma vez só por par; repetir devolve o resultado da primeira vez, numa
  transação. Habilidade proposta não é usada por agente nenhum; aprovar uma gravação guarda só a
  habilidade e apaga o bruto na mesma transação; as vencidas são apagadas antes de toda leitura.
- A busca no cérebro pesa título 6, resumo e marcadores 3, corpo 1 (BM25); tenta todas as palavras
  e, sem resultado, qualquer uma. Mudar o conteúdo de uma página conta como revisão.
- O token de máquina só existe na hora de criar; o banco guarda o hash. O cofre e os segredos já
  chegam cifrados e só saem cifrados. A credencial da conta de IA mora em `segredos`; remover uma
  conta tem volta, e a credencial só é apagada depois.
- Quem iniciou uma ação da auditoria é decidido no servidor, nunca pelo que o modelo escreve, e só
  vale o que existe no workspace.

## Consequências

- `index.ts` tem cerca de 80 linhas; nenhum domínio passa de 400.
- Um método de domínio passado solto como função (`const f = db.metodo`) perde o `this`, como já
  perdia antes.
