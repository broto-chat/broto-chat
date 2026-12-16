# 0133. O app avisa o notch quando o braço direito muda: a conversa na tela some

Data: 16/12/2026 · Estado: aceito (completa o ADR 0049)

## Contexto

O notch mostra a conversa rápida com o braço direito do workspace aberto no app. Ao trocar de workspace, o ajudante só apagava a conversa se o nome do braço direito mudasse. Cada workspace tem a sua Seiva, com o mesmo nome, então a conversa de um workspace continuava na tela do outro.

O ajudante não pode saber de qual workspace ou agente é a conversa: a ponte recusa esses campos de propósito (ADR 0049).

## Decisão

- **Mensagem nova na versão 1 da ponte, `esquecer` (app → ajudante),** sem nenhum campo além de `v` e `tipo`. O ajudante apaga a conversa, a fala pendente e a última falha.
- **Quem decide é o app:** ele guarda qual braço direito (workspace e agente) o notch mostra e manda `esquecer` antes do `braco` quando esse braço muda, de workspace ou de agente.
- Os ajudantes (Swift e Windows) deixam de comparar nomes.

## Consequências

- A conversa nunca passa de um workspace para outro, mesmo com nomes iguais.
- O ajudante continua sem saber para onde vai o que a pessoa escreve.
