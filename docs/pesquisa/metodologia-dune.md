# A metodologia do Dune e o que serve ao broto.chat

Pesquisa de 17/12/2026. O Dune é o framework interno do app de computador do Grok Bot, criado por
Lauren Tan (@poteto). Ele é fechado: não há código, e ela mesma diz que ele é "mais uma coleção de
ideias e princípios". O que dá para usar são as regras e o raciocínio, que ela contou em palestras,
entrevistas, posts e no pstack (plugin de skills dela, MIT).

## Resumo

O broto.chat já chegou sozinho à mesma base: o contrato (`broto.json`), a catraca, as fronteiras, as
provas, a correção que vira regra, os níveis de confiança e o explorador de versão (ADRs 0087 a 0094)
são, quase um a um, a metade "processo" do Dune. O que falta é a metade "forma do código":

1. **Arquivos-deus.** O Grok Bot tinha 8 arquivos com mais de 10 mil linhas antes do Dune. Nós temos
   `apps/server/src/app.ts` com 8.205 linhas e 253 rotas, tocado por 58 dos últimos 200 commits.
2. **`useEffect` liberado:** 142 usos em 77 arquivos de `apps/web/src`.
3. **Comentários liberados:** cerca de 4.200 linhas de comentário em 374 arquivos.
4. **Verificação feita pelo próprio autor:** no Dune, só vale o veredito de um agente que não
   escreveu o código.

## A metodologia em uma página

**Premissa.** Todo contribuidor é um agente que vê só os arquivos que abriu, copia o exemplo mais
perto e pega o caminho mais curto que compila. Então o repositório é desenhado para que o caminho
curto seja o certo, e para que uma mudança que parece certa vista de um arquivo seja certa para o
repositório inteiro.

**Ordem de imposição** (post dela de 07/12/2026, do mais forte ao mais fraco):

1. forma do código: tipos, estados impossíveis de representar, codemods, apagar código morto;
2. análise estática: lint próprio, fronteiras de import, export sem uso;
3. testes: integração e ponta a ponta antes de unitário, testes de propriedade;
4. métodos formais (TLA+ e Lean, em casos pontuais);
5. tempo de execução: asserções, flags, canário;
6. ciclo: portões no CI, evals;
7. julgamento do agente: regras em texto, skills e revisão, só para o que nada acima resolve.

**As cinco regras de desenho do Dune** (slide de workshop, contado por terceiros):

1. O caminho convencional pede menos decisões que o atalho.
2. Dependência proibida falha na máquina, não num aviso de texto.
3. Todo estado durável tem um único escritor óbvio.
4. Trabalho novo cria arquivos isolados em vez de mexer em raízes compartilhadas: nada de arquivo-deus,
   `switch` central ou registro que toda função edita.
5. Exceção é estreita, explícita e revisada como mudança de arquitetura, nunca escondida em comentário.

**Forma concreta do Dune:**

- duas pastas no topo, `electron-main` e `electron-renderer`, sem import entre elas (o motivo: código
  do processo principal na tela causava travadas);
- uma pasta por função, descoberta por convenção de nome, e um só jeito certo de escrever cada coisa;
- framework e produto separados, e o framework nunca importa o produto;
- `useEffect` proibido no código de produto: só as APIs do framework usam;
- cerca de 99% dos comentários proibidos, porque o agente usa comentário para justificar remendo.

**Processo:**

- regra nasce depois que o mesmo erro aparece duas vezes;
- a mensagem do lint diz o que usar no lugar;
- regra nova sobre padrão comum só falha quando a mudança acrescenta casos (a nossa catraca);
- cada checagem nova é provada contra um erro real do passado;
- a revisão humana virou amostragem: ela lê o que entrou, e cada cheiro repetido vira refatoração ou
  lint;
- a verificação é o app rodando, pilotado pelo agente, com um mapa de funções do ponto de vista de
  quem usa;
- o merge exige um verificador que não é o autor, com veredito preso ao patch;
- a cada versão, um agente faz fuzz do app e cada bug vira PR;
- migração: mudar todos os chamadores e apagar a API velha na mesma leva, sem camada de
  compatibilidade.

**Números** (ditos por ela, sem auditoria):

- o time faz 11 mil PRs por mês com revert estável em cerca de 0,5%;
- foram mais de 600 PRs para migrar o Grok Bot para o Dune;
- cerca de 70% dos tokens vão para verificação.

Para comparar, o broto.chat teve 1 revert em 559 commits nos últimos 30 dias.

