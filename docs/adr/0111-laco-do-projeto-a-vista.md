# 0111. Laço do projeto à vista

Data: 16/12/2026 · Estado: aceito

## Contexto

O broto já decide se um agente pode juntar o próprio PR olhando o contrato do ramo principal, as entregas e reversões dos últimos 30 dias e as verificações do contrato (ADR 0092). Esses números ficavam escondidos dentro da decisão: a pessoa via "o PR não foi juntado" e o motivo, mas não acompanhava se a qualidade segura o volume conforme os agentes entregam mais. Quem trabalha com muitos agentes acompanha os mesmos números do lado de fora: entregas por semana, quanto volta atrás e o que falta para confiar mais.

## Decisão

- No painel de operação, cada projeto da lista de contratos abre o seu laço: entregas no ramo principal por semana (8 semanas), reversões em vermelho dentro da barra, entregas e reversões em 30 dias, a taxa das últimas verificações, o número de regras e portões do contrato, o nível de confiança e se os agentes já juntam sozinhos.
- A lista do que falta é a mesma função da decisão de juntar (`prontidao`), calculada como se o nível permitisse: o nível em si continua decisão de uma pessoa, no broto.json do ramo principal.
- Um próximo passo só, na ordem segura de automatizar: contrato, portões, a primeira regra (por "Virar regra do projeto"), verificações, volume, e só então subir o nível.
- O servidor lê o GitHub pelo token do time (`lerLaco`: ramo principal, broto.json e até 500 commits sem junção das últimas 8 semanas), só para repositórios que o próprio time já verificou nos últimos 30 dias, e guarda a resposta por 5 minutos.
- Sem o GitHub ligado, o painel diz o que fazer em vez de mostrar zeros.

## Consequências

- A pessoa vê a mesma régua que o broto usa e entende por que um PR voltou para ela.
- Reversão ainda é contada pelo título do commit ("Revert", "reverte"); um bug corrigido num PR seguinte não aparece como reversão.
- Mais de 500 commits em 8 semanas ficam de fora da contagem das semanas mais antigas.
