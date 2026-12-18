# 0157. Estrutura de pastas como contexto: a pasta diz o que o arquivo pode importar, e o nome diz o contrato dele

- Status: aceito
- Data: 2026-12-17
- Relacionados: 0087 (contrato do projeto), 0159 (forma do código para agentes), 0164 (efeito só em
  ganchos), 0165 (rotas do servidor por pasta)

## Contexto

O agente vê só os arquivos que abriu e copia o vizinho mais perto. Se a pasta não diz o que um
arquivo pode fazer, o vizinho decide: uma peça genérica de `ui/` que importa a `store` vira o modelo
da próxima peça, e o `index.ts` dos tipos, com 2.441 linhas, vira o lugar onde todo tipo novo cai.
A estrutura de pastas é uma forma de contexto, e ela só vale se a máquina conferir.

Hoje a máquina confere a fronteira entre pacotes (`scripts/fronteiras.ts`, a tabela do AGENTS.md) e,
desde o ADR 0159, um caso dentro de um app: o preload do app de computador, casado pelo nome
`preload*.ts`. Dentro de cada app, as pastas não tinham regra nenhuma. O modelo de referência que
seguimos separa o processo da tela em funções, cliente e primitivas, o processo principal em pastas
por responsabilidade, e os dois só dividem tipos. O nome do arquivo também carrega contrato: um
sufixo diz "isto roda a cada quadro".

## Decisão

### 1. Estrutura-alvo

**`apps/web/src`** (não se move neste PR; ver a ordem da migração)

| Pasta | O que vive ali | Não importa |
| --- | --- | --- |
| `funcoes/<funcao>/` | uma pasta por função de `docs/mapa-de-funcoes.json`, com a tela e o que só ela usa | outra função |
| `cliente/` | api, store, rota, eventos: o único escritor do estado durável | funções, primitivas, ganchos |
| `primitivas/` | a peça de tela genérica (o `ui/` de hoje sem dado do app); recebe tudo por props | cliente, funções |
| `ganchos/` | o único lugar com `useEffect` (ADR 0164) | funções, primitivas |

Função importa cliente, primitivas e ganchos. O que duas funções usam sobe para uma dessas três
pastas; nunca uma função importa a outra.

**`apps/desktop/src`** (movido neste PR)

| Pasta | O que vive ali |
| --- | --- |
| `principal/inicio/` | `main.ts`: abertura, janelas, bandeja, boas-vindas e a ligação de tudo |
| `principal/config/` | o que o app guarda sobre este computador e os servidores já usados |
| `principal/servidor/` | o servidor local, o segredo dele, o proxy, as cópias do banco e o alcance (Tailscale) |
| `principal/computador/` | o computador para os agentes: permissões, máquinas, não dormir |
| `principal/atualizacao/` | atualização do app, conferência do SHA-256 e as versões recusadas |
| `principal/seguranca/` | assinatura minisign, assinatura do app de Mac e as pastas que a página pode abrir |
| `principal/notch/` | a ponte do notch, o ajudante fora do Mac, os eventos, as reuniões no notch e o som do sistema delas (o ajudante `broto-som`) |
| `preload/` | `app.ts`, `inicio.ts`, `notch.ts`: as pontes das páginas |

O processo principal e o preload só conversam por IPC e só dividem tipos, de `@broto/tipos`. As
pastas de `principal/` podem importar umas às outras: `inicio/main.ts` liga todas.

**`packages/tipos/src`**: um arquivo por domínio. O `index.ts` só reexporta e não recebe código
novo. Arquivo de domínio importa o arquivo do outro domínio, nunca o `index.ts`.

**`packages/mascote`**: o código que roda a cada quadro tem o sufixo `.quente.ts` (item 4).

### 2. Fronteira entre pastas, com catraca

