# Conectores do Google (e-mail, arquivos e agenda) com OAuth local, pesquisa da issue #372

Data: 2026-12-16. Autora: Marina (mercado). Fontes lidas em 2026-12-16, com links no fim.

## Pergunta

Como um broto.chat que roda no computador ou na VPS da pessoa liga Gmail, Drive e Agenda do Google sem segredo fixo no código, com o menor acesso possível e sem o token passar pelo modelo? E quanto custa e arrisca passar pela verificação de app do Google?

## Resumo e recomendação

1. Ligar o Google pelos servidores MCP oficiais do Google, com o cliente MCP que já temos (ADR 0007). Desde novembro de 2026 eles existem para Gmail, Drive, Agenda e outros, e a partir de 1 de fevereiro de 2027 o Google exige que agentes de IA usem esses servidores ou a CLI oficial, e não a API REST direta.
2. Padrão: cada pessoa usa o próprio projeto no Google Cloud, no modo pessoal (só a conta dela) ou interno (a empresa dela). Nenhum dos dois pede verificação. O broto guia o passo a passo, guarda o ID do cliente e os tokens cifrados e renova sozinho.
3. Um projeto oficial verificado do broto.chat fica para depois e é decisão do Enrick. Escopos sensíveis pedem só revisão do Google; ler e-mail e ver o Drive inteiro são restritos e pedem avaliação de segurança paga todo ano.

## Hoje (lido no repositório)

- Apps entram por MCP (ADR 0007): HTTP ou stdio, com entrada aberta, por token ou por OAuth 2.1 com PKCE e registro automático do cliente. Quando o servidor não tem registro automático, a pessoa cola o ID e o segredo do cliente.
- Tokens, verificador PKCE e credenciais ficam cifrados na tabela `segredos`. A volta do OAuth é `GET /api/oauth/retorno`, achada pelo `state`, no endereço do `PUBLIC_URL`.
- As ferramentas do app viram ferramentas do agente (`slug__ferramenta`), com acesso por agente (`nenhum`, `ler`, `escrever`). O que muda algo num app pede ok por padrão.
- O modelo nunca vê o token: o servidor põe o cabeçalho na chamada ao MCP e o agente só recebe o resultado da ferramenta.
- O catálogo não tem Google. Não há issue aberta sobre Gmail, Drive, Agenda ou OAuth do Google além desta.

## O que mudou no Google em 2026

- Servidores MCP oficiais, hospedados pelo Google, um por produto: `gmailmcp.googleapis.com`, `drivemcp.googleapis.com`, `calendarmcp.googleapis.com` e outros, no caminho `/mcp/v1`.
- Agentes precisam usar esses servidores ou a CLI oficial. A cobrança começa em 1 de fevereiro de 2027. Fazer ferramentas próprias em cima da API REST do Gmail seria nadar contra a regra.
- O cliente OAuth usado por um agente precisa estar marcado como "cliente para um agente de IA" no console do Google.
- O servidor do Google pede confirmação da pessoa antes de ações sensíveis (enviar e-mail para fora, mexer em evento compartilhado, ler arquivo de outra empresa) pelo pedido de formulário do MCP (elicitação). Quem não sabe responder a esse pedido só alcança o caminho `/mcp/v1self`, com menos ferramentas e resultados parciais.
- Novo modo pessoal no console: um projeto que só aceita a conta de quem criou, sem verificação, sem limite de 100 pessoas, sem token que vence em 7 dias e sem a tela de "app não verificado".
- Um adendo de termos para ferramentas de IA proíbe guardar por muito tempo dados tirados das APIs do Workspace e usar agentes para raspar essas APIs.
- Uso gratuito com cota publicada. Projetos que passam da cota pagam o excedente a partir de 1 de abril de 2027.

## Como o OAuth funciona num app local

O fluxo é o código de autorização com PKCE, o mesmo que já usamos.

1. O servidor do broto gera o `state` e o par do PKCE (verificador aleatório e o desafio em S256) e guarda o verificador cifrado.
2. O navegador da pessoa abre a tela de consentimento do Google com os escopos mínimos da conexão.
3. O Google volta para o endereço de retorno com o código. O servidor troca o código mais o verificador por um token de acesso (cerca de 1 hora) e um token de renovação.
4. O token de renovação vai cifrado para o cofre (`segredos`). O servidor renova o token de acesso sozinho antes de vencer e põe o cabeçalho em cada chamada ao MCP do Google. O agente nunca recebe o token, nem em erro.
5. Desconectar revoga o token no Google e apaga do cofre.

Endereço de retorno, conforme o tipo de cliente no Google:

