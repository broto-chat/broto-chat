# 0128. Conectores robustos: várias contas do mesmo app, reconectar, cabeçalhos e Datadog

Data: 16/12/2026 · Estado: aceito

## Contexto

A tela de apps conectava cada app de um jeito só, e mudar alguma coisa depois era difícil:

- Para trocar um token vencido, a pessoa apagava a conexão e criava outra, e com isso perdia quem usava e a marcação das ferramentas.
- Uma segunda conta do mesmo app (o GitHub da empresa e o de um cliente, por exemplo) não tinha caminho na tela.
- Servidores que pedem a chave em outro cabeçalho, ou que ficam atrás de um gateway, não tinham como receber esse cabeçalho.
- O Datadog não estava no catálogo.

## Decisão

- **Cabeçalhos extras por conexão** (só por endereço https). Os valores ficam cifrados no cofre (`conexao:<id>:cabecalhos`), e a conexão guarda só os nomes, que a tela mostra ("Envia também: X-API-Key"). Até 20 cabeçalhos, sem quebra de linha, e os do próprio protocolo são recusados (Host, Content-Type, Mcp-Session-Id e outros). A autenticação da conexão vale por cima de um Authorization extra, e o token do app do GitHub nunca divide o pedido com outro Authorization. Mudar o endereço apaga os cabeçalhos, como já acontece com o token (#678).
- **Reconectar** (`POST /conexoes/:id/reconectar`): entra de novo sem apagar a conexão. No OAuth, esquece a entrada de antes e abre a página de entrada. No token, troca a chave; vazio, mantém a atual. Também troca o app OAuth próprio e os cabeçalhos. Quem usa e a marcação das ferramentas continuam iguais. Fica na trilha de mudanças, sem segredo.
- **Outra conta do mesmo app:** pelo menu da conexão, a mesma janela de conectar vem com o app, o endereço e quem usa da conexão de origem, e pede um nome próprio. Cada conta tem o seu prefixo de ferramentas.
- **Como entrar** num servidor próprio: Automático, Chave de API ou App OAuth próprio. No automático, a conexão entra aberta e, se o servidor recusar por falta de conta (401 ou 403), passa para OAuth e abre a página de entrada. Sem nome, a conexão fica com o nome que o próprio servidor informa.
- **Configurações avançadas** também nos apps do catálogo: nome, região ou endereço, cabeçalhos e app OAuth próprio, sempre com o endereço de retorno à mostra.
- **Menu da conexão:** Reconectar, Renomear, Adicionar outra conta e Desconectar.
- **GitHub:** o campo da chave ganha o botão "Criar token", que abre a página de token fine-grained do GitHub, e a ajuda diz quais permissões marcar.
- **Datadog no catálogo:** servidor MCP oficial, com entrada por OAuth ou por token de acesso (Bearer) e escolha da região (US1, US3, US5, EU1, AP1, AP2 e UK1). Os endereços regionais contam como do fornecedor para a marcação de leitura (ADR 0061).

## Consequências

- Uma credencial vencida se resolve com Reconectar, sem refazer acessos.
- A tela mostra o nome dos cabeçalhos guardados, nunca o valor. Trocar um cabeçalho pede o valor de novo.
- O automático depende do servidor responder 401 ou 403 sem conta. Servidor que responde outro erro fica em erro, e a pessoa escolhe OAuth.
