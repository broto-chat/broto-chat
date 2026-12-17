# 0144. O que os agentes fizeram em cada app: o último uso na lista e o registro de cada chamada

Data: 17/12/2026 · Estado: aceito

## Contexto

Na lista de apps dava para ver quem tinha acesso a cada conexão, mas não se ela era usada. No detalhe também não havia como saber o que os agentes tinham feito por ela. O registro de efeitos guarda só as escritas, por execução, para retomar sem repetir. Ele não responde "o que o Teo fez no GitHub esta semana?" nem "esse app anda falhando?".

## Decisão

1. **Cada chamada a uma ferramenta de app é anotada** na tabela `conexao_usos`. Ela guarda:
   - a ferramenta e o título;
   - o agente, a execução e a conversa;
   - se lê ou se muda algo;
   - se deu certo, com o erro quando falhou;
   - quanto tempo levou.

   A anotação acontece em volta da chamada, no motor. Se ela falhar, a ação segue mesmo assim. O registro guarda 90 dias e vai embora junto com a conexão.
2. **Na lista de apps**, cada conexão mostra quando foi usada pela última vez, quantas chamadas teve na semana e quantas falharam. Quando metade ou mais das chamadas da semana falha (e ao menos duas falharam), a linha fica em atenção.
3. **No detalhe da conexão**, a seção "O que os agentes fizeram" lista as últimas 50 chamadas: quem fez, quando, quanto tempo levou e se deu certo. Cada uma leva para a conversa. O filtro mostra todas, só as que mudam algo ou só as que falharam.
4. O registro não guarda os argumentos nem o resultado. Esses ficam na conversa, com as permissões dela.

## Consequências

- Quem pode ver os apps do workspace vê o registro: o título da ferramenta, o agente e o erro.
- Escrita a mais por chamada de app: uma linha pequena no SQLite, e a limpeza dos 90 dias roda na própria anotação.
