# 0173. Zeladoria limpa o espaço, cuida do cérebro e mostra tudo numa tela

- Status: aceito
- Data: 2026-12-17
- Relacionados: 0148 (trava de disco), 0013 (cérebro do time), 0169 (zeladoria)

## Contexto

A primeira versão da zeladoria (ADR 0169) cuidava de tarefas paradas e de cópias de trabalho
esquecidas. O espaço continuava crescendo por outros caminhos: cópias de tarefas já completas com
algum arquivo solto, ramos locais que já estão no remoto, clones em `compartilhada/repos` que ninguém
usa mais e pastas de agentes arquivados. A trava de disco (ADR 0148) para os agentes quando o disco
enche, mas não diz o que ocupa nem libera nada. O cérebro tem uma visão de saúde que só ajuda quem
lembra de abri-la. E o que a zeladoria fazia não aparecia em lugar nenhum.

## Decisão

**Limpa sozinha, a cada passada, tudo o que não perde nada:**

- **Cópia de tarefa completa** (feita ou arquivada) com mudança sem commit ou commit sem push: o
  trabalho solto vira um commit no ramo local (`wip: guardado pela zeladoria`, no clone
  compartilhado) e a pasta sai. Sem pergunta: nada se perde. Cópia sem tarefa com trabalho solto
  continua indo para o agente e depois para a pessoa, como no ADR 0169.
- **Uma vez por dia em cada disco** (o servidor ou cada máquina), em cada clone de
  `compartilhada/repos`:
  - os registros de cópias que já não existem saem (`worktree prune`);
  - um ramo local que já está no ramo principal do remoto, e que não está aberto em nenhuma cópia,
    é apagado;
  - um clone sem cópia aberta, sem nada fora do remoto, sem mudança e sem uso há 30 dias
    (`FETCH_HEAD`, `HEAD` e `index` sem mudar) é apagado: dá para clonar de novo, e
    `preparar_copia` faz isso sozinho;
  - o resto passa por `git gc --auto`.

  O uso do clone é lido antes de qualquer comando git, e o roteiro usa
  `git --no-optional-locks status`, que não regrava o `index`. Assim a própria zeladoria não renova
  a data de uso de um clone, e não disputa trava com um agente trabalhando nele.
- **No banco**: achado resolvido há mais de 90 dias e medição de agente que já não existe saem.

**Mede o espaço** de cada pasta de agente, inclusive dos arquivados, no máximo a cada 6 horas:
cópias de trabalho, a pasta inteira, a pasta compartilhada e o disco livre (tabela
`zeladoria_pastas`). O roteiro só mede.

**Avisa sem acordar o modelo.** O Zeca manda uma mensagem direta, escrita pelo código, para quem
cuida dele:

- **Disco apertado** (menos de 5 GB ou de 10% livres) no servidor ou numa máquina: o que mais ocupa,
  agente por agente, e a pasta compartilhada. No máximo uma vez por dia, enquanto durar. É um aviso
  antes da trava, não no lugar dela.
- **Cérebro** com notas vencidas, ligações quebradas ou notas vazias, pela mesma saúde do ADR 0013:
  no máximo uma vez por semana, enquanto durar.

**Pergunta o que não volta.** A pasta de um agente arquivado há 30 dias, ocupando 1 MB ou mais,
vira uma pergunta do Zeca para quem cuidava do agente: continuar mantém a pasta por 90 dias,
descontinuar apaga os arquivos dele (sem tocar na pasta compartilhada), e depois pergunta de novo em
2 semanas. Apagar só acontece com o toque da pessoa.

**Uma tela: Trabalho › Organização** (`trabalho-organizacao` no mapa). Ela mostra o que espera
decisão, o que está com os agentes e até quando, o que ficou para depois, o espaço de cada pasta e o
que a zeladoria fez (pela auditoria `zeladoria.*`). O botão de ligar e desligar fica ali e pede a
permissão de mudar os ajustes. Religar desarquiva o zelador, se ele foi arquivado.

## Consequências

- O espaço que nada usa volta sozinho, todos os dias, sem ninguém pedir e sem perder trabalho.
- Quem cuida do time sabe o que ocupa o disco antes de a trava parar os agentes.
- Cada máquina roda um roteiro de medição a cada 6 horas por agente e um de arrumação por dia. O
  `du` numa pasta grande leva alguns segundos.
- O roteiro de arrumação só olha `compartilhada/repos`. O resto da pasta compartilhada (dados,
  ferramentas) é dos agentes e fica como está.
- Ficam para depois o resumo semanal e o julgamento por modelo de uma tarefa substituída por outra.
