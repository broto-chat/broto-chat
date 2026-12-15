# 0104. Banco Postgres só de leitura

- Status: aceito
- Data: 2026-12-15
- Relacionados: 0096 (cofre na tela), 0098 (cofre preso ao site)

## Contexto

Boa parte das perguntas que um time faz a um agente ("quantos clientes entraram esta semana?",
"por que o pedido 123 travou?") está no banco do produto. Sem acesso, o agente pede a uma pessoa
que rode a consulta e cole o resultado, ou ganha um terminal com a URL do banco numa variável e
pode fazer qualquer coisa com ela.

## Decisão

1. **O endereço fica no cofre**, como chave (`postgres://usuario:senha@host:5432/banco`), com a
   mesma regra de quem pode usar. O agente nunca vê o endereço; a senha não volta nem em erro.
2. **Ferramenta `banco_consultar`**, no grupo Cofre com acesso de escrita (o mesmo que libera usar
   chaves em comandos): nome do item e uma consulta.
3. **Três travas antes do banco ver a consulta**: uma instrução só (ponto e vírgula fora de texto e
   comentário é recusado), começando por SELECT, WITH, TABLE, VALUES, EXPLAIN ou SHOW; nada de
   `SELECT INTO`; e funções com efeito fora da transação (encerrar conexão, ler arquivo do servidor,
   `set_config`, `dblink`, objetos grandes, travas consultivas) não rodam.
4. **No banco**: transação `READ ONLY`, com `statement_timeout` de 15 s e `lock_timeout` ajustados
   antes de qualquer parte da consulta (depois disso a transação não volta a escrever); o SELECT é
   embrulhado num `LIMIT 201`, e a resposta traz até 200 linhas e 20 mil caracteres, marcada como
   dado de fora.
5. **O papel do banco ainda manda.** A lista de funções proibidas é uma lista de nomes e não cobre
   tudo o que o Postgres tem (outras funções, extensões, funções criadas na própria base). A
   barreira real é o papel do banco: só leitura e sem `pg_read_server_files`, `pg_write_server_files`
   nem `pg_execute_server_program`. As travas daqui são uma segunda linha, e a lista recusa também
   `pg_sleep*` e a família `*_to_xml`, que roda uma consulta recebida como texto; a tela do cofre pede um
   usuário do banco que só lê quando o valor é um endereço Postgres.

## Consequências

- O agente responde sobre os dados sem pedir a ninguém, e sem terminal.
- Só Postgres por enquanto; outro banco entraria com o mesmo formato de ferramenta.
- O teste roda contra um Postgres de verdade quando os binários existem na máquina (fora de root).
