# 0172. Guia de cada app no catálogo e ferramentas de apps sob demanda na ponte do Claude Code

- Status: proposto (o guia e o Datadog entram agora; a ponte sob demanda vem no PR seguinte)
- Data: 2026-12-17
- Relacionados: 0007 (apps por MCP), 0025 e 0027 (ponte MCP do Claude Code), 0041 (ferramentas de
  conectores sob demanda), 0047 (confiança em ferramentas de apps), 0061 (leituras de apps
  oficiais), 0128 (conectores robustos)
- Pesquisa: `docs/pesquisa/conectores-em-outros-agentes.md`

## Contexto

Num servidor em produção, todo agente que usava o Claude Code parou de responder. O CLI saía com 1
e `duration_api_ms: 0`, e a pessoa via só "não conseguiu terminar". O motivo estava no stdout:

```
Prompt is too long · the request is ~1258408 tokens (limit 1000000)
```

A conversa tinha uns 18 mil tokens. O resto eram definições de ferramentas: a conexão do Datadog
trazia 562 ferramentas, cerca de 1,4 MB. Três coisas se somaram:

1. **O próprio catálogo ligava tudo.** O endereço do Datadog vinha com `?toolsets=all` em todas as
   regiões. Sem o parâmetro, o servidor liga só o grupo `core`.
2. **A ponte do Claude Code não adia nada.** O motor só adia ferramentas de apps no laço próprio
   (0041). Na ponte, o kit vai inteiro (`motor.ts`, "a lista da ponte segue inteira por enquanto
   (#551)"), e o `claudeCode.ts` desliga a busca nativa (`ENABLE_TOOL_SEARCH: 'false'`) porque o
   modelo deixava de ver as ferramentas do broto.
3. **O erro some no caminho.** `classificaSaidaDeCli` guarda o JSON bruto do CLI como mensagem, e o
   relatório de erros corta em 500 caracteres. O JSON começa com campos de uso de tokens, então o
   corte cai antes do motivo.

Faltava também, para o modelo, um texto curto que dissesse o que cada app faz e como usá-lo. Hoje
ele só vê o nome e a descrição de cada ferramenta, e quando elas estão adiadas não vê nada.

## Decisão

### O guia é o plugin do app

- Todo app do catálogo (`CATALOGO_APPS`) tem `guia: { indice, uso }`, obrigatório no tipo.
  - `indice`: uma linha, até 100 caracteres, com o que o app cobre. Vai no prompt como índice, uma
    linha por conexão, no estilo das skills: o modelo sabe que o app existe sem pagar pelas
    definições.
  - `uso`: até 500 caracteres, com como usar e os cuidados. Chega junto com as ferramentas que a
    busca achar daquele app.
- O guia é escrito por nós, a partir da documentação oficial do app. O texto `instructions` que o
  servidor manda não entra para app do catálogo: ele pode falar de ferramentas que deixamos de fora.
  Para app próprio (`mcp`), o índice é o nome da conexão e, se houver, as `instructions` do
  servidor, cortadas e marcadas como texto de fora.
- Teste em `packages/tipos/src/catalogoApps.test.ts`: todo app tem guia dentro dos limites, sem travessão,
  com documentação https, e nenhum endereço do catálogo usa `toolsets=all`.

### O catálogo não liga grupos que ninguém pediu

- O Datadog sai com o endereço padrão (grupo `core`). Outros grupos entram pela pessoa, com
  `?toolsets=` no endereço, só os que o time usa.
- Vale para todo servidor com grupos de ferramentas (GitHub com `X-MCP-Toolsets`, por exemplo): o
  catálogo começa pelo menor conjunto útil.

### A ponte do Claude Code passa a adiar as ferramentas de apps

Duas formas, a escolher medindo no PR seguinte:

- **A: busca nativa do Claude Code.** Ligar `ENABLE_TOOL_SEARCH` e marcar as ferramentas do broto
  com `_meta: { "anthropic/alwaysLoad": true }` no `tools/list` da ponte. As do broto ficam sempre à
  vista (o motivo de termos desligado a busca), e as de apps esperam atrás da busca do próprio CLI.
  Menos código nosso. Precisa confirmar que a versão do CLI que vai na imagem respeita a marcação.
- **B: despachante nosso.** A ponte expõe uma lista fixa: as ferramentas do broto,
  `buscar_ferramentas` (o BM25 de 0041) e `usar_ferramenta(nome, argumentos)`. Funciona em qualquer
  versão do CLI e em outros clientes MCP, e a lista não muda durante a execução (a ponte é HTTP sem
  sessão, com `listChanged: false`).

Nas duas, o que não muda:

- Risco e aprovação são os da ferramenta de verdade, nunca os do despachante ou da busca.
- Só existe o que está no kit da execução, já filtrado pelo acesso do agente. Nome fora do kit é
  recusado sem dizer mais nada.
- Registro, passo na conversa e uso mostram o nome da ferramenta de verdade.

### Proteções em volta

- **Orçamento antes de chamar o CLI:** somar o tamanho das definições que vão à ponte. Acima de um
  teto (perto de 15% do contexto do modelo), adiar sozinho ou falhar com uma mensagem que diga o app
  e o que fazer ("o Datadog tem ferramentas demais; tire grupos do endereço ou o acesso de agentes").
- **Erro legível:** `classificaSaidaDeCli` guarda primeiro o texto do erro (`result`, `error`,
  `errors`) e o JSON depois, e "Prompt is too long" vira um código próprio, com mensagem que diz o
  que fazer.
- **Aviso na tela de Apps:** conexão com mais de 80 ferramentas mostra o total e o tamanho, e sugere
  tirar grupos.
- **Acesso padrão:** um app novo não entra como "escrever" para todos os agentes sozinho.

## Consequências

- Uma conexão nova do Datadog cabe no contexto. Conexões que já existem continuam com
  `toolsets=all` até alguém editar o endereço; o guia do Datadog e `docs/conectores.md` dizem como.
- Um app novo no catálogo não compila sem guia, e o teste segura o tamanho do texto.
- O índice custa uma linha por conexão no prompt, em vez de todas as definições.
- Até o PR da ponte, um agente Claude Code com acesso a um app grande ainda pode estourar o limite.
  A saída é a mesma de hoje: menos grupos no endereço ou menos agentes com acesso.

## Critério de aceite da ponte

Um agente Claude Code com acesso ao Datadog com todos os grupos e ao GitHub precisa responder
normalmente, achar e chamar uma ferramenta do Datadog passando pela aprovação certa, e ter o
`input_tokens` da primeira volta na casa das dezenas de milhares.
