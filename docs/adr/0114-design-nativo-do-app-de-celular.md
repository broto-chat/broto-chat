# 0114. Design nativo do app de celular

Data: 16/12/2026 · Estado: aceito

## Contexto

As primeiras telas do app de celular (ADR 0112 e 0113) saíram com tamanhos e espaços escolhidos tela a tela. Um app que vive no bolso é julgado pelo quanto parece do próprio sistema: o título grande que encolhe ao rolar, as listas de mensagens, os Ajustes agrupados, as bolhas que se juntam, a barra de abas.

## Decisão

- Um kit próprio em `apps/mobile/src/ui`, e as telas montadas só com ele:
  - `escala.ts` e `Texto`: a escala de texto do sistema, os estilos do iPhone (HIG) e os papéis do Material 3 no Android (semibold vira medium lá), com um tom das cores do tema.
  - `ritmo.ts`: conteúdo a 16 das bordas, espaços da escala (4 a 32), alvo de um dedo (44 no iPhone, 48 no Android), linha agrupada de 52 ou 56 e linha de conversa de 72 com rosto de 40 e divisória a partir de 68.
  - `LinhaDeLista`, `Secao` e `LinhaAgrupada`, `Botao`, `BotaoSegurar`, `Vazio` (o Broto e uma frase) e `EsqueletoDeLista` (carregando com a forma da lista, nunca uma rodinha solta).
  - `cabecalho.ts`: título grande nas raízes das abas, com o vidro do sistema no iPhone, e o voltar só com a seta nas telas empurradas.
- Cada aba é uma pilha própria, para o título grande e o encolher ao rolar.
- Cores só dos tokens: não lida em vermelho (o selo das abas), o que espera você em âmbar (contorno do cartão e selo), o que eu escrevo em azul, o resto em grafite. Listas agrupadas com a página um tom fora e os cartões por cima.
- Conversa em bolhas: as mensagens seguidas do mesmo autor se juntam (cantos internos menores), o rosto e a hora só na última, o nome do agente só em canal, um marcador por dia (Hoje, Ontem, o dia da semana, a data), passos e entregas como selos dentro da bolha e o campo de texto em pílula com o enviar dentro.
- A regra de texto cru do Biome fica desligada em `apps/mobile`: o texto passa pelo `Texto`, que ela não reconhece.

## Consequências

- Tela nova sai com o mesmo ritmo sem escolher número; trocar uma medida é mudar o kit.
- No navegador (exportação web, usada para conferir as telas), o título grande vira o título comum.
