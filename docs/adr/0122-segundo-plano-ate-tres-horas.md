# 0122. Trabalho em segundo plano pode levar até 3 horas por sessão

Data: 16/12/2026 · Estado: aceito (ajusta o ADR 0084)

## Contexto

Cada resposta do provedor tem limite de 30 minutos. No Claude Code, uma resposta é a sessão inteira, porque ele roda as ferramentas por dentro. Trabalho de verdade em segundo plano passa disso: montar o projeto, mudar o código e rodar testes. No primeiro uso real, dois trabalhos (#597 e #599) foram cortados aos 30 minutos, no meio, e sem relatório.

## Decisão

- Em segundo plano, a resposta do provedor pode levar até 3 horas, ou o limite configurado, se ele for maior.
- Na conversa, o limite continua o de sempre.

## Consequências

- O trabalho longo termina e manda o relatório, em vez de morrer calado.
- Parar continua a cargo de quem pediu: `parar_trabalho` ou o botão Parar do Início.