## O que já temos

| Do Dune | No broto.chat |
| --- | --- |
| Lint com mensagem de como corrigir | `regras` do `broto.json`, cada uma com `mensagem` |
| Regra sobre padrão comum só barra casos novos | `broto.catraca.json` (ADR 0087) |
| Dependência proibida falha na máquina | `scripts/fronteiras.ts` entre pacotes |
| Remendo com timer vira lint | `timer-zero`, `checagem-desligada`, `sem-any`, `todo-sem-dono` |
| Nada de prosa solta | `markdown-fora-de-docs`, `adr-citado-no-codigo` |
| Correção repetida vira regra | ADR 0091 e a ferramenta `adicionar_regra` |
| Mapa de funções e app rodando como prova | `docs/mapa-de-funcoes.json` e `bun run prova` (ADR 0088) |
| Agente confere antes do PR | `verificar_projeto` e o portão do `gh` (ADR 0089) |
| Escada de confiança e revert como métrica | `confianca.nivel` e prontidão em 30 dias (ADR 0092) |
| Uma cópia por trabalho, agentes em paralelo | `preparar_copia` com worktree (ADR 0093) |
| Fuzz a cada versão | explorador de versão (ADR 0094) |

## O que podemos usar, por ordem de retorno

### 1. Regras novas no contrato (baixo custo, efeito imediato)

Todas entram com `bun run verificar --adotar <id>`: o legado fica na catraca e só código novo é
barrado.

- **`sem-useEffect`** em `apps/web/src` e `apps/mobile/src`, fora de uma pasta de ganchos sancionados
  (por exemplo `apps/web/src/ganchos/`). Antes da regra, criar os ganchos que cobrem os usos de hoje:
  assinar evento, carregar dado, foco e rolagem. Quem concentra mais usos: `ui/Broto.tsx` (11),
  `telas/Conversa.tsx` (7), `Casca.tsx` (6). Mensagem: "useEffect só dentro de ganchos/. Use
  useEstado, useCarrega ou useAssina; falta gancho? Ele entra em ganchos/."
- **`sem-comentario`** (adotada em 17/12/2026, 5.104 casos em 429 arquivos na catraca): nenhum comentário novo em
  `apps/`, `packages/` e `scripts/`, fora de testes. Comentário de linha, de bloco, JSDoc, de fim de
  linha e de JSX. O que era relevante tem lugar próprio: regra de negócio em `docs/`, decisão em ADR,
  o que não pode quebrar em teste ou regra do `broto.json`. Na limpeza do legado, os comentários que
  guardam uma razão de segurança (por exemplo `apps/server/src/limite.ts` e `apps/server/src/scim.ts`)
  viram teste antes de sair.
- **Estender `timer-zero`** para `requestAnimationFrame` e `requestIdleCallback`, os outros remendos
  de ordem citados por ela. Temos 9 `requestAnimationFrame` na web: alguns são animação legítima (o
  mascote), então a regra exclui `packages/mascote` e `ui/Broto.tsx`.
- **`arquivo-grande`**: uma regra de tamanho (por exemplo 800 linhas) com catraca. O motor do contrato
  hoje conta ocorrências de padrão; contar linhas pede um `tipo` novo em `packages/tipos/src/contrato.ts`.

### 2. Prova da regra e exceções com prazo (custo baixo, no motor do contrato)

- **Toda regra prova que pega um erro real.** Campo `exemplo` em cada regra do `broto.json`, com um
  trecho que deve casar e um que não deve. O `bun run verificar` confere os dois. Impede regra com
  regex quebrada que nunca dispara (o risco que o ADR 0087 já cita com `\b`).
- **Exceção com motivo e validade.** As `EXCECOES` de `scripts/fronteiras.ts` já têm `motivo`; falta
  `ate` (data). Vencida, a verificação falha. O mesmo vale para exceções futuras de regra.
- **Tabela regra → quem impõe** no AGENTS.md, como o `/correct` dela pede: cada regra em texto aponta
  para a checagem que a impõe, ou fica marcada como "só julgamento".

### 3. Fronteira main e tela no app de computador (custo baixo)

`apps/desktop/src` mistura processo principal, preloads e janelas na mesma pasta. Hoje os preloads só
importam `electron`, o que está certo, mas nada garante. Em `scripts/fronteiras.ts`, uma fronteira por
arquivo: `preload*.ts` só importa `electron` e `@broto/tipos`. Melhor ainda, separar em
`apps/desktop/src/principal/` e `apps/desktop/src/preload/`, como o Dune faz. A web já não pode
importar o desktop.

