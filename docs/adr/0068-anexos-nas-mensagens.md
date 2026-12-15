# 0068. Anexos nas mensagens: o arquivo vai para a pasta do agente

- Status: aceito
- Data: 2026-12-15

## Contexto

A pessoa não tinha como mandar um arquivo para um agente: um print de erro, uma planilha de
clientes, um PDF de contrato. Restava colar o conteúdo no texto ou pôr o arquivo na máquina por
fora.

## Decisão

1. **O arquivo sobe antes e vai na mensagem pelo id:**
   - `POST /conversas/:id/anexos` recebe o corpo cru, só `application/octet-stream`. Outro site
     não manda esse tipo sem pré-voo.
   - O nome vai em `x-nome`, limpo (sem pasta nem caractere de controle, até 120 caracteres).
   - Até 10 MB por arquivo, o limite de corpo do servidor.
   - O arquivo fica em `DATA_DIR/anexos/<workspace>/<id>`, com permissão 600, e a tabela `anexos`
     guarda nome, tipo, tamanho, quem mandou e em qual conversa.
   - A mensagem leva até 10 ids. Cada anexo vai numa mensagem só, de quem o mandou e da mesma
     conversa.
2. **Mensagem só com anexo vale.** Ela ganha uma parte `anexo` por arquivo.
3. **Baixar:** `GET /anexos/:id`, só para quem participa da conversa.
   - PNG, JPEG, WebP e GIF abrem na tela.
   - O resto vai como `application/octet-stream` com `attachment`, para o navegador nunca
     interpretar um HTML enviado.
   - A resposta leva sempre `nosniff` e CSP `sandbox`.
4. **O agente recebe na pasta dele:**
   - antes de cada execução, os anexos da conversa (ou da thread) são copiados para
     `recebidos/<6 do id>-<nome>`;
   - o pedido e o histórico ganham a linha `[Anexos na sua pasta: …]`, com tipo e tamanho;
   - ele lê com as ferramentas de arquivo que já tem.
5. **Imagem, o agente vê:** a nova ferramenta `ver_imagem` (PNG, JPEG, WebP ou GIF, até 5 MB)
   devolve a imagem no resultado. O resultado de ferramenta passou a levar o tipo da imagem
   (`imagemTipo`), que antes era sempre PNG, e os provedores usam esse tipo.
6. **Na tela:**
   - o + do campo ganha "Anexar arquivos", e colar ou soltar arquivos no campo também anexa;
   - os arquivos sobem na hora e aparecem acima do campo, com o nome e o tamanho, e dá para
     tirar cada um antes de enviar;
   - na mensagem, a imagem aparece e o resto vira um cartão que baixa.

## Consequências

- Anexo que não foi enviado, e anexo de conversa apagada, ficam no disco. A limpeza fica para
  depois.
- A cópia na pasta do agente é por agente: num canal, cada agente chamado tem a sua.
- O provedor local (Ollama) e o Claude Code recebem a linha do anexo, mas não a imagem pelo
  `ver_imagem`.
