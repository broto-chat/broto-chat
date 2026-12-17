# 0183. Subagentes do Claude Code chegam com acesso e modelo

- Status: aceito
- Data: 2026-12-17
- Relacionados: 0108 (trazer agentes do Claude Code), 0135 (agentes que não travam)

## Contexto

Na importação do Claude Code (0108), a lista `tools` e o `model` de cada subagente caíam em "não
vem". Um revisor feito para só ler (`tools: Read, Grep`) chegava com os acessos padrão, e um dev com
`Bash` chegava sem terminal. Cada agente tinha de ser ajustado à mão depois.

## Decisão

1. **`tools` vira acesso** (`acessosDoSubagente`, puro): `Bash` liga o terminal; `Edit`, `Write` e
   `MultiEdit` dão arquivos para escrever, e `Read`, `Grep` e `Glob` para ler; `WebFetch` e
   `WebSearch` dão a internet para ler. O que não está na lista fica desligado. Sem `tools`, o
   subagente herda tudo lá, e chega com terminal, arquivos e internet aqui.
2. **Um pacote só mexe em terminal, arquivos e internet.** Os acessos de um `broto.time` passam por
   `acessosDoPacote`, que ignora gestão, cofre e o resto: um arquivo importado nunca dá poder de
   gestão nem de cofre. Os outros grupos seguem o padrão do workspace.
3. **`model` vem quando dá.** Com o cérebro da importação no Claude Code, `opus`, `sonnet`, `haiku`
   ou um id `claude-*` viram o modelo do agente; na Anthropic, o apelido vira o id do catálogo. Com
   outro provedor, ou `inherit`, vale o modelo escolhido na prévia.
4. **O que não tem equivalente continua dito.** Ferramentas `mcp__<app>__*` listam o app para
   conectar em Apps, e ferramentas desconhecidas aparecem pelo nome. A prévia mostra, em cada
   agente, os acessos e o modelo que chegam.

## Consequências

- Um time do Claude Code chega com cada agente podendo o que podia lá, sem ajuste manual.
- Importar de novo atualiza esses três acessos se a origem mudou, por cima do que a pessoa ajustou aqui.
