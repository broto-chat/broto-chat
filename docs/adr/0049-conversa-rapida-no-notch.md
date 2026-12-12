# 0049. Conversa rápida no notch: duas mensagens novas na ponte e o texto digitado que nunca vira segredo

- Status: proposto
- Data: 2026-12-12
- Tarefa: #777 (spec de design aprovada pela Duda). Estende o ADR 0039.

## Contexto

A aba "Conversa rápida" do notch tem um campo para falar com a Seiva sem abrir o app. É a primeira
vez que o ajudante Swift recebe **texto livre digitado pela pessoa**. Até aqui ele só mostrava o que
o Electron mandava e devolvia cliques (permitir, recusar, abrir), todos com id e versão, nunca texto.

Texto livre abre três riscos que os cliques não tinham:

- a pessoa pode digitar ou colar uma senha, uma chave ou um token, e "segredos nunca passam pelo
  modelo";
- o texto pode ficar guardado em algum lugar (disco, log, histórico de campo, área de transferência);
- o ajudante poderia virar um segundo cliente do servidor, com sessão própria, o que o ADR 0039
  proíbe.

## Decisão

### 1. Duas mensagens novas, na versão 1 da ponte

Ajudante e app saem no mesmo pacote, então não há versão nova da ponte: são tipos novos dentro do
`v: 1`. Cada linha segue as regras de sempre (uma linha de JSON, `v` conferido primeiro, campo a
mais derruba a mensagem, sem caractere de controle, limite em unidades UTF-16 igual nos dois
lados).

- **`falar` (ajudante → app):** `{"v":1,"tipo":"falar","n":1,"texto":"..."}`.
  - `n`: inteiro de 1 a 1 000 000, contador do ajudante, para casar a resposta.
  - `texto`: 1 a 1000 unidades, uma linha, sem caractere de controle.
  - **Sem destino.** Não há campo de conversa, agente nem workspace: o ajudante não escolhe para
    onde o texto vai. `conversa`, `agente`, `workspace` ou qualquer outro campo derrubam a
    mensagem.
- **`fala` (app → ajudante):** `{"v":1,"tipo":"fala","n":1,"estado":"...","texto":"..."}`.
  - `estado`: `enviando` (o app recebeu e está mandando), `respondeu` (a Seiva respondeu), `recusada`
    (o texto parecia segredo e não foi enviado) ou `erro` (sessão, permissão, rede; o ajudante
    oferece abrir o app).
  - `texto` só existe em `respondeu` (1 a 600 unidades, uma linha: o app tira quebras de linha e
    corta com "…"; a resposta inteira fica no app). Nos outros estados, `texto` derruba a mensagem.
    Em `recusada` e `erro` não vai a mensagem do servidor, só o estado (como em `decisao`, ADR 0039).
  - Só uma por vez: enquanto houver um `n` sem resposta, o campo fica desligado.

Lista no `LIMITES_NOTCH`, em `packages/tipos/src/notch.ts`, e espelho em `Protocolo.swift`.

### 2. Para onde o texto vai (só o app sabe)

- O app (Electron) tem a sessão. Ele manda o texto ao servidor numa **conversa única "Conversa
  rápida" com a Seiva**, do workspace que está aberto no app. Quem cria e acha essa conversa é o
  **servidor**, por uma rota própria, uma por pessoa e workspace. O app nunca procura conversa por
  título.
- A mensagem leva `onde: 'notch'` no rastro, como a aprovação (ADR 0039). Hoje `onde` só existe na
  rota de aprovação; a rota da mensagem precisa aceitá-lo e gravá-lo (trabalho do servidor, issue
  própria).