| Tipo de cliente | Retorno aceito | Serve para |
|---|---|---|
| App de computador | loopback `http://127.0.0.1:<porta qualquer>` | broto no computador da pessoa e app de computador |
| Aplicativo da web | endereço cadastrado, `https` ou `http://localhost` | VPS com `PUBLIC_URL` em `https` e o broto local em `localhost` |
| TV e dispositivos | sem retorno, a pessoa digita um código em outro aparelho | não serve: a lista de escopos aceitos é curta e deixa o Gmail de fora |

Dois cuidados do tipo "app de computador". O Google diz que o segredo desse cliente não é tratado como segredo, então ele pode ficar no código aberto, e quem protege a troca é o PKCE. E o fluxo fora da banda (copiar e colar o código) foi desligado em 2022, então o loopback é o único caminho de volta.

## Servidor e VPS

- Com o projeto da própria pessoa, não há problema: ela cria um cliente "aplicativo da web" com o retorno `https://<PUBLIC_URL>/api/oauth/retorno`, como já fazemos com outros apps.
- Com um cliente oficial compartilhado, o problema aparece: não dá para cadastrar no Google o domínio de cada VPS. Duas saídas. (a) O app de computador faz o login por loopback no computador da pessoa e manda o token cifrado para a VPS. (b) Uma volta hospedada por nós, como a ponte do ADR 0040, só repassa o código para a VPS; com PKCE, o código sozinho não vale nada sem o verificador, que nunca sai da VPS.
- Conta de serviço com delegação para o domínio inteiro serve para empresas no Workspace, mas pede o admin e passa pelas mesmas regras de confirmação do Google. Fica para depois.

## Escopos mínimos por ferramenta proposta

Classificação do Google: não sensível (só revisão básica), sensível (revisão do Google) e restrito (revisão mais longa e avaliação de segurança anual quando os dados passam por um servidor).

| Ferramenta do agente | Escopo mínimo | Classe | Observação |
|---|---|---|---|
| Ler e buscar e-mail | `gmail.readonly` | restrito | `gmail.metadata` só traz cabeçalhos e também é restrito: não compensa |
| Criar rascunho | `gmail.compose` | restrito | o MCP oficial usa este para rascunho e envio |
| Enviar e-mail | `gmail.send` | sensível | sozinho, só envia; não lê nada |
| Etiquetas | `gmail.labels` | não sensível | |
| Buscar e ler arquivo escolhido | `drive.file` | não sensível | só arquivos que a pessoa abriu ou escolheu no seletor do Google |
| Buscar e ler em todo o Drive | `drive.readonly` | restrito | só se a pessoa pedir; `drive` (tudo) nunca por padrão |
| Ver eventos | `calendar.events.readonly` | sensível | |
| Criar e mudar evento | `calendar.events` | sensível | |
| Ver disponibilidade | `calendar.events.freebusy` | sensível | o MCP oficial lista este; `calendar.freebusy` é o equivalente antigo |
| Listar agendas | `calendar.calendarlist.readonly` | sensível | |

Regras para o broto:

- Pedir escopo por acesso, não tudo de uma vez. Acesso `ler` pede só os de leitura; `escrever` acrescenta os de escrita, com consentimento novo.
- Começar o Drive com `drive.file`. O Drive inteiro é uma escolha explícita na tela, com o aviso do que muda.
- Nunca pedir `https://mail.google.com/` (apagar de vez) nem `drive`.

## Verificação do Google: custo, prazo e risco

| Caminho | Verificação | Custo | Atrito para a pessoa |
|---|---|---|---|
| Projeto próprio, modo pessoal | nenhuma | zero | criar o projeto e o cliente (uma página no console), só a própria conta |
| Projeto próprio, interno (empresa no Workspace) | nenhuma | zero | o admin pode precisar liberar escopos restritos para apps internos |
| Projeto próprio, externo em teste | nenhuma | zero | até 100 pessoas, aviso de app não verificado e login que vence a cada 7 dias |
| Projeto oficial do broto.chat, só escopos não sensíveis e sensíveis | marca (2 a 3 dias úteis) e escopos sensíveis (cerca de 10 dias úteis) | sem taxa do Google; precisa de site, política de privacidade e vídeo do fluxo | nenhum: um clique para entrar |
| Projeto oficial com escopos restritos | tudo acima e verificação restrita (cerca de 6 semanas) com avaliação de segurança (CASA) | laboratório credenciado: de US$ 675 a US$ 3.000 no nível 1 e de US$ 3.000 a US$ 9.000 no nível 2, todo ano | nenhum |

Riscos do projeto oficial:

