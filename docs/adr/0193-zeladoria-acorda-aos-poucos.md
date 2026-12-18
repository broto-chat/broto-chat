# 0193. Zeladoria acorda tarefas paradas aos poucos

Data: 18/12/2026 · Estado: aceito (segue as ADRs 0169 e 0188)

## Contexto

A zeladoria manda um recado ao dono de cada tarefa parada (ADR 0169). Numa volta, ela achou 11 tarefas paradas e acordou as 11 no mesmo segundo. Cada recado abre uma execução inteira, com sistema, ferramentas e o diário da tarefa. Cinco terminaram e somaram 1,25 milhão de tokens de entrada, quase tudo o que o time gastou naquele dia. As outras seis falharam: a rajada esgotou o limite da conta, e elas foram contadas como cutucadas mesmo assim.

## Decisão

- Numa volta, a zeladoria cutuca no máximo 2 tarefas paradas (`CUTUCADAS_POR_VOLTA`) e no máximo uma por agente.
- As outras ficam com o achado aberto e entram na volta seguinte, 30 minutos depois.
- Perguntas para pessoas, cópias e espaço seguem como estavam.

## Consequências

- Um acúmulo de tarefas paradas vira algumas execuções por hora, e não uma rajada que esgota o limite da conta e faz as próprias cutucadas falharem.
- Com muitas tarefas paradas, a última pode esperar algumas horas pelo recado. Para tarefa parada há mais de 6 horas, isso não muda nada para quem usa.
