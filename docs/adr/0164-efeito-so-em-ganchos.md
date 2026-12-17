# 0164. Efeito só em ganchos: useEffect fora do produto

- Status: aceito
- Data: 2026-12-17
- Relacionado: [0087](0087-contrato-do-projeto-e-confianca-para-muitos-agentes.md)

## Contexto

O app web tinha 170 chamadas de `useEffect` e `useLayoutEffect` em 77 arquivos (mais 17 no app de
celular). Efeito pede nuance: dependência esquecida ou a mais, laço de render, estado copiado de
prop guardado em efeito, `biome-ignore` para calar a checagem de dependências e remendos de ordem.
Agentes erram isso com frequência, e a revisão pega só parte. Times que rodam milhares de PRs de
agentes por mês chegaram à mesma saída: proibir o efeito no código de produto e deixar só uma pasta
de ganchos sancionados, cada um com um nome que diz para que serve. Pela ordem do ADR 0087, a classe
de erro some pelo código e pela checagem, e não pela revisão.

O levantamento dos 170 usos deu os padrões abaixo. Alguns efeitos faziam duas coisas (carregar e
remendar com avisos, ouvir e ter timer) e viraram dois ganchos, por isso as chamadas somam mais.

| Padrão | Gancho | Chamadas depois |
| --- | --- | --- |
| Carregar dado da API, com cancelamento, recarga por aviso do workspace, a cada N segundos ou depois de uma pausa de digitação | `useCarrega` | 73 |
| Assinar evento do DOM (teclado, clique fora, rolagem, `storage`, `hashchange`, evento próprio) | `useEvento` | 24 |
| Sincronizar sistema de fora do React | um gancho por sistema: `useMandaParaOApp`, `useAcoesNaJanela`, `useMudancasDoComputador` (ponte do app); `useVagaDoMascote`, `useReacoesDoMascote`, `useGestosDoMascote`, `useReacaoPedida`, `usePonteiroNoElemento` (mascote); `useTelaVnc`, `useMiniaturaDaTela` (tela remota); `useEstiloNaPagina`; `useVoltaNoEndereco`, `useRotaPelaHash`; `usePosicaoDoBalao`; `useAoAbrirConversa`, `useRolagemDaConversa`; `useTrocaDeRascunho`; `useWorkspaceDaRota` | 36 |
| Assinar avisos do workspace e remendar a lista já carregada | `useAvisos` | 11 |
| Timer de uma vez, hora marcada e intervalo | `useDepois`, `useAte`, `useIntervalo` | 20 |
| Estado que copia prop ou zera quando algo muda (não devia ser efeito) | `useQuandoMuda`, ajuste no render | 9 |
| Foco e rolagem depois de desenhar | `useFoco`, `useRolaAte` | 7 |
| Montar e desmontar (soltar microfone, devolver o foco, guardar o rascunho, soltar o botão de segurar) | `useSoltaMicrofoneAoSair`, `useFocoDaJanela`, `useGuardaRascunhoAoSair`, `useEspera`, `useRelogio`, `useDicasDaPagina` | 11 |
| Altura do campo, tamanho do elemento, visibilidade, media query | `useAlturaDoTexto`, `useAoRedimensionar`, `useVisivel`, `useMidia` | 7 |

## Decisão

1. **Efeito só em `apps/web/src/ganchos/`.** A regra `sem-useeffect` do `broto.json` barra
   `useEffect(` e `useLayoutEffect(` (com ou sem `React.`) em `apps/web/src` e `apps/mobile/src`,
   fora dessa pasta e dos testes. O id é minúsculo porque o contrato só aceita ids assim.
2. **Os ganchos guardam a função mais nova** (`useEffectEvent`). Quem chama não lista dependência
   do que a função lê; passa só as `chaves` que fazem o trabalho começar de novo (o workspace, o id).
   Não há mais closure velha nem `biome-ignore` de dependência.
3. **Cada gancho tem a parte que roda isolada e testada** (`assina`, `comecaCarga`, `comecaIntervalo`,
   `comecaDepois`, `comecaAte`, `mudou`, `ajustaAltura`), e um teste de render que confere que nada
   toca no DOM durante o render.
4. **Estado derivado não ganha gancho.** Vira cálculo no render; quando um estado local precisa
   recomeçar porque uma prop mudou, `useQuandoMuda` ajusta no próprio render (o padrão do React de
   guardar o valor anterior), ou a tela usa `key`.
5. **Nenhum escape genérico.** `useSincroniza`, `useSincronizaAntesDePintar`, `useAoMontar` e
   `useAoDesmontar` são `useEffect` com outro nome: se ficassem à mão, o próximo agente os usaria
   para tudo e a regra perderia o sentido. O caminho mais curto tem de ser o certo. Por isso eles
   vivem só em `ganchos/interno.ts`, como peça de montar os ganchos nomeados, e a regra
   `gancho-generico-so-em-ganchos` barra importar `ganchos/interno` fora da pasta. Cada sistema de
   fora do React tem o seu gancho, com o nome do que faz (ponte do app, mascote, tela remota,
   endereço, balão, rascunho). Quem precisa de um padrão novo cria um gancho assim, com teste.
6. **Lojas de módulo usam `useSyncExternalStore`**, sem efeito: a delegação entre agentes e o estado
   de atualização do servidor deixaram o contador de render forçado.
7. **O app de celular fica na catraca.** Ele roda em outro ambiente (React Native) e não pode
   importar do app web. Ainda não tem pasta de ganchos, e a regra barra uso novo lá também; os 17
   usos antigos saem quando a pasta dele existir.

## Consequências

- O app web não tem nenhum efeito fora de `ganchos/`; a catraca da regra guarda só o celular.
- Saíram 14 `biome-ignore` de dependência de efeito, e a catraca de `checagem-desligada` desceu junto.
- O calendário (`DataEscolha`) voltou a trocar de mês pelos botões de mês anterior e seguinte: o
  efeito antigo tinha o mês nas dependências e o puxava de volta para o mês do dia em foco.
- Toques seguidos no Broto (o gesto bravo) seguem contando depois que ele congela e volta: o
  ouvinte agora fica na caixa, que não troca, e não no elemento do mascote, que remonta.
- O rascunho do SSO só volta ao salvo quando o salvo muda, e não a cada novidade do workspace.
- As regras novas levam `exemplos` (`casa` e `naoCasa`). O validador deste ramo aceita o campo mas
  ainda não confere os exemplos.
- Rolagem da conversa, altura dos campos e posição do balão rodam antes de pintar, como já rodava a
  rolagem; os campos de mensagem deixam de piscar na altura antiga.