- O broto é aberto e roda em servidores de cada pessoa. O ID do cliente fica público, e qualquer cópia pode usá-lo com a nossa marca na tela de consentimento. Um abuso suspende o acesso de todos.
- Para o Google, um app cujo servidor toca dados restritos precisa da avaliação anual. Num app que cada um hospeda, provar a segurança de instalações que não controlamos é difícil de defender.
- Antes de verificar, o limite de 100 pessoas vale para a vida toda do projeto e não zera.
- O adendo de IA proíbe guardar dados do Workspace por muito tempo. Memória, wiki e cérebro do time precisam de regra para o que vem do Google.

Riscos do projeto próprio:

- Atrito: a pessoa precisa de conta no Google Cloud e de alguns cliques no console. Em empresa, o admin pode bloquear a criação de projetos.
- Se a pessoa escolher "externo em teste", o login vence a cada 7 dias. A tela precisa explicar e sugerir o modo pessoal ou interno.

Outros gerenciadores de agentes e ferramentas locais resolvem de três jeitos. Os hospedados têm um projeto verificado e pagam a avaliação anual. As ferramentas locais e abertas pedem que cada pessoa traga o próprio cliente. E alguns usam a CLI oficial do Google, que faz o login no computador da pessoa. O nosso caso, local e aberto, combina com trazer o próprio cliente.

## Proposta de ADR

Título: Google por MCP oficial, com o projeto da própria pessoa.

Decisão:

1. Gmail, Drive e Agenda entram no catálogo apontando para os servidores MCP oficiais do Google (`/mcp/v1`), pelo cliente MCP do motor.
2. A entrada padrão é o projeto da própria pessoa no Google Cloud (modo pessoal ou interno). Ela cola o ID e o segredo do cliente; o broto mostra o passo a passo e o endereço de retorno certo.
3. OAuth com código de autorização, PKCE S256 e `state`; token de renovação cifrado no cofre; renovação e revogação pelo servidor; o modelo nunca vê o token.
4. Escopos pedidos por nível de acesso, começando pelos de leitura e pelo `drive.file`.
5. O cliente MCP responde ao pedido de confirmação do Google com o cartão de ok do broto. Onde não houver quem aprove (rotina sem pessoa), o broto usa o caminho `/mcp/v1self` ou recusa.
6. Dados que vêm do Google não entram na memória longa nem na wiki sem a pessoa pedir.

Alternativas:

- Ferramentas próprias sobre a API REST: contra a regra do Google a partir de fevereiro de 2027.
- Projeto oficial verificado desde já: menos atrito, mas custo anual, prazo de semanas e risco de abuso do ID público.
- Fluxo de dispositivo para VPS: a lista de escopos aceitos não cobre o Gmail.
- CLI oficial do Google na máquina do agente: funciona, mas o login fica fora do cofre e o token na pasta do agente, ao alcance de comandos.

Consequências:

- A pessoa liga o Google no mesmo dia, sem depender de verificação nossa.
- Há atrito de configuração; a tela precisa ser muito boa nisso.
- O suporte a pedido de formulário do MCP beneficia qualquer servidor MCP que use confirmação.
- Se o Enrick aprovar o projeto oficial depois, ele entra como mais uma opção, sem trocar a arquitetura.

## Issues propostas por área

Ficam para a Paula decidir. Nenhuma foi criada no GitHub.

### 1. Gmail, Drive e Agenda no catálogo pelos servidores MCP oficiais do Google

Etiquetas: área: servidor, área: web.

Contexto: o catálogo de apps (ADR 0007) não tem Google. O Google publica servidores MCP oficiais para Gmail, Drive e Agenda, que pedem um cliente OAuth do projeto da própria pessoa.

O que muda: três itens no catálogo com o endereço `/mcp/v1`, a entrada por ID e segredo do cliente e um guia na tela para criar o projeto no modo pessoal ou interno, com o endereço de retorno pronto para copiar.

Critérios de aceite:

- Os três apps aparecem no catálogo e conectam com o ID e o segredo colados.
- O guia mostra o retorno certo para o broto local e para a VPS.
- Os escopos pedidos seguem a tabela de escopos mínimos, por nível de acesso.
- A tela avisa quando o projeto está em "externo em teste" (login vence em 7 dias).

### 2. OAuth do Google: renovação, revogação e escopo por nível de acesso

Etiquetas: área: servidor, segurança.

Contexto: o OAuth de apps guarda tokens cifrados, mas o Google tem regras próprias: token de acesso de 1 hora, renovação que pode ser revogada e escopos que crescem com consentimento novo.