- A resposta volta pelo fluxo de eventos que o app já lê. O servidor filtra por pessoa como em todo
  lugar (#593). O app só repassa ao ajudante o texto curto e o estado.
- Aprovação que a Seiva pedir nessa conversa segue o fluxo de sempre: aparece como pedido no notch,
  risco alto abre o app, e tudo vale como no app. A conversa rápida **não dá poder extra** à Seiva.

### 3. Segurança do texto digitado

1. **Só em memória do ajudante.** O texto do campo vive em uma variável e some ao enviar, ao fechar
   o notch ou ao encerrar o ajudante. Nunca vai a disco: sem rascunho salvo, sem `UserDefaults`, sem
   restauração de estado, sem histórico de desfazer entre aberturas. O ajudante não escreve na área
   de transferência.
2. **Sem rastro do conteúdo.** Nem o ajudante nem o app registram o texto em log, no registro de
   erros, em telemetria ou no motivo de uma recusa. O erro da ponte para `falar` inválida é só
   `invalida` ou `longa`, sem eco da linha. O app descarta o texto da memória assim que o servidor
   responde ou falha.
3. **Aviso fixo sobre o cofre.** O campo mostra sempre, sem poder fechar: "Não digite senhas nem
   chaves aqui. Segredos ficam no cofre." Não é um aviso de primeira vez.
4. **Envio desligado se o texto parece segredo.** Uma regra só (abaixo), nos **dois lados**:
   - o ajudante desliga o botão de enviar enquanto o texto casar (a cada tecla e ao colar), para a
     pessoa ver antes de enviar;
   - o app **confere de novo** ao receber `falar`, sem confiar no ajudante. Se casar, não envia,
     descarta o texto e responde `fala` com `recusada`. Quem decide é o app.
5. **Ajudante sem rede.** Continua sem rede e sem sessão (ADR 0039). O WKWebView não carrega nada de
   fora. O texto da resposta é inserido como **texto** (`textContent`), nunca como HTML.
6. **O servidor continua sendo a regra.** O app fala com o servidor como a pessoa, com a sessão
   dela: mesmas permissões, mesma auditoria, `onde: 'notch'`. Sem sessão, `erro` e o app abre.
7. **Sem fila.** Se não há sessão no app, o campo mostra o estado de erro em vez de
   guardar o texto para depois: nada fica na fila.

### 4. A regra "parece segredo"

Função pura `pareceSegredo(texto)` em `packages/tipos` (o app e o resto do repositório já têm listas
parecidas em `cerebro.ts`, `logSeguro.ts` e `motor/barra.ts`: a implementação junta tudo em uma
só, sem criar uma quarta) e o espelho em Swift. Casa, em qualquer ponto do texto:

- chave com prefixo conhecido (`sk-`, `sk-ant-`, `gh[pousr]_`, `github_pat_`, `xox[abprs]-`,
  `AKIA…`, `AIza…`);
- cabeçalho `Authorization:` ou `Bearer` seguido de token;
- bloco `-----BEGIN … PRIVATE KEY-----`;
- JWT (três trechos base64 separados por ponto, o primeiro começando em `eyJ`);
- par rótulo e valor com `senha`, `password`, `token`, `chave`, `secret` ou `api key` seguido de `:`
  ou `=` e um valor sem espaço (a frase "qual a senha do wifi?" não casa);
- "minha senha é …" e variações (`a senha é`, `my password is`);
- número de cartão: 13 a 19 dígitos, com espaços ou traços, que passam na conferência de Luhn;
- palavra única de 32 ou mais caracteres, sem espaço, de `A-Za-z0-9_+/=-`, com pelo menos 3 das 4
  classes (maiúscula, minúscula, dígito, símbolo) e que não comece com um prefixo de id do
  próprio produto (`ag_`, `ok_`, `ex_`).

Na dúvida, bloqueia: falso positivo custa pouco (a pessoa reescreve ou usa o app), falso negativo
custa uma chave num modelo. A regra é lista fechada e testada, não uma tentativa de ser perfeita.
O app é a barreira final; a do ajudante é só para avisar cedo.

### 5. Testes (a v1.json lida pelos dois lados)

A implementação acrescenta ao `apps/desktop/notch/protocolo/v1.json`, e os dois testes (TypeScript e
Swift) já leem o arquivo:

- `entrada.validas`: `fala` em cada `estado`, com `texto` só em `respondeu`;
- `entrada.invalidas`: `respondeu` sem `texto` ou com `texto` vazio; `enviando` ou `recusada` com
  `texto`; `estado` desconhecido; `n` ausente, zero ou texto; `texto` com quebra de linha; `texto` de
  601 unidades; campo extra (`conversa`);
- `saida.validas`: `falar` com `n` e `texto`;
- `saida.invalidas`: sem `n`, sem `texto`, `texto` vazio, `texto` número, com quebra de linha, de
  1001 unidades; com `conversa`, `agente` ou `workspace`; e `fala` no sentido errado (é de entrada);
- uma seção `segredos` com `parecem` e `naoParecem`, lida pelos dois testes: um exemplo para cada
  item da lista do passo 4, **montado em pedaços no teste** (prefixo mais repetição) para o arquivo
  não conter nada com cara de chave de verdade, e frases normais que não podem casar ("Marca a
  reunião de amanhã às 9h", "Qual a senha do wifi do escritório?", "Abre https://exemplo.com/a/b").

Além disso, testes do app: texto que parece segredo não chega ao servidor (a busca falsa não é
chamada) e volta `recusada`; ajudante que manda `falar` com destino derruba a mensagem; sem sessão
volta `erro` sem guardar o texto; um `n` por vez; nada do texto aparece no log (o teste captura o
log); resposta com HTML é mostrada como texto.

### 6. Fora do escopo

Anexos, voz, várias conversas, escolha de agente e histórico de conversas no notch. O notch tem uma
conversa só, com a Seiva; o resto é o app.

## Consequências

- O ajudante passa a segurar texto livre, mas só na memória, sem rede e sem destino próprio. O pior
  que um ajudante comprometido consegue é mandar texto à Seiva, como a pessoa, com a mesma regra de
  segredo conferida no app.
- Duas mensagens a mais na ponte e uma regra de segredo duplicada em Swift, mantida igual por uma
  lista de exemplos que os dois lados leem.
- O servidor ganha uma rota para achar ou criar a "Conversa rápida" e passa a aceitar `onde` na
  mensagem: issue para o dono do servidor.
- A regra de segredo vira a única do repositório se a implementação juntar as três listas de hoje.

## Alternativas descartadas

- **O ajudante falar direto com o servidor:** contraria o ADR 0039 (sem sessão, sem segredo, sem
  rede).
- **Só o ajudante conferir o segredo:** ele roda fora do processo do app e não é de confiança para
  isso; o app confere de novo.
- **Texto com quebra de linha:** abriria o campo para colar trechos longos (logs, chaves de várias
  linhas). Para isso há o app.
- **Mandar o `texto` do erro do servidor ao ajudante:** a mensagem pode ter dados; só o estado vai.
- **Nova versão da ponte (`v: 2`):** ajudante e app saem juntos no mesmo zip, então tipos novos no
  `v: 1` bastam. Se um dia o ajudante puder ficar mais velho que o app, o `pronto` passa a listar
  recursos.