`scripts/fronteiras.ts` ganha `REGRAS_DE_PASTA`: cada regra tem `id`, a pasta de origem (`de`), o
que ela não importa (`naoImporta`, pasta terminada em `/` ou arquivo sem extensão) e a mensagem de
como corrigir. `*` num segmento é "uma pasta qualquer", e a pasta do próprio arquivo nunca conta
como "outra": é assim que `funcoes/*/` não importa `funcoes/*/`, mas importa a si mesma. Só import
relativo entra (import de pacote é a tabela de sempre), e teste fica de fora.

Escolhemos lista do que **não** pode, e não do que pode: assim a regra vale para pastas que ainda não
existem, e a migração da web cai nelas sem mudar o script.

| Regra | Catraca hoje |
| --- | --- |
| `funcao-nao-importa-funcao` | vazia (a pasta não existe ainda) |
| `primitiva-nao-importa-cliente-nem-funcao` | vazia (idem) |
| `cliente-nao-importa-tela` | vazia (idem) |
| `gancho-nao-importa-tela` | vazia |
| `ui-nao-importa-telas` | 4 imports em 3 arquivos |
| `ui-nao-importa-cliente` (`ui/` não importa `api`, `store`, `rota`) | 40 imports em 22 arquivos |
| `principal-nao-importa-preload` | vazia |
| `dominio-nao-importa-index` | 11 imports em 11 arquivos (eram 18 em 16) |

As duas regras de `ui/` congelam o que vai pesar na migração: cada peça que hoje busca dado terá de
receber por props antes de ir para `primitivas/`.

**A catraca fica num arquivo próprio, `broto.fronteiras.json`**, no mesmo formato do
`broto.catraca.json` (regra, arquivo, número). Não entra no `broto.catraca.json` porque o
`verificar` compara aquele arquivo com as regras do `broto.json`: uma chave a mais conta como
"catraca acima do código" e o `--descer` a apagaria. O script compara com `comparaCatraca` do
contrato, falha se piorou ou se a catraca ficou acima do código, e aceita `--descer` e
`--adotar <id>`, como o `verificar`. Os portões não mudam: `bun scripts/fronteiras.ts` já é um deles.

A fronteira dos preloads (ADR 0159) passa a casar pela pasta, `apps/desktop/src/preload/*.ts`, e não
mais pelo nome. `apps/desktop/scripts/entradas.ts` lista as entradas do empacotamento (a fonte e o
`.cjs` gerado), e um teste confere que cada entrada existe, que todo arquivo de `preload/` é uma
entrada e que o `main.ts` carrega cada preload pelo nome gerado.

### 3. Renome e catraca

A catraca é por caminho. Um arquivo movido sai da catraca antiga (que fica acima do código) e entra
na nova do zero. Decidimos:

- **Comentário não viaja.** Arquivo movido é código novo para `sem-comentario`: os comentários saem
  no mesmo commit, e o porquê que valia a pena está no fim deste ADR. Para conferir que nada mais
  mudou, o JS gerado por cada arquivo movido, sem comentários e sem as linhas de import, é igual ao
  de antes.
- **O resto da catraca segue o arquivo.** Para as regras que pedem mudar lógica (`env-so-no-config`,
  `arquivo-grande`, `timer-zero`), a entrada muda de chave para o caminho novo com o mesmo número, e
  o `--descer` acerta o que caiu. O `main.ts` foi de 1.247 para 1.173 linhas na catraca.
- **Tipo tirado do `index.ts` também é código novo**: entra no arquivo do domínio sem comentário.

### 4. Sufixo que carrega contrato: `.quente.ts`

Arquivo `.quente.ts` (ou `.quente.tsx`) roda a cada quadro. A regra `alocacao-no-quadro` do
`broto.json` barra alocação óbvia nas linhas com recuo, isto é, dentro de função: `new` com
maiúscula, spread, `.map(`, `.filter(`, `.slice(`, `.split(`, `.join(`, `Object.keys` e parentes,
objeto ou lista literal depois de `=`, de `return`, de `=>` ou como argumento. Linha sem recuo fica
de fora: a tabela ou o `new Map()` no topo do módulo nasce uma vez, e é ali (ou em quem chama) que o
buffer deve nascer. Os exemplos da regra provam os dois lados no mesmo `git grep -E`. O que ela não
pega: closure criada no laço, string montada com template e alocação escondida numa função chamada.

