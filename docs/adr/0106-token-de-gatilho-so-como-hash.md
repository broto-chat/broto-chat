# 0106. Token de gatilho das rotinas só como hash

## Contexto

O endereço do webhook de uma rotina (`/api/gatilho/:token`) é um segredo: quem o tem dispara o agente. O token ficava em texto em `rotinas.token`, a busca era por igualdade e a tela o mostrava sempre. Quem lesse o banco, uma cópia ou uma resposta da API ganhava o poder de disparar a rotina.

## Decisão

- O banco guarda só o SHA-256 do token (`rotinas.token_hash`, índice único). O token tem 192 bits aleatórios, então um hash rápido basta.
- O token aparece uma vez: na resposta que cria a rotina e na que gera uma nova URL (`POST /rotinas/:id/nova-url`). Lista, edição e avisos em tempo real nunca o levam.
- Gerar nova URL troca o hash e invalida a anterior na hora.
- Transição: ao abrir o banco, todo token ainda em texto vira hash e a coluna antiga é zerada. As URLs já configuradas continuam valendo, sem rotação forçada. Nas rotinas antigas a URL não pode mais ser mostrada; quem precisar dela gera uma nova.
- Rotina de webhook criada por importação de time não tem como mostrar a URL: a pessoa gera uma nova.
- `/api/gatilho/:token` e o limite por IP não mudam.

## Consequências

- Vazamento do banco ou da cópia não entrega URLs de webhook.
- Quem perdeu a URL precisa gerar outra e atualizar o sistema que chama.
