# 0051. Tempo real que retoma de onde parou (SSE com id)

- Status: proposto
- Data: 2026-12-14
- Tarefa: #694. Só o servidor. A web (guardar o último id e tratar "recarregue") vem na #696.

## Contexto

Se a conexão cai ou o notebook dorme, a web perde os avisos do meio e só relê o painel. Conversa
aberta, execuções e caixa ficam desatualizadas até um F5. O navegador já sabe pedir o que faltou:
o `EventSource` manda o cabeçalho `Last-Event-ID` com o último `id:` que recebeu.

## Decisão

1. **A central numera e guarda.** Cada aviso de um workspace recebe um número crescente e a central
   guarda os últimos 500 avisos ou 5 minutos, o que vier primeiro. Só em memória, sem tabela nova,
   o que o SSE já manda hoje e nada além disso.
2. **O id é `época.número`.** A época é um sorteio de 8 hex, feito por servidor e por workspace.
   Id de outro servidor (reinício) ou de outro workspace nunca casa com a época de quem recebe.
3. **Cada aviso sai com `id:`.** Ao reconectar com `Last-Event-ID`, o servidor reenvia o que faltou,
   em ordem, passando pelo mesmo filtro de visibilidade da conexão nova (#257, #593). O reenvio e a
   escuta começam no mesmo instante, então nada some e nada repete.
4. **Contrato do "recarregue".** Quando não dá para retomar, logo depois de `pronto` vem
   `event: recarregue` com `data: {"motivo":"..."}`. Motivos: `fora-da-janela` (o buraco é maior que
   o guardado), `desconhecido` (id malformado, de um número que ainda não existe ou de um workspace
   sem histórico) e `outro-servidor` (época diferente: servidor reiniciado ou outro workspace).
   A web, ao receber, relê o painel e a tela aberta, como faz hoje depois de uma queda.
   Sem `Last-Event-ID` (primeira conexão), nada é reenviado e não vem "recarregue".
5. **Limite de memória fixo:** 500 avisos por workspace, podados a cada aviso novo.

## Consequências

- Quem fica sem ver um aviso por filtro não recebe `id:` dele; ao reconectar, o reenvio filtra de
  novo e dá o mesmo resultado.
- Reiniciar o servidor sempre gera um "recarregue" para quem estava conectado.
- Pedir revisão de segurança do @dev6: o reenvio usa a mesma função de visibilidade da conexão.