Conferido no código: no mascote, o que roda a cada quadro é `Pet.amostra` (o app de celular chama a
cada `requestAnimationFrame`) e o motor que ela chama. A parte nossa foi para
`packages/mascote/src/quadro.quente.ts` (`amostraDoMotor`), sem alocação. O resto de `pet.ts` roda
em toque, configuração e reação, e fica sem o sufixo. O motor em `packages/mascote/src/motor/` é a
cópia byte a byte do repositório do mascote (`scripts/traz-mascote.ts` e `confere-mascote.ts`
comparam nome e conteúdo, e os arquivos se importam pelo nome), então não é renomeado aqui. Ele
aloca a cada quadro: a regra acharia 31 casos em `motor.ts`, 97 em `reacoes.ts`. A correção é lá: quando o
mascote adotar o sufixo, o `traz-mascote` traz os nomes novos sem mudar nada aqui.

Não criamos outro sufixo: só entra sufixo que uma regra confere. `.test.ts` já é o outro.

### 5. Tipos por domínio: o index reexporta, os domínios não passam por ele

Saíram do `index.ts`, um domínio por commit: `id.ts` (`Id`), `apps.ts` (catálogo de apps e
conexões), `aparencia.ts` (cores, chapéus, expressões e sorteio do Broto), `atualizacaoServidor.ts`,
`arquivos.ts` (anexos e leitura de arquivo), `provedores.ts` (provedores de IA e preços) e
`ferramentas.ts` (acesso e grupos de ferramentas). O `index.ts` foi de 2.441 para 1.237 linhas, e a
catraca de `arquivo-grande` desceu junto.

Os 236 imports de `@broto/tipos` fora do pacote continuam iguais: o `index.ts` reexporta cada
domínio com `export *`, como já fazia com os 28 que existiam. Isso não é camada de compatibilidade:
o `index.ts` não guarda definição nenhuma do domínio, é a porta do pacote. O caminho velho que se
apaga é a definição dentro do `index.ts`. Dentro do pacote, os chamadores migram no mesmo commit
(os domínios importam o arquivo novo, e a regra `dominio-nao-importa-index` desce), e os scripts que
liam `packages/tipos/src/index` direto passam a ler o arquivo do domínio. Trocar os consumidores para
subcaminhos (`@broto/tipos/apps`) mexeria em centenas de arquivos da web, que outro trabalho está
mudando agora; fica para quando valer por si.

Ajustes de tipo sem mudar comportamento: o preço próprio do workspace ganhou nome
(`PrecosDoWorkspace`), e `acessoEfetivo` recebe `{ id, acessos }` em vez de `Pick<Agente, ...>`,
para o domínio não depender do `index.ts`.

### 6. Ordem da migração

1. Este PR: o ADR, as regras de pasta valendo já (com catraca para `ui/` e para os tipos), o app de
   computador movido, os domínios mais usados dos tipos e o `.quente.ts` no mascote.
2. Depois do PR dos ganchos (ADR 0164): a web vai para `funcoes/`, `cliente/`, `primitivas/`, uma
   função por PR, com `git mv` e as importações ajustadas. Peça de `ui/` que busca dado recebe por
   props antes de virar primitiva; o que é de uma função só vai para a pasta dela. A catraca das
   regras de `ui/` some quando a pasta acabar.
3. O resto do `index.ts` dos tipos, um domínio por PR: workspace e pessoa, agente e conversa,
   execução, tarefa, memória e habilidade, máquina e cofre, contas de IA, eventos e avisos, Telegram
   e vigias.
4. O laço do Broto no app de celular (`apps/mobile/src/ui/Broto.tsx`) e na web vira `.quente.ts`
   quando cada app for mexido.

