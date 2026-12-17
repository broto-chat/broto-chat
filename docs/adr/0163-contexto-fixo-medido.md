# 0163. O contexto fixo dos agentes é medido e não cresce sem querer

Data: 17/12/2026 · Estado: aceito (continua o ADR 0160)

## Contexto

Todo passo de um agente reenvia o texto do sistema e as definições das ferramentas. Medido hoje, um agente com acesso a tudo leva cerca de 7,3 KB de sistema e 46,5 KB de ferramentas (76) em cada passo; as de gestão (11,5 KB) e de tarefas (8,7 KB) são as maiores. Nada impedia isso de crescer: cada ferramenta nova ou frase a mais no sistema entrava em toda execução, sem ninguém ver.

A próxima economia seria deixar ferramentas nativas pouco usadas atrás da busca, como as dos apps (ADR 0041). Mas o broto não sabia quais ferramentas os agentes usam: os passos guardavam só o título, e os eventos, só comandos. Esconder a ferramenta errada tira uma capacidade do agente, e o próprio Claude Code do broto já não acha ferramenta escondida atrás da busca.

## Decisão

- **Um teste mede o contexto fixo** de um agente com acesso de escrita a tudo, sem memórias, colegas nem apps: os bytes do sistema e das ferramentas, por grupo. Os números ficam em `packages/motor/contexto-fixo.json`. Crescer falha; encolher também, até o arquivo ser regravado (`BROTO_GRAVAR_CONTEXTO=1`), para a mudança aparecer no diff e o revisor ver.
- **Cada passo grava o nome da ferramenta** que chamou (`Passo.ferramenta`). Com algumas semanas disso, decidir o que fica sempre carregado e o que fica sob demanda vira uma consulta, não um palpite.

## Consequências

- Uma ferramenta nova ou um texto maior no sistema pede a atualização do arquivo no mesmo PR.
- A medida deixa de fora o que depende do agente (memórias, colegas, instruções, apps) e o que o provedor acrescenta.
- As ferramentas nativas sob demanda ficam para um ADR próprio, com os números de uso.
