# 0153. Notas das reuniões para o time e os agentes: próximos passos como dado, mudança com diferença, nomes certos, formatos guardados e o resumo de antes

Data: 17/12/2026 · Estado: aceito

## Contexto

As notas da IA eram um texto só:

- os próximos passos não tinham estado, e os agentes não os viam;
- refazer apagava a versão anterior;
- pedir "mais curto" exigia editar à mão;
- nomes que o motor de voz errava ("Lodi" por "Rodi") voltavam em toda reunião;
- a ligação de uma linha com a transcrição era um palpite por palavras em comum;
- não havia nada para preparar a próxima reunião com as mesmas pessoas.

## Decisão

1. **Os próximos passos viram dado** (`reuniao_acoes`). Cada linha "- [ ] Responsável: ação (prazo)" das notas vira uma ação com dono, prazo, feita e tarefa.
   - A caixinha nas próprias notas marca feito, e o texto acompanha.
   - **"Virar tarefa"** põe a ação no quadro de tarefas do workspace, onde os agentes veem e podem pegar.
   - A lista de reuniões mostra os próximos passos em aberto de todas elas.
   - Refazer ou editar as notas refaz as ações e guarda o feito e a tarefa das que continuam.
2. **Mudar as notas com a diferença à vista:** "Encurtar", "Mais detalhes" ou um pedido livre. A IA propõe, a tela mostra o que sai e o que entra, e só "Aplicar" muda.
3. **Nomes certos** (`dicionario_voz`, em IA e uso › Voz):
   - entram no contexto do motor de voz e no pedido das notas ("corrija o que a transcrição ouviu parecido");
   - **"Corrigir um nome"** na reunião troca o nome em palavra inteira na transcrição e nas notas, e põe o nome certo no dicionário.
4. **Cada formato guarda a sua versão** (`reuniao_resumos`): trocar de formato não perde a anterior, e "Outras versões" volta a ela.
5. **O formato vale pela série da agenda.** Um evento repetido do Google (`recurringEventId`) lembra o formato escolhido na última reunião da série.
6. **Notas de antes:** as notas que já existem quando a gravação começa ficam guardadas (`notas_inicio`). O pedido separa "antes" de "durante", e o foco é o que mudou. Os "### " da pessoa ficam como assuntos e o negrito dela não some.
7. **O resumo de antes da reunião:** na agenda, para eventos com outras pessoas.
   - Vem das notas das reuniões dos últimos 90 dias, até 5: da mesma série, com o mesmo título ou com alguém em comum.
   - É uma frase de abertura e até três pontos, em JSON. Fica guardado por 1 hora.
   - Ao gravar aquele evento, ele entra no começo das notas.
8. **Cada tópico das notas cita o momento** da transcrição, como "[12:30]".
   - A marca sai do texto e vira um botão com a hora, que abre a transcrição naquela fala.
   - Sem a marca, segue o palpite por palavras.

## Consequências

- O quadro de tarefas recebe o que a pessoa escolhe das reuniões: as reuniões continuam só de quem gravou, e os agentes não leem as notas, só a tarefa que virou.
- O dicionário vale para o workspace inteiro: qualquer membro põe, e quem cuida dos ajustes tira.
