# 0067. Busca nas mensagens do workspace, no ⌘K

- Status: aceito
- Data: 2026-12-15
- Relacionados: link de uma mensagem (#524)

## Contexto

O ⌘K levava a agentes, canais, páginas e notas do cérebro, mas não achava o que foi dito. Para
achar "aquela mensagem sobre o faturamento", era preciso lembrar a conversa, abrir e usar a busca
de dentro dela.

## Decisão

1. **Índice de texto no SQLite (FTS5) que acompanha a tabela `mensagens`:**
   - é uma tabela de conteúdo externo, sem cópia do texto;
   - gatilhos de inserir, apagar e editar a mantêm em dia;
   - a migração reconstrói o índice das mensagens que já existem;
   - o tokenizador é o mesmo do cérebro (`unicode61`, sem acento).
2. **Só o que a pessoa vê:** mensagens de conversas em que ela é participante. Mensagens do
   sistema ficam de fora. O filtro está na consulta, não na tela.
3. **Como procura:** todas as palavras, por começo de palavra, sem acento, mais novas primeiro,
   até 30. O trecho volta com os achados marcados.
4. **Filtros no próprio campo:**
   - `de:nome` filtra por agente ou pessoa;
   - `em:canal` filtra por canal, com ou sem #, ou pela conversa direta com um agente;
   - os nomes valem pelo começo, sem acento;
   - com filtro, o ⌘K mostra só mensagens e não oferece "Pedir a…".
5. **Escolher um achado** abre a conversa na mensagem (`?m=`, do #524). Numa thread, abre na
   mensagem que começou a thread.

## Consequências

- A migração lê todas as mensagens uma vez. Num banco grande, a primeira subida depois da
  atualização demora um pouco mais.
- O índice ocupa mais espaço em disco, proporcional ao texto das mensagens.
- Busca por trecho no meio da palavra ("turamento") não acha. Começo de palavra acha.
