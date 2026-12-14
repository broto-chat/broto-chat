# 0059. Máquina do time para todo agente, e o agente pede a mão da pessoa na tela

- Status: aceito
- Data: 2026-12-14
- Relacionados: 0024 (app de computador), 0058 (versão nova do servidor)

## Contexto

O broto já tinha máquina com tela por agente: um Xtigervnc por agente, navegador, ferramentas de
tela e de navegador, assistir ao vivo, assumir e devolver. Faltavam três coisas, e elas apareceram
juntas numa conversa real: pediram a um agente para abrir um site que monta o conteúdo no navegador.

1. **O agente não tinha máquina.** Máquina era escolhida agente por agente. Sem ela, as ferramentas
   de tela e de navegador nem aparecem, e o agente leu a página por fora, quase vazia.
2. **O agente não tinha como pedir ajuda na tela.** Entrar numa conta, um código que chega no celular
   da pessoa e uma verificação de robô só a pessoa resolve. Ele dependia de alguém assumir por conta
   própria, e ninguém sabia que precisava.
3. **Qualquer membro do time podia assumir a tela de qualquer agente.** Na tela dá para fazer tudo o
   que o agente faz, inclusive com os logins dele.

## Decisão

1. **Máquina do time.**
   - `ajustes.maquinaPadraoId` é a máquina de quem não escolheu uma. Cada agente continua com a
     própria tela, navegador e pasta nela.
   - Sem valor, numa VPS (`BROTO_INSTALACAO=vps`, com o programa da máquina), o servidor liga
     "Este servidor" na primeira vez que um agente trabalha e a marca como a do time. O instalador já
     põe a tela e o navegador nela.
   - `null` deixa os agentes sem máquina própria só com a pasta.
   - Apagar a máquina do time põe `null`.
   - O motor só aceita máquina do mesmo workspace.
   - Em Configurações › Máquinas fica a escolha. No perfil, a opção vazia passa a ser "A do time".
2. **`pedir_ajuda_na_tela`.**
   - Ferramenta da máquina que sempre pede a pessoa (`pedePessoa`), com o que fazer e um detalhe.
   - O cartão da conversa tem três botões:
     - **Abrir a tela de X:** a tela ao vivo, já no controle, com um campo de recado e "Pronto,
       devolver";
     - **Já fiz;**
     - **Não consigo agora.**
   - Ao responder, o agente recebe quem fez e o recado. Ele espera a tela ficar livre e olha de novo
     antes de seguir.
   - Devolver a tela pelo painel do agente, com o pedido aberto, também responde ("feito"), se quem
     devolveu decide os pedidos dele.
   - As instruções do agente dizem para deixar a página certa aberta antes de pedir. Dizem também para
     nunca tentar resolver uma verificação de robô sozinho.
3. **Quem assume.**
   - Assumir a tela exige decidir os pedidos do agente (responsável, líder ou substituto do setor,
     "aprovar ações de qualquer agente") ou gerenciar máquinas.
   - Assistir continua aberto a quem vê o agente.
   - O servidor recusa a conexão; a tela desativa o botão e diz o motivo.
4. **Página que chega vazia.** `abrir_pagina` avisa quando o HTML tem quase nada de texto: com máquina,
   manda abrir no navegador; sem máquina, diz que falta um computador com navegador.

## Consequências

- Numa VPS, todo agente tem computador com navegador sem ninguém configurar nada.
- O pedido de ajuda é um pedido como os outros: aparece na Caixa, no aviso do celular e no notch.
- Ficam para depois:
  - o recado ao devolver pelo painel do agente;
  - o "vou fazer em 2 minutos" antes de devolver.