## Consequências

- Um agente que abre `primitivas/Botao.tsx` vê pela pasta que não busca dado, e a fronteira falha se
  ele tentar. O mesmo para uma função que importa outra.
- Limpou um import antigo de pasta? `bun scripts/fronteiras.ts --descer` e o `broto.fronteiras.json`
  no mesmo PR. Ramos que mexem em `ui/` ou nos tipos podem precisar disso depois do merge.
- Mover arquivo tem custo: os comentários saem e a catraca muda de chave. É de propósito: mover é a
  hora de deixar o arquivo no formato novo.
- O app de computador mudou de lugar por inteiro: ramos abertos que mexem em `apps/desktop/src`
  terão o conflito de renome (o git acha o arquivo novo pelo conteúdo, mas os comentários saíram).

## O porquê que estava nos comentários (app de computador e tipos)

O que o nome e os testes não dizem, e que não está em outro ADR:

- **Preloads.** A página não ganha Node: só o que cada ponte expõe, e todo pedido passa pelo
  processo principal, que confere o que chega. A ponte do notch fora do Mac não tem sessão nem rede.
- **Atualização.** Descompacta ao lado do app, no mesmo disco, para a troca ser instantânea e não
  falhar no meio. No Windows o programa aberto prende a pasta: um script espera o app fechar e troca.
  Duas aberturas sem confirmar voltam para a versão de antes, e a versão que falhou fica recusada para
  a madrugada não baixá-la de novo (#686); uma mais nova segue normal. Procura de 6 em 6 horas e só
  instala entre 4h e 5h, com a automática ligada e ninguém trabalhando. Instalado pelo .deb, em
  `/opt`, o app não troca a própria pasta.
- **Configuração.** O JSON é gravado num arquivo ao lado e trocado: um corte de luz não deixa o
  arquivo pela metade. Os tokens das máquinas vão cifrados pelo sistema.
- **Servidor local.** Escuta só em 127.0.0.1. App aberto pelo Finder ou pelo menu do Windows recebe um
  PATH mínimo, então o servidor ganha o PATH do terminal da pessoa (Claude Code, git, Ollama). O
  segredo mestre fica no cofre do sistema em app assinado; em app ad-hoc, num arquivo 0600 na pasta
  de dados, porque o Keychain pede liberação a cada rebuild e o `safeStorage` trava a subida (#878).
  Com o Tailscale, o proxy fala a partir de 127.0.0.1: sem `TRUST_PROXY` o limite de tentativas
  travaria o login de todo mundo; nos outros alcances não se confia em proxy. "Entrar neste
  computador" só vale com o servidor em loopback e sem proxy. As cópias do banco usam `VACUUM INTO`
  no servidor, consistente com os agentes trabalhando, e restaurar guarda o banco de antes como cópia.
- **Segurança.** O Team ID do broto.chat fica no código, e não em configuração, para ninguém trocá-lo
  sem revisão. A pasta que a página pede para abrir tem de bater exatamente com uma da lista, depois
  de resolver `../` e links: uma página comprometida não abre outro arquivo.
- **Janela e página.** O som do sistema das reuniões chega pelo `getDisplayMedia`, que o Chromium
  pede como `display-capture`; o Chromium exige um vídeo junto, que a página descarta.
- **Notch.** O ajudante não recebe sessão, segredo, ambiente nem os argumentos de um pedido (é ali
  que podem estar um caminho, um comando ou um valor). Risco alto, ação que não volta, cofre e
  terminal só abrem o app. Pedido sem versão não se decide no notch: o servidor daria 409 e o notch
  recarregaria o mesmo pedido em laço. O texto escrito no notch nunca vai a registro. O SSE é tido
  como morto sem dado por 70 s (o servidor manda ping a cada 25 s), e o Mac que acorda refaz a
  conexão na hora. O braço direito fala no máximo uma vez a cada tanto: 50 agentes não viram 50
  avisos.
- **Preços** (`provedores.ts`). A tabela é a de preço por milhão de tokens (entrada, saída) das páginas
  de preço de dez/2026, com o Haiku na faixa de até 100 mil tokens; modelo sem preço aparece só em
  tokens, e o limite de gasto estima pelo mais caro da tabela. `VERSAO_PRECOS` muda junto com a tabela.
- **Cores do Broto** (`aparencia.ts`). Os ids e a ordem são os do repositório do mascote; não se
  acrescenta nem se renomeia aqui sem mudar lá (`bun run confere:mascote` acusa).

## O resto do `index.ts` dos tipos (#744)

O `index.ts` dos tipos passou a só reexportar. Os domínios que ainda moravam nele foram, num PR só,
para `workspace.ts` (pessoa, convite, sessão, preferências, workspace, ajustes e SSO), `agente.ts`,
`conversa.ts` (conversa, participante, partes, mensagem, reação, agendada e a contagem da enquete),
`execucao.ts` (execução, evento de entrada, delegação, risco e aprovação), `tarefa.ts` (tarefa,
plano, prova, efeito, rotina e entrega), `memoria.ts` (memória, habilidade, página da wiki e as
habilidades prontas), `maquina.ts` (a máquina e o uso da tela, junto do que já estava lá),
`cofre.ts`, `contasIa.ts` (conta de IA e integração), `eventos.ts` (iniciador, evento e aviso),
`telegram.ts` e `vigias.ts`. Os domínios que importavam o `index.ts` passaram a importar o arquivo
do domínio, e a catraca `dominio-nao-importa-index` ficou vazia.

O porquê dos comentários que saíram:

- Só tipos e constantes puras: nada nos tipos importa Bun, Node ou o DOM.
- A versão de um pedido de ok é calculada pelo servidor sobre o que vai rodar e o que a pessoa vê; a
  decisão leva id e versão, e versão velha é ignorada (#533). Ação que não volta (apagar, dinheiro,
  enviar) é decidida só pelo servidor e pede "segurar para aprovar".
- Execução e pedido de ok de uma conversa de outra pessoa saem vazios para quem não participa (só
  id, estado e agente), e o pedido também para quem não decide (#662).
- Evento da caixa de entrada com chave não entra duas vezes, e vários seguidos viram uma execução.
  Uma delegação guarda os agentes no caminho para barrar ciclos.
- Efeito de ferramenta que escreve é anotado antes de rodar e fechado depois: numa retomada, o que
  já foi feito não se repete, e o que caiu no meio fica incerto.
- `leEstados` lê a linha sem regex com repetição aninhada: a linha vem do agente e pode ser longa.
- O segredo do webhook de uma rotina só vem uma vez; no banco fica o hash.
- O iniciador de uma ação do rastro (#317) só o servidor preenche; `nao_registrado` são os eventos
  de antes da coluna, e nunca se afirma o que não se sabe.
- O valor de um item do cofre nunca sai do servidor para a tela; a credencial de uma conta de IA
  aparece só pelos 4 últimos caracteres, e o token de uma integração só uma vez.
- O uso da tela leva o título só para quem participa da conversa, e a hora vem do servidor.

## O cliente da API por área (#744)

O objeto `api` de `apps/web/src/cliente/api.ts` passou a juntar quatro partes de
`cliente/pedidos/`: `conta.ts` (servidor, conta, pessoas, SSO, importar e exportar),
`conversas.ts` (painel, agentes, conversas, mensagens, voz e reuniões), `trabalho.ts` (execuções,
aprovações, tarefas, rotinas, entregas, contas de IA e integrações) e `administracao.ts`
(provedores, uso, auditoria, memória, habilidades, máquinas, cofre, caixa, wiki, conexões e equipe).
As telas seguem chamando `api.metodo(...)`, e os tipos das respostas continuam em `api.ts`. Pedido
novo vai na parte da área dele.
