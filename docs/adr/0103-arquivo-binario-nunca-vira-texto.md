# 0103. Arquivo binário nunca vira texto

- Status: aceito
- Data: 2026-12-15
- Relacionados: 0074 (imagem entregue), 0068 (anexos)

## Contexto

Um agente entregou gravações de teste (`.webm`) e prints num `.zip`. Na conversa, o cartão de cada
arquivo mostrava o começo dos bytes lidos como texto, e o arquivo baixado vinha como `text/plain`,
sem nome nem extensão. Duas causas: o cartão lia qualquer arquivo que não fosse imagem como UTF-8
(e o arquivo inteiro, para cortar 140 caracteres), e a rota do arquivo só conhecia alguns tipos e
caía em texto para todo o resto.

## Decisão

1. **O cartão só mostra texto de arquivo de texto.** Lê os primeiros 4 KB; formato binário conhecido,
   byte nulo, controle demais ou UTF-8 inválido viram o tamanho do arquivo no lugar do começo.
2. **O tipo vem da extensão, e na dúvida é binário.** Vídeo, áudio, zip e documentos do Office
   ganham o tipo certo; sem extensão conhecida, texto só se o conteúdo for texto, senão
   `application/octet-stream`. HTML e SVG continuam como texto, para não rodarem nada.
3. **O arquivo baixado tem nome.** A resposta leva `content-disposition` com o título da entrega e
   a extensão do arquivo: abre na aba o que o navegador mostra (texto, imagem, vídeo, áudio, PDF) e
   o resto baixa.
4. **Vídeo toca na conversa**, com o título embaixo para baixar.
5. **Cartões antigos** com resumo tirado de bytes deixam de mostrar o resumo; o arquivo em si nunca
   foi alterado.

## Consequências

- Um vídeo grande é servido inteiro numa resposta, sem pedidos por faixa: toca, mas pular para o
  meio depende do navegador ter baixado até ali.
