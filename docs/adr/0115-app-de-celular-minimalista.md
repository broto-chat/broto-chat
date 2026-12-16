# 0115. App de celular minimalista, sem abas

Data: 16/12/2026 · Estado: aceito (substitui a navegação e parte do visual do ADR 0114)

## Contexto

O primeiro design nativo (ADR 0114) pôs cinco abas embaixo e listas com cara de Ajustes. Para quem abre o app para falar com os agentes, a tela principal é a lista de conversas; Caixa, Agentes e Tarefas são páginas de visita. Cinco abas tomam o pé da tela e dividem a atenção; o que pede você já tem lugar fixo no topo.

## Decisão

- Sem barra de abas. O início é a lista de conversas: título grande desenhado no conteúdo (legenda com o time), os agentes em cima como rostos de 70 com o nome embaixo (quem trabalha ou espera primeiro), as conversas recentes e a busca numa cápsula de vidro no pé da tela, onde o dedo alcança, filtrando no lugar.
- Topo com dois botões redondos de vidro: o menu (gaveta) à esquerda e a Caixa à direita, com um ponto âmbar quando algo espera você. O fundo da barra e o título pequeno só aparecem depois que o título grande passa por baixo dela (200 ms, 4 pontos para cima).
- Gaveta à esquerda com o time, Conversas, Caixa, Agentes e Tarefas (contagens em âmbar no que espera você) e a pessoa com os Ajustes no pé.
- Caixa, Agentes e Tarefas são páginas com o mesmo título grande e o voltar de vidro. Ajustes, o perfil do agente e a tarefa abrem como folhas do sistema (85% da tela, com a alça), em grupos de canto 16 e títulos sem caixa alta; do perfil, Conversar troca a folha pela conversa.
- Linha de conversa: rosto de 60 com o selo na borda (contagem vermelha de não lidas, ou ponto âmbar quando o agente espera você, com um anel da cor do fundo), nome e função na mesma linha (a função cede espaço), hora à direita, a última mensagem ou o que o agente faz agora embaixo. Sem divisórias.
- Conversa: topo com o voltar, uma pílula de vidro no centro com o Broto, o nome e o estado (abre o perfil) e o botão de mais; bolhas de canto 22 que se juntam por autor; o campo de mensagem é um cartão de vidro de canto 24 flutuando no pé, com o enviar redondo que cresce quando há texto.
- Movimento: o que se toca afunda na mola e volta, com um toque leve de vibração; linhas entram subindo 8 pontos, uma depois da outra; mensagem minha entra subindo 12 pontos em 240 ms, a resposta aparece em 220 ms; o selo cresce ao chegar; a gaveta desliza em 280 ms. O Broto respira e pisca quando espera você, e respira mais rápido trabalhando. Tudo respeita o "reduzir movimento" do sistema.
- Vidro: o desfoque do sistema no iPhone (expo-blur) e o cinza cheio dos controles no Android, sem sombra nem brilho.
- Fonte do sistema (SF Pro, Roboto). A Inter da web pede uma licença (OFL) que ainda não está na lista do projeto; entra quando ela for aceita.

## Consequências

- O pé da tela fica para a busca e o campo de mensagem, que é onde o polegar trabalha.
- Uma página nova entra pela gaveta, não por uma aba.
