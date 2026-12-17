# 0148. Trava de disco: o broto para os agentes antes que o disco cheio corte uma gravação

Data: 17/12/2026 · Estado: aceito

## Contexto

Na segunda rodada do time do broto.chat no Mac de quem hospeda (17/12/2026), 4 agentes testando e montando o app levaram o disco de 5 GB para 2 GB livres em 15 minutos. O servidor caiu e voltou três vezes no meio do trabalho (4 execuções interrompidas), e os testes do próprio repositório, rodando no mesmo disco, deram "disk I/O error" no SQLite.

Com o disco cheio, o pior não é parar: é parar no meio. Uma mensagem sai cortada, uma execução fica gravada pela metade, um evento se perde. Até aqui, o broto só mostrava "Espaço em disco" em Problemas e deixava tudo seguir até falhar.

## Decisão

- **Três níveis**, pelo espaço livre na pasta de dados: abaixo de 5 GB, aviso; abaixo de 2 GB, **trava**; a trava só sai com 3 GB livres, para não ligar e desligar na beira. Sem leitura do disco, nada muda.
- **Travar é parar de propósito, com espaço de sobra**: o servidor confere o disco a cada 30 segundos. Ao travar, o motor:
  - devolve à fila o que roda (`devolveParaFila`), como na queda de um worker, e a volta retoma do histórico salvo. Nada vira falha nem "parada";
  - não começa mais nada: nem execução, nem evento virando execução, nem rotina, prazo, vigia ou curadoria;
  - para os processos dos agentes que gravam no mesmo disco (os locais e os da máquina "Este servidor").
  Mensagens agendadas e o vigia do GitHub também esperam.
- **O que grava é recusado antes do banco**: com a trava, todo pedido que muda dados recebe 507 com o motivo (`codigo: disco_cheio`). Ler, apagar (que libera espaço), entrar e sair passam.
- **O app avisa por inteiro**, como um celular sem espaço: uma tela por cima de tudo diz quanto sobra, que nada se perdeu e com quanto volta. Ela abre com o aviso ao vivo (`disco`) ou com o primeiro 507, e some sozinha quando o servidor destrava (o `/api/health` diz `disco.travado`).
- **Rastro**: `servidor.disco_travado` e `servidor.disco_destravado` em cada workspace, com o espaço livre.
- **Destravar** volta tudo sozinho: o motor pega a fila e a caixa de entrada de onde pararam.

## Consequências

- Com 2 GB livres o banco ainda grava o pouco que a trava precisa (devolver à fila, o rastro), e nada mais.
- Um processo de agente que não é do disco do servidor (máquina conectada, Docker, VPS) segue rodando; só o que grava no mesmo disco para.
- Os níveis são fixos. Servidor com disco pequeno trava mais cedo em proporção; se aparecer o caso, os níveis viram ajuste.
- A tela trava a pessoa também: ninguém escreve uma mensagem que falharia. Apagar continua possível, para liberar espaço pelo próprio app.
