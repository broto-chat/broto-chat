# 0081. Voltar quando uma página mudar ou quando chamarem um link

- Status: aceito
- Data: 2026-12-15

## Contexto

O agente já volta num horário (`agendar_retorno`) e, desde a ADR 0080, quando um processo seu
termina. Falta voltar quando algo de fora acontece: o deploy entrou no ar, o status de um pedido
mudou, o CI terminou, o pagamento caiu. Hoje ele marca retornos de 10 em 10 minutos e confere na
mão, gastando execuções, ou pede para a pessoa avisar.

## Decisão

1. **`voltar_quando`** (grupo `tarefas`, escrever, risco baixo), sobre a tabela de vigias da ADR
   0080, sempre de volta à conversa e thread de onde foi pedido:
   - `pagina`: confere a página de tempos em tempos (mínimo 5 min, padrão 15) e volta quando um
     texto **aparecer**, **sumir**, ou quando o texto visível **mudar**. A leitura é a mesma de
     `abrir_pagina`: `buscaSegura`, lista de sites do agente, só o texto que uma pessoa veria.
     A primeira leitura acontece na hora: endereço errado ou site fora da lista falha agora, e
     uma condição que já vale não cria vigia.
   - `link`: um endereço `/api/gancho/<segredo>` (24 bytes aleatórios; o banco guarda só o
     hash), que aceita GET ou POST e entrega até 16 KB do corpo ao agente como conteúdo de fora.
     Por padrão acorda na primeira chamada e some; com `repetir`, acorda a cada chamada até o
     prazo, uma vez por id de entrega (`idempotency-key`, `x-github-delivery`, `webhook-id`).
2. **Prazo** de 72 horas por padrão, até 30 dias; vencida, a vigia some sem acordar ninguém.
   Até 20 vigias de página e link ativas por agente.
3. **`ver_vigias`** lista as ativas (inclusive as de processo) e **`cancelar_vigia`** desliga uma.
4. A página que falha 6 vezes seguidas acorda o agente uma vez dizendo que não abre, e a vigia
   para. Agente arquivado ou sem acesso à web cancela as vigias de página dele.
5. O link de retorno passa pelo mesmo limite por IP dos outros endereços com segredo.

## Consequências

- O agente espera um evento sem gastar execução: uma conferência de página é uma leitura HTTP,
  não uma volta do modelo.
- Quem vê o link pode acordar o agente; o texto que chega é marcado como de fora, e o link vence.
- Página que só mostra o conteúdo com JavaScript não muda para a vigia; nesse caso o caminho
  continua sendo o navegador da máquina com `agendar_retorno`.
