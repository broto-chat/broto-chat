# 0177. Regras do time sempre no contexto

- Status: aceito
- Data: 2026-12-17
- Relacionados: 0099 (trazer e levar o time), 0108 (trazer agentes do Claude Code)

## Contexto

Um time que vem do Claude Code tem um `CLAUDE.md` com regras que valem em toda sessão: formato de
commit, fuso das datas, o que nunca vai para log, produção só de leitura. Aqui ele virava uma página
comum do cérebro. O prompt mostra só o endereço das notas e o resumo das fixadas (até 5), e quem não
tem acesso ao cérebro não vê nem isso. As regras não chegavam ao agente.

## Decisão

1. **Nota "sempre".** Uma nota do cérebro pode ser marcada como regra do time (`sempre`). O título e
   o corpo inteiros entram no prompt de todo agente que a vê pelo setor, mesmo sem acesso ao cérebro,
   antes das instruções do próprio agente.
2. **Teto de 16 mil caracteres somados** (uns 4 mil tokens). Entram primeiro as de todo o time,
   depois as do setor, a mais antiga primeiro. O que passa do teto vai só pelo endereço, e a nota
   avisa na tela que não coube.
3. **Só pessoas marcam e mudam.** O `escrever_nota` de um agente numa nota "sempre" vira proposta,
   que uma pessoa aceita ou descarta, em qualquer tipo de nota.
4. **O `CLAUDE.md` importado chega como regra.** O pacote `broto.time` ganha `sempre` nas memórias
   do time, e a importação do Claude Code o liga. No markdown do cérebro, vai como `always: true`.

## Consequências

- As regras transversais do time valem em toda execução, sem o agente precisar buscar.
- Cada regra custa contexto em toda execução de todo agente: o teto limita o gasto, e a saúde do
  cérebro passa a contar as regras no custo fixo.