### 4. Quebrar os arquivos-deus (custo alto, maior retorno)

A regra 4 do Dune ("trabalho novo cria arquivos isolados") ataca exatamente onde os nossos agentes
mais colidem:

| Arquivo | Linhas | Commits entre os últimos 200 |
| --- | --- | --- |
| `apps/server/src/app.ts` | 8.205 | 58 |
| `packages/tipos/src/index.ts` | 2.371 | 44 |
| `packages/motor/src/ferramentas.ts` | 3.509 | 37 |
| `apps/web/src/api.ts` | 978 | 35 |
| `packages/db/src/index.ts` | 4.631 | 28 |
| `apps/web/src/demo/servidor.ts` | 5.772 | 25 |

Com 50 agentes em paralelo (ADR 0093), cada um desses é conflito de merge e contexto desperdiçado. O
caminho:

- **Rotas por pasta.** `apps/server/src/rotas/<area>/*.ts`, cada arquivo exporta as rotas dele, e um
  registro descobre os arquivos pela convenção do nome. `app.ts` só monta. Função nova não toca
  `app.ts`.
- **Ferramentas do motor por arquivo**, com o mesmo registro por convenção.
- **Tipos por domínio** em `packages/tipos/src/<dominio>.ts`. Já começou: `voz.ts`, `icone.ts` e
  `computador.ts` estão separados.
- **Migração como ela fez:** um domínio por PR, chamadores migrados e o caminho velho apagado no mesmo
  PR, sem reexportar para compatibilidade. Depois, `arquivo-grande` com catraca impede que volte a
  crescer.

Isso merece um ADR próprio, com a convenção de pastas e do registro.

### 5. Verificador independente no merge (custo médio, no motor)

Hoje (ADR 0089) quem verifica é o próprio agente autor. No pstack, a regra é "CI verde e bot
aprovando não são veredito": o merge pede um verificador que não escreveu o código. Ele roda os
portões de novo, prova o comportamento no app e audita o diff desconfiando da descrição. E pede o
veredito preso ao patch, não ao commit: com `git patch-id`, um rebase limpo não invalida a
verificação, e uma mudança no conteúdo invalida. Proposta: o nível 2 do ADR 0092 passa a exigir uma
verificação feita por outro agente, registrada no evento `contrato.verificado`.

### 6. Mapa de funções com o "como pilotar" (custo baixo)

O mapa dela tem, para cada tela, quatro partes: sub-funções, como chegar lá (do ponto de vista de quem
usa), como pilotar com a ferramenta e pegadinhas. Hoje o nosso `docs/mapa-de-funcoes.json` diz o que
é cada tela. As convenções dela que valem para `bun run prova` e o explorador de versão:

- seletores por papel e `data-acao` em vez de coordenada;
- esperar a tela assentar em vez de dormir;
- conferir o efeito (o dado mudou no servidor), não só o print;
- prova "abriu, olha" não conta.

### 7. Para os agentes que rodam no broto (produto)

O broto vende o mesmo contrato para os projetos dos clientes. O que dá para levar:

- **Contrato inicial com as regras de agente.** O `broto.json` que nasce num projeto de cliente já
  vem com as regras que valem em qualquer base: sem `any`, sem checagem desligada, sem timer zero,
  sem TODO solto, sem comentário novo.
- **"Nas suas palavras".** Antes de um trabalho longo, o agente repete o objetivo com as próprias
  palavras. É a skill favorita dela, e é barato pôr no prompt de quem roda comandos.
- **Avaliação cega de habilidades.** Para comparar versões de prompt e habilidade dos agentes do
  broto: o candidato não sabe que é avaliado, o juiz é de outro fornecedor, a ordem A/B se inverte,
  há ao menos duas rodadas, e a adesão é conferida no rastro, não no que o agente diz de si.

### 8. Usar o pstack direto (opcional)

No Claude Code: `/plugin marketplace add cursor/plugins` e `/plugin install pstack@cursor-plugins`.
As skills mais úteis para nós são `/correct`, `/no-comments` e `/interrogate` (modelos diferentes
tentando quebrar o diff). É MIT e é ferramenta de desenvolvimento, não entra no produto. Pela regra
"código nosso", nada dele é copiado para o repositório: as ideias entram como regras e ADRs nossos.

## O que não vale trazer

