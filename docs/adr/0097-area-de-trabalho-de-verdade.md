# 0097. Um computador com área de trabalho de verdade, e a miniatura que não pisca

- Status: aceito
- Data: 2026-12-15
- Relacionados: 0010 (máquinas), 0059 (máquina do time e ajuda na tela), 0096 (cofre na tela)

## Contexto

A tela de cada agente era um Xtigervnc com um gerenciador de janelas simples e o navegador num
fundo cinza. Quem abria via uma janela solta, sem barra, sem pastas, sem terminal: não parecia um
computador, e a pessoa que assumia a tela não tinha por onde começar.

A miniatura no painel do agente piscava e travava. A cada 3 s a imagem era montada de novo (some e
volta), pedia o PNG da tela inteira (~100 KB) e, com a tela desligada, ligava a tela só para tirar a
foto.

## Decisão

1. **Área de trabalho completa, peça por peça.** Com as peças instaladas (`xfwm4`, `xfce4-panel`,
   `xfdesktop`, `xfsettingsd`, `thunar`, `xfce4-terminal`, `dbus-x11`), cada tela sobe um barramento
   D-Bus próprio e as peças nessa ordem: configurações, janelas, mesa e barra. Peça que cai volta
   sozinha, até 3 vezes em 10 minutos. Sem elas, a tela segue com o gerenciador simples.
2. **Visual do broto, escrito no HOME do agente.** Barra em cima (menu de aplicativos, janelas
   abertas, relógio), doca embaixo (navegador, arquivos, terminal), papel de parede desenhado na
   hora e uma página inicial local, "Computador de Lia". Janelas sem composição e sem sincronia
   vertical, que sobre VNC só gastam CPU. O visual só é reescrito quando muda a versão dele: o que a
   pessoa ajustar fica.
3. **O navegador é um só.** O atalho da doca abre o mesmo perfil do agente. Quando o agente precisa
   do navegador e o aberto não é o dele (a pessoa abriu pela doca), fecha esse e abre o seu: os
   logins ficam no perfil. Na área completa, o navegador abre maximizado, respeitando barra e doca.
4. **Instalação.** `broto preparar`, os dois instaladores e a imagem da máquina instalam as peças
   sem os recomendados. O diagnóstico diz se a tela tem a área completa ou só o gerenciador.
5. **Miniatura leve, que não pisca.** Uma ordem própria (`miniatura`) devolve um JPEG reduzido
   (~3 KB) só da tela que já está ligada, não conta como uso e nunca liga a tela; desligada, a rota
   devolve 204. Na página, por baixo fica sempre a área de trabalho em repouso; a foto nova só troca a
   velha depois de carregada, um pedido por vez, só com a miniatura visível e a aba à vista (a cada
   2,5 s trabalhando, a cada 15 s parado). Foto de uma cor só (tela ainda desenhando) não entra. O
   computador de uma pessoa nunca vira miniatura.
6. **O agente sabe onde está.** O prompt descreve a área de trabalho e que um programa com janela
   rodado pelos comandos abre na tela dele.

## Consequências

- Quem assume a tela encontra um computador: menu, pastas, terminal e navegador, como num Linux.
- Cerca de 60 MB a mais na instalação da tela; a memória por agente sobe pouco (as peças são
  pequenas e sem composição).
- A miniatura custa ~3 KB a cada 2,5 s, só enquanto alguém olha.
