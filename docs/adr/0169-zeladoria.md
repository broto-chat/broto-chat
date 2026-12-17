# 0169. Zeladoria: o time se arruma sozinho e pergunta só o que é decisão de alguém

- Status: aceito
- Data: 2026-12-17
- Relacionados: 0017 (caixa de entrada do agente), 0022 (braço direito), 0093 (uma cópia por trabalho), 0121 (pede você)

## Contexto

Com muitos agentes trabalhando, a bagunça cresce sem ninguém pedir. Cada trabalho que muda código
cria uma cópia em `trabalhos/` (ADR 0093), e ela só sai se o agente lembrar de rodar
`remover_copia`. Uma tarefa fica em "fazendo" depois que o trabalho falhou, foi parado ou acabou sem
fechar, e ninguém percebe. Uma tarefa em revisão espera dias. Hoje alguém precisa notar e pedir ao
braço direito que arrume: manutenção humana para algo que o sistema já sabe ver.

Arrumar sozinho tem um limite: apagar trabalho não salvo ou encerrar uma tarefa é decisão do dono
dela, não de uma varredura.

## Decisão

**Uma varredura em código, sem modelo.** `Zeladoria` (`packages/motor/src/zeladoriaMotor.ts`) passa
por cada workspace a cada 30 minutos, no relógio do servidor. Ela é barata e não depende do modelo
para acontecer. As regras são funções puras em `packages/motor/src/zeladoria.ts`, com os prazos em
constantes.

**O que ela olha nesta primeira versão:**

- **Tarefas.** Parada: em "fazendo", sem trabalho na fila, rodando ou esperando, há 6 horas, com o
  porquê (o último trabalho falhou, foi parado, acabou sem fechar ou nunca rodou) e os itens abertos
  do plano. Esquecida: em revisão há 3 dias, ou atribuída e sem começar há 14.
- **Cópias de trabalho** dos agentes com terminal. Um roteiro de shell só de leitura lista cada pasta
  de `trabalhos/` com arquivos sem commit, commits que nenhum ramo remoto tem e a hora do último
  commit, e limpa os registros de worktree de pastas que já não existem. A cópia se liga ao trabalho
  pelo começo do id da execução, que `preparar_copia` põe no nome. A máquina desligada ou com Windows
  fica para a próxima passada.

**Três níveis de ação:**

1. **Faz sozinha o que não perde nada.** Uma cópia sem mudança e com tudo no remoto, de um trabalho
   que acabou há um dia (ou sem trabalho conhecido e sem commit há 7 dias), e cuja tarefa não está
   aberta, sai com `git worktree remove` sem `--force`: se algo mudou no meio, o git recusa. Cópia de
   tarefa ainda aberta fica, porque a próxima sessão pode voltar a ela.
2. **Manda um recado ao agente dono**, uma vez, com um dia de prazo: termine a tarefa ou diga num
   comentário por que ela não faz mais sentido; salve a cópia com commit e push ou remova. Vai para a
   caixa de entrada dele (ADR 0017), ligado à tarefa.
3. **Pergunta a uma pessoa** depois do prazo, ou direto quando é uma tarefa esquecida: continuar,
   descontinuar ou deixar para daqui a 2 semanas. A pessoa é quem criou a tarefa, ou quem cuida do
   agente.

**O zelador.** Quem pergunta é um agente com nome de gente, "Zeca", função "Zeladoria", criado na
primeira passada com o cérebro do braço direito e cuidado pela mesma pessoa. Ele não lê, não navega e
não lembra: só conversa e aplica a decisão. Ele pergunta com `perguntar` na conversa direta com a
pessoa, então o cartão aparece no "Pede você" (ADR 0121), no celular e no notch como qualquer
pergunta. Arquivar o zelador desliga a zeladoria e ela não o recria
(`ajustes.zeladoria = { ligada: false }`).

**A decisão é aplicada em código, nunca pelo texto do modelo.** `decidir_zeladoria` está no grupo de
acesso `zeladoria`, que não aparece na tela e só o zelador recebe ao nascer. Mesmo assim, ela confere
que quem chama é o zelador do workspace. A ferramenta não recebe a decisão: ela procura, na mesma
execução, o cartão do `perguntar` respondido com o texto exato guardado no achado e as três opções
fixas, e lê o que a pessoa tocou. Pergunta com outro texto, opções trocadas ou resposta fora da lista
não mudam nada. Isso também separa dois achados que a caixa juntou numa execução só.

- **Continuar**: o agente dono recebe o pedido para retomar, e a zeladoria espera 3 dias antes de
  olhar de novo.
- **Descontinuar**: a tarefa sai do quadro com um comentário dizendo quem decidiu. Na passada
  seguinte, as cópias dela viram um commit no ramo local (`wip: guardado pela zeladoria`, no clone
  compartilhado) e a pasta sai. Nada se perde; só some a pasta.
- **Depois**: o achado fica quieto por 2 semanas e volta a ser olhado.

**Um achado por caso, com estado** (tabela `zeladoria`, em `packages/db/src/zeladoria.ts`): aberto,
cutucado, perguntado, adiado ou resolvido, com a chave do alvo, o motivo, a pergunta e até quando
fica quieto. É isso que impede insistir duas vezes e perguntar de novo o que já foi adiado. O caso
que se resolve sozinho (a tarefa voltou a andar, o agente removeu a cópia) é marcado como resolvido
na passada seguinte. Cada limpeza e cada decisão entram na auditoria (`zeladoria.limpeza`,
`zeladoria.decisao`, `zeladoria.zelador`).

**Comandos de manutenção com o ambiente mínimo.** Sem máquina, o roteiro roda na pasta do agente com
PATH do sistema, HOME na pasta e nada mais: nenhuma chave do servidor chega a ele.

## Consequências

- Cópia esquecida e tarefa parada deixam de depender de alguém notar. O que é seguro some sozinho, e
  o resto chega como um recado ao agente ou uma pergunta de um toque para a pessoa certa.
- Todo workspace com braço direito ganha o Zeca na primeira passada. Quem não quiser arquiva o agente.
- O modelo só roda quando há uma pergunta a fazer, então a varredura custa um roteiro de shell por
  agente com terminal a cada meia hora.
- Fica para os próximos PRs: o armazenamento (tamanho de `trabalhos/`, `compartilhada/`, anexos e
  disco livre), a saúde do cérebro e os arquivos dos agentes; a tela "Trabalho › Organização" com o
  que a zeladoria achou, fez e espera, e o desligar em Ajustes; o resumo semanal; e o julgamento por
  modelo de uma tarefa substituída por outra.
