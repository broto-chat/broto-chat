# Conectores em outros agentes

Lido em 17/12/2026, só a documentação e o código abertos, para comparar com o broto. Referência de
experiência, nunca fonte de código (ver AGENTS.md).

## openbot (nightly-labs/openbot)

- **O que é cada coisa:** "conector" é uma entrada embutida no app (GitHub, Slack e outros). "Plugin"
  é um pacote com um servidor MCP, as skills dele e o texto da loja, um `plugin.json` por app
  (267 no catálogo).
- **Guia para o modelo:** não tem por app. O `plugin.json` tem texto de loja e exemplos de pedido; as
  notas por fornecedor ficam num README, para gente.
- **Lista grande:** as ferramentas do próprio produto ficam atrás de busca, descrição e chamada, com
  umas 11 sempre à vista. As de MCP vão para cada provedor, que adia do seu jeito. No Claude, a busca
  nativa fica ligada e as ferramentas essenciais vão com `alwaysLoad`.
- **Garantia:** um script no CI valida cada entrada do catálogo (campos, https, forma de entrar,
  nenhum segredo) e recusa catálogo gerado desatualizado. Um orçamento em bytes segura o contexto do
  próprio agente.
- **Avisos que valem para nós:** ferramenta adiada custa uma volta a mais, e o modelo às vezes nem a
  procura. As críticas ficam sempre à vista.

## agentes-chat (agentes-chat/agentes-chat)

- **O que é cada coisa:** "conector" é um servidor MCP ou API que a organização liga uma vez, com
  escopos por agente. O catálogo lista cada ferramenta exposta, e ferramenta fora da lista não chega
  ao modelo. "Plugin" é um programa fixado numa versão e instalado num agente, com um texto `teach`
  que entra no prompt quando ele está pronto.
- **Guia para o modelo:** só nos plugins (`teach`) e no `instructions` do servidor MCP de app
  próprio, cortado em 4.000 caracteres e marcado como texto de fora. Para app do catálogo, o
  `instructions` do fornecedor fica de fora de propósito.
- **Lista grande:** acima de 40 ferramentas ou 100 mil caracteres, o app vira um par buscar e usar
  com BM25 local. No Claude Code, as ferramentas próprias vão marcadas com
  `_meta "anthropic/alwaysLoad"` e o resto espera atrás da busca nativa.
- **Garantia:** testes conferem campos obrigatórios, https e logo de cada entrada; o `tools/list` do
  próprio servidor MCP tem orçamento em caracteres num teste.
- **Avisos que valem para nós:** tirar a busca da lista de ferramentas do Claude Code faz ele listar
  tudo; mudar a lista no meio quebra o cache do prompt; o agente não deve dizer que uma ferramenta
  não existe, e sim o que falta e quem liga.

## O que levamos

- O guia por app, que nenhum dos dois tem para o catálogo (ADR 0171).
- O teto por app para adiar (o broto usa 60 ferramentas no laço próprio, ADR 0041).
- As duas formas de adiar na ponte do Claude Code: busca nativa com `alwaysLoad` nas nossas, ou
  despachante nosso.
- Teste no catálogo, como os dois fazem.