O que muda: renovação automática antes de vencer, revogação no Google ao desconectar, pedido de escopo a mais quando o acesso sobe de `ler` para `escrever`, e aviso na Caixa de entrada quando a renovação falha.

Critérios de aceite:

- PKCE S256 e `state` conferidos em teste, sem rede.
- Nenhum token aparece em log, erro ou resposta ao agente (teste da máscara).
- Desconectar revoga e apaga do cofre.
- Login vencido vira um aviso para a pessoa, não um erro mudo do agente.

### 3. Cliente MCP responde ao pedido de confirmação do servidor

Etiquetas: área: motor, área: web.

Contexto: os servidores do Google pedem confirmação da pessoa antes de ações sensíveis pelo pedido de formulário do MCP. Sem esse suporte, o agente só alcança um caminho limitado e recebe erro em ações que pedem ok.

O que muda: o motor declara suporte a formulário, transforma o pedido do servidor num cartão de ok na conversa (com as escolhas que o servidor oferece) e repete a chamada com a resposta.

Critérios de aceite:

- Teste com servidor MCP em memória que pede confirmação: aprovar executa, recusar encerra.
- O cartão mostra o app, a ação e as escolhas do servidor, sem botão inventado.
- Rotina sem pessoa por perto recusa ou espera, conforme a autonomia do agente.
- Nossa regra de ok continua valendo antes; a do servidor soma, nunca substitui.

### 4. Dados do Google fora da memória longa

Etiquetas: área: motor, segurança.

Contexto: o adendo de IA do Google proíbe guardar por muito tempo dados tirados do Workspace. Hoje memória, wiki e cérebro do time podem guardar trechos de qualquer resultado de ferramenta.

O que muda: resultados de apps marcados como do Google não viram memória, nota nem habilidade sem um pedido explícito da pessoa, e a tela de conexão diz isso.

Critérios de aceite:

- Teste: um resultado do Gmail não entra na memória automática.
- Pedido explícito da pessoa guarda, e fica no rastro.

### 5. Projeto oficial do broto.chat no Google Cloud

Etiquetas: área: ci e lançamento, pesquisa, bloqueada.

Contexto: com o projeto da própria pessoa há atrito. Um projeto oficial verificado tira o atrito, mas custa prazo, site, política de privacidade e, para escopos restritos, avaliação anual paga.

O que muda: decidir se teremos um projeto oficial, com quais escopos, e como a VPS recebe o token (login pelo app de computador ou volta hospedada).

Critérios de aceite:

- Decisão do Enrick registrada num ADR.
- Se sim: projeto criado, marca verificada e escopos sensíveis aprovados antes de pedir os restritos.

## Pontos que dependem do Enrick

- Ter ou não um projeto oficial no Google Cloud, em nome de quem, e com qual domínio, site e política de privacidade.
- Pagar a avaliação de segurança anual se quisermos escopos restritos (ler e-mail, Drive inteiro) no projeto oficial.

## Fontes

Todas lidas em 2026-12-16.

- Google, OAuth 2.0 para apps de computador: https://developers.google.com/identity/protocols/oauth2/native-app
- Google, migração do fluxo de loopback e fim do fluxo fora da banda: https://developers.google.com/identity/protocols/oauth2/resources/loopback-migration
- Google, OAuth para TV e dispositivos com pouca entrada: https://developers.google.com/identity/protocols/oauth2/limited-input-device
- Google, configurar os servidores MCP do Workspace: https://developers.google.com/workspace/guides/configure-mcp-servers
- Google, confirmação da pessoa por formulário no MCP: https://developers.google.com/workspace/guides/mcp-elicitation
- Google Workspace Updates, servidores MCP, CLI e cotas (24/11/2026): https://workspaceupdates.googleblog.com/2026/11/mcp-servers-cli-standardized-usage-tiers-now-available.html
- Google, escopos do Gmail: https://developers.google.com/workspace/gmail/api/auth/scopes
- Google, escopos do Drive: https://developers.google.com/workspace/drive/api/guides/api-specific-auth
- Google, escopos da Agenda: https://developers.google.com/workspace/calendar/api/auth
- Google, verificação de escopo restrito: https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification
- Google Cloud, público do app (modo pessoal, teste, 100 pessoas, 7 dias): https://support.google.com/cloud/answer/15549945?hl=en
- Google Cloud, quando a verificação não é necessária: https://support.google.com/cloud/answer/13464323?hl=en
- Google Cloud, avaliação de segurança: https://support.google.com/cloud/answer/13465431?hl=en
- Preços de laboratórios da avaliação CASA (compilação de terceiro, 13/12/2026): https://www.stingrai.io/blog/google-casa-assessment-2026
