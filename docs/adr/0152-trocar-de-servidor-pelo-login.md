# 0152. Trocar de servidor pelo login do app

- Status: aceito
- Data: 2026-12-17

## Contexto

O app de computador ([ADR 0024](0024-app-de-computador-modos-e-este-computador.md)) roda o broto
neste computador ou entra num servidor de fora. Para trocar, a pessoa usava "Trocar onde o broto
roda", que fecha a janela e volta às boas-vindas. Quem alterna entre o próprio computador e a VPS
do time faz isso toda hora e quer só sair da conta, escolher o lugar e entrar com o login dele.

## Decisão

**No login, a linha "onde".** Dentro do app, o cartão de entrar mostra onde o login vai entrar
(Este computador ou o endereço do servidor) e um "Trocar". Abre a lista: este computador, os
servidores de fora já usados e um campo para outro endereço. Escolher troca na hora: a janela
carrega o login do outro lado, e cada lado tem as próprias contas.

**Na barra de menu, "Ir para".** A mesma lista, para trocar sem estar no login e para quando o
servidor de fora ainda não tem a tela nova.

**O app lembra os servidores.** O `app.json` ganha `servidores`: os 6 mais recentes, o atual
primeiro. Quem já estava num servidor de fora o vê na lista sem fazer nada.

**A troca.** O endereço novo passa pelo `/api/health` (`app: broto.chat`) antes de mudar.
Indo para fora, o servidor deste computador desliga, como na troca pelas boas-vindas; voltando,
ele liga de novo com os mesmos dados. Se o outro lado não liga, o app volta para onde estava e o
login mostra o erro. As máquinas salvas religam depois de cada troca.

## Consequências

- Trocar não apaga dados de nenhum lado nem sai da conta do lado de lá: o cookie é de cada
  endereço, então voltar pode já cair logado.
- A linha só aparece no login servido por uma versão que a tem; servidores antigos ficam com o
  "Ir para" da barra de menu.
- O pedido de troca vem da página do servidor atual, pela ponte. Um servidor de fora pode mandar
  o app para outro endereço, mas só para um que responda como broto.chat, e a pessoa vê o
  endereço na janela.