- **Planejamento zero** ("a melhor especificação é código"): funciona num time com a cultura dela.
  Aqui os ADRs são o registro do porquê e continuam.
- **Métodos formais** (TLA+, Lean): só se surgir um caso como o dela (notificação entre aparelhos).
  O notch, com estados e eventos, é o candidato mais perto, mas um diagrama de estados testado já
  cobre.
- **Ferramentas de terceiros citadas na reconstrução** (dependency-cruiser, eslint-plugin-boundaries,
  anti-slop): o `fronteiras.ts` e o `broto.json` já fazem o papel sem dependência nova.

## Estado em 17/12/2026

### O que entrou

| PR | O que entrou | ADR |
| --- | --- | --- |
| #727 | `sem-comentario`, `remendo-de-ordem`, exemplos obrigatórios em toda regra, `arquivo-grande`, validade nas exceções, fronteira dos preloads | 0159 |
| #728 | regras de pasta dentro de cada app, desktop em `principal/` e `preload/`, tipos por domínio, `.quente.ts` | 0157 |
| #729 | zero `useEffect` no web, ganchos nomeados pelo que fazem, sem escape genérico | 0164 |
| #730 | rotas do servidor por pasta (registro gerado), timers do servidor encerrados nos testes | 0165 |
| #731 | verificador independente, veredito preso ao `patch-id` | 0156 |
| #733 | desempenho medido com catraca, pilotagem por função no mapa | 0158 |
| #735, #737 | web por funções: `cliente/`, `primitivas/`, `comum/`, `ganchos/`, `funcoes/`, `casca/` | 0167 |
| #741 | testes não sujam o temporário nem dependem do disco da máquina | 0170 |

### O que falta, e por quê

Cada item tem uma issue com o detalhe, a ordem e o critério de pronto.

- **#742, `app.ts` em rotas por pasta.** Ainda tem cerca de 8.500 linhas e 268 rotas. É a raiz que
  mais colide entre agentes em paralelo.
- **#743, comentários antigos.** Cerca de 5.300 na catraca. Enquanto existirem, o vizinho de um
  arquivo novo ainda ensina o padrão velho. Os que guardam razão de segurança viram teste antes de sair.
- **#744, arquivos grandes.** `db/index.ts`, `ferramentas.ts`, `motor.ts`, `demo/servidor.ts` e o resto
  de `tipos/index.ts`. Mesmo motivo do `app.ts`.
- **#745, app de celular.** 17 `useEffect` e a estrutura antiga, porque ele não pode importar os
  ganchos da web.
- **#746, motor do mascote.** Cerca de 240 alocações por quadro; a correção é no repositório de origem.
- **#747, desempenho no CI.** A medida só roda quando alguém lembra; o bundle está perto da folga.
  Mais dois erros que a prova achou.
- **#748, verificador.** Acionar sozinho, guardar vereditos no banco, mostrar no painel.
- **#749, projetos de clientes.** Contrato inicial com as regras de agente, exemplos obrigatórios,
  "nas suas palavras", avaliação cega, número de regras como métrica.
- **#750, verificação.** Diagrama de estados testado do notch e testes de propriedade na lógica pura.

## Fontes

- Post de lançamento do Grok Bot: https://x.com/poteto/status/2087227636590465030
- Ordem de imposição em 7 níveis: https://x.com/poteto/status/2130046873268334977
- Proibição de comentários: https://x.com/poteto/status/2093151162333880463
- Revisão por amostragem e lint: https://x.com/poteto/status/2092512896408592713
- pstack (MIT): https://github.com/cursor/plugins/tree/main/pstack
- Exemplo de skill de verificação: https://github.com/poteto/verification-skill-example
- Palestra AI Engineer: https://speakernotes.dev/video/all-code-is-slop-except-mine-lauren-tan-spacexsi-O_zcc6Xl12g
- Transcrições (compilação não oficial): https://poteto.fyi/en/interviews/
- Resumo do workshop: https://skills.tenten.co/en/docs/skills-atlas-lauren-tan-agent-trust
- Fluxo do pstack: https://developer.tenten.co/pstack-verification-agent-merge
- Números de PR e comentários: https://xiaohu.ai/en/article/lauren-tan-agent-code-quality/
- Reconstrução de terceiro (as cinco regras): https://github.com/Dahhrk/dark-factory/blob/main/docs/dune-method.md
- Perfil por Matt Van Horn: https://x.com/mvanhorn/article/2111481455906103390
