# 0098. Login do cofre preso ao site e valor que não volta ao agente

- Status: aceito
- Data: 2026-12-15
- Relacionados: 0059 (ajuda na tela), 0096 (cofre na tela e ponte que espera)

## Contexto

O `cofre_digitar` põe o usuário ou a senha de um login do cofre num campo sem o agente ver o valor.
A revisão do ADR 0096 achou três furos:

- Qualquer página aberta recebia o valor. Um agente enganado por um conteúdo de fora podia pedir a
  senha do banco numa página que não era do banco.
- O botão "mostrar senha" troca o campo para texto. O texto que volta ao agente trazia o valor
  (rótulo do campo) e a foto da tela também. A máscara só pegava o valor exato, e só na resposta do
  próprio `cofre_digitar`.
- O erro de uma ação na página e o erro da ponte do MCP voltavam ao cliente sem filtro.

## Decisão

1. **O login só vale no site dele.** Antes de pôr qualquer valor, o servidor lê o endereço da página
   aberta e recusa se não for o site do item (o próprio domínio ou um subdomínio). Com
   `campo_da_pagina`, a ordem leva o site e a página confere de novo, no mesmo script que preenche,
   para uma troca de página no meio não passar. Um login sem site no cofre é recusado, com a
   instrução de pôr o site. Chaves não têm site e seguem como estavam.
2. **O valor usado nunca volta.** O servidor guarda, só na memória, os valores do cofre que cada
   agente usou. Toda leitura de página, clique, preenchimento e erro passa por uma máscara que troca
   esses valores por `••••`. O rótulo de um campo de texto deixa de usar o valor digitado.
3. **A foto fica retida quando a página mostra o valor.** Com valores usados, antes de cada foto o
   servidor lê a página; se ela mostra um valor do cofre, devolve só um aviso, sem imagem.
4. **Erros com mensagem fixa.** Os erros da ponte do MCP em fluxo deixam de repetir o texto da
   exceção.

5. **Senha e chave só em campo da página.** Sem `campo_da_pagina` o texto cairia onde estiver o foco,
   até em outro aplicativo, fora da amarra de site e da máscara. Só o usuário de um login segue
   pelo teclado (e a foto depois dele é permitida). A máquina só preenche `input` de texto ou de
   senha: `select`, `textarea` e `contenteditable` são recusados, e senha só em `type=password`.
6. **A retenção da foto olha o valor dos campos.** A leitura da página traz o valor dos campos de
   texto, para pegar o "mostrar senha" (o campo vira texto e a foto mostraria a senha).

## Consequências

- A máscara vive na memória do servidor: some quando ele reinicia, e guarda no máximo 500 agentes
  com segredos (o mais antigo sai primeiro). Depois disso, um valor usado antes não é mais mascarado.

- Limite conhecido: a máscara só cobre valores de 3 ou mais caracteres e o valor exato. Uma página
  que o mostra transformado (separado, parcial) escapa.
- Fora do navegador (uma foto da tela de outro aplicativo), o servidor não tem como saber o que está
  na tela. A foto só é retida quando a página aberta mostra o valor.
- Entrar num site pelo agente passa a exigir uma página aberta nele, com o item apontando para ele.
