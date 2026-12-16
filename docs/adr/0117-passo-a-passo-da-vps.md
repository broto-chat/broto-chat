# 0117. Passo a passo da VPS nas boas-vindas e no celular

Data: 16/12/2026 · Estado: aceito

## Contexto

As boas-vindas do app de computador mostravam o comando do instalador sem opções. Sem `--dominio` nem `--tailscale`, o servidor escuta só na própria VPS e abre por um túnel SSH: o endereço do fim não serve para o app de outro computador nem para o celular, que só entra por HTTPS fora da rede de casa. A tela de entrar do celular falava só do computador e respondia a qualquer link ruim com a mesma frase.

## Decisão

- Instalar num servidor pergunta primeiro como o time vai chegar ao broto: com um domínio, pelo Tailscale ou só eu por SSH. O comando sai montado com a opção certa (`packages/tipos/src/instalarServidor.ts`), com o que fazer antes (apontar o domínio e abrir 80 e 443, ou instalar o Tailscale) e onde aparece o endereço para entrar. Domínio que não é domínio não vira comando.
- As instruções para outra pessoa saem do mesmo jeito e dizem como entrar no app e no celular.
- No celular, os passos falam do broto no computador ou na VPS. O link ruim ganha o motivo: endereço sem HTTPS fora de casa, endereço do broto no lugar do link do QR, ou QR vencido. Servidor fora do ar diz qual endereço não respondeu.

## Consequências

- O caminho de domínio é o padrão: é o único que serve ao time e ao celular sem instalar nada a mais.
- O comando montado vem do processo principal do app: a página de boas-vindas não monta texto de terminal.
