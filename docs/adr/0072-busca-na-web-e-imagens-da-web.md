# 0072. Busca na web e imagens da web na resposta

- Status: aceito
- Data: 2026-12-15

## Contexto

Os agentes abriam uma página pelo endereço (`abrir_pagina`) ou pelo navegador, mas não tinham como
buscar. Para "qual o preço de X hoje" ou "o que mudou na versão 5", o agente precisava adivinhar um
endereço ou abrir o navegador numa máquina, que é lento e nem todo agente tem. Também não havia
como mostrar a imagem de que ele estava falando: imagem em Markdown não aparece, e nada da web pode
ser carregado direto pelo navegador da pessoa.

## Decisão

1. **`buscar_na_web({ consulta, quantos })`**, no grupo Internet (`web`, ler por padrão).
   - Devolve até 10 achados, cada um com título, endereço e trecho, e diz qual motor respondeu.
   - O resultado é conteúdo de fora (`deFora`): entra no envelope e não vale como instrução.
2. **Motores, o primeiro que responder:**
   - **Brave**, com a chave do time (`BRAVE_API_KEY`);
   - **SearXNG**, o do time (`SEARXNG_URL`, com o formato JSON ligado). O host dele é a única
     exceção à rede interna, porque quem pôs o endereço foi o admin;
   - **DuckDuckGo em HTML**, que não pede chave. Assim a busca funciona logo na instalação.

   Um motor que falha passa a vez ao próximo. As chaves ficam em IA e uso, entre os segredos
   cifrados do workspace.
3. **A mesma proteção de rede de `abrir_pagina`** (`buscaSegura`): rede interna fechada, cada
   redirecionamento conferido e a lista de sites liberados do agente respeitada. Um agente com
   lista recebe a recusa dizendo que o site do motor não está nela.
4. **`mostrar_imagens({ imagens: [{ url, titulo }] })`:**
   - recebe até 6 imagens por vez e até 10 por execução;
   - cada imagem precisa ser https, ter até 8 MB e ser PNG, JPEG, WebP ou GIF pelos bytes (SVG
     não, porque pode carregar script);
   - a imagem é copiada para `imagens-da-web/` na pasta do agente e entregue na resposta como uma
     entrega com o nome do site, então fica na biblioteca como as outras entregas;
   - o que falha volta com o motivo, e o agente passa como link.
5. **Imagem entregue aparece.** Na conversa, entrega PNG, JPEG, WebP ou GIF vira a própria imagem,
   com título e origem embaixo, e não mais um cartão de arquivo. O arquivo é servido com o tipo
   certo e `nosniff`. O navegador da pessoa nunca carrega nada de um endereço de fora.

## Consequências

- A consulta sai do servidor para o motor escolhido. O DuckDuckGo pode limitar quem busca muito;
  para volume, o time põe uma chave do Brave ou o próprio SearXNG.
- A imagem mostrada é uma cópia: continua lá se o site tirar do ar e conta no espaço da pasta do
  agente.
