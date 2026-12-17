# 0166. Lista lateral agrupada por setor, tipo ou atividade

- Status: aceito
- Data: 2026-12-17

## Contexto

A lista lateral misturava agentes e canais numa fila só, por atividade. Com mais agentes e
setores, ficou difícil achar quem é de qual área e separar conversa direta de canal.

## Decisão

- A lista ganha "Agrupar por": Setor, Tipo (agentes e canais) ou Atividade (a fila de antes).
  A escolha e os grupos recolhidos ficam guardados no navegador. As fixadas seguem no topo,
  fora dos grupos.
- Canal não tem setor no banco. O setor dele é deduzido dos agentes do canal: quando todos são
  do mesmo setor, o canal entra nele; senão, vai para "Todo o time". Assim nada muda no banco
  nem na API, e o canal acompanha quando um agente troca de setor.
- O agrupamento respeita o escopo da pessoa. O painel já chega filtrado (setores e agentes que
  ela vê), e a opção Setor só aparece para quem vê agentes de dois setores ou mais. Quem só vê o
  próprio setor, ou só os seus agentes, fica com Tipo e Atividade. Agente fora do escopo não
  conta para decidir o setor de um canal.

## Consequências

- Um canal com agentes de setores diferentes fica em "Todo o time", mesmo sendo de uma área.
  Se isso incomodar, o próximo passo é um setor próprio do canal, gravado no banco.
