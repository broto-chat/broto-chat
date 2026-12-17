# 0167. Web por funções: cliente, primitivas e uma pasta por função, em PRs pequenos

- Status: aceito
- Data: 2026-12-17
- Relacionados: 0157 (estrutura de pastas como contexto), 0159 (forma do código), 0164 (efeito só
  em ganchos), 0158 (desempenho e pilotagem), 0165 (rotas do servidor por pasta)

## Contexto

O ADR 0157 desenhou a estrutura-alvo de `apps/web/src` (`funcoes/<funcao>/`, `cliente/`,
`primitivas/`, `ganchos/`) e deixou a migração para depois do ADR 0164. A web tem cerca de 200
arquivos em `telas/` e `ui/`, com 1.349 comentários e 13 arquivos na catraca de `arquivo-grande`.
Mover tudo num PR só abriria conflito com todo trabalho paralelo na web. Este ADR registra como a
migração anda, PR a PR, e as decisões que ela pediu no caminho.

## Decisão

### Ordem

Cada PR sai da `main` atualizada e entra nela antes do próximo começar.

1. `cliente/`: api, store, rota e o rascunho deste aparelho.
2. `primitivas/`: o genérico de `ui/`; as peças que buscavam dado recebem por props ou vão para a
   função dona, e as catracas `ui-nao-importa-telas` e `ui-nao-importa-cliente` zeram.
3. Registro das funções na casca.
4. Em diante: funções em levas, das mais isoladas para as mais ligadas. No fim, `telas/` e `ui/`
   deixam de existir.

### Como se move um arquivo

- `git mv` e as importações ajustadas; nenhuma lógica muda. O JS gerado por cada arquivo movido,
  sem as linhas de import, é igual ao de antes (conferido pelo transpilador do Bun a cada PR). As
  exceções, quando há, estão descritas abaixo, PR a PR.
- Comentário não viaja (ADR 0157). O porquê que valia a pena está no fim deste ADR.
- `biome-ignore` viaja. Não é explicação: é a supressão que a `checagem-desligada` já conta, e só sai
  quando o código mudar. Na `sem-comentario`, o caminho novo fica com exatamente o número delas.
- A catraca das outras regras segue o arquivo: a entrada troca de chave para o caminho novo com o
  mesmo número, e o `--descer` acerta o que caiu (a `arquivo-grande` cai junto com os comentários).

### 1. `cliente/`

- `api.ts`, `store.ts`, `rota.ts`, `rascunho.ts` e `rascunhoNoAparelho.ts` foram para `cliente/`.
  O rascunho é estado deste aparelho que a store e a api apagam; não é tela.
- O cliente não conhece tela. Três tipos de resposta da API moravam nas telas que os mostram e a
  api os importava de lá; foram para `cliente/respostas.ts` (`ResultadoModelosLocais`,
  `CapacidadeLocal`, `DetalheDaExecucao`).
- A store chamava as reações do mascote (`reage`, `espiadinha`, de `ui/Broto`) a cada aviso. Ela
  passou a expor `ligaReacoes(f)`, chamado no mesmo ponto e com o mesmo aviso de antes, e quem liga
  o mascote à store é a raiz (`mascoteNoStore.ts`, chamado no `main.tsx`). O `criarEventos` lê o
  estado por `pega()`, que devolve o mesmo objeto que ele lia direto.
- A regra `ui-nao-importa-cliente` passou a apontar para `cliente/`. O import de `ui/Lista` do
  rascunho, que contava em `ui-nao-importa-telas`, passou a contar nela: o total não mudou.

## Consequências

- Ramos abertos que mexem em `api.ts`, `store.ts` ou `rota.ts` terão conflito de renome; o git acha
  o arquivo novo pelo conteúdo, mas os comentários saíram.
- Quem importa `../api` passa a importar `../cliente/api`.

## O porquê que estava nos comentários

- **Api.** No 409 de uma decisão de aprovação o pedido mudou ou já foi decidido: o cartão recarrega
  para a pessoa ver a versão nova e o texto do servidor aparece (#557, #533, #560). O 507 é disco do
  servidor cheio: a tela de bloqueio abre na hora, por um evento, sem esperar o aviso. O pedido de
  senha nova responde igual para qualquer e-mail (#717). Os modelos locais só são lidos em
  127.0.0.1 quando a tela abre (#254). Conversa que sai do painel leva o rascunho dela e o das
  threads deste aparelho (#683).
- **Store.** Estado global mínimo: conta, painel do workspace aberto e execuções em curso; o SSE
  mantém em dia e as telas que precisam de mais ouvem os avisos. A caixa é montada no servidor e
  recarrega um pouco depois de qualquer novidade dela. O aviso de reunião chega também com a janela
  aberta atrás de outras, que é como o app de computador fica. Quando cargos, permissões, limites ou
  ajustes mudam, o painel é pedido de novo para dizer o que a pessoa pode.
- **Rota.** No navegador usa o history; na demonstração (`VITE_ROTA=memoria`), num quadro isolado,
  guarda o caminho em memória, e o endereço depois do `#` abre uma tela (`demo.html#/caixa`).
- **Rascunho** (#683, spec na #682). Fica só neste aparelho, em texto puro, por conta, workspace,
  conversa e thread; nunca vai ao servidor nem a log. A lógica é pura (recebe o armazém e a hora).
  Armazém quebrado vira vazio; cheio, o rascunho só não fica guardado; os mais velhos saem depois do
  máximo. O rascunho com menos de 1 h volta sem aviso.
