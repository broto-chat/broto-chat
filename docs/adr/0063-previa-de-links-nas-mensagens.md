# 0063. Prévia de links nas mensagens, lida pelo servidor e sem imagem

- Status: aceito
- Data: 2026-12-14
- Relacionados: 0062 (git com o GitHub do time); a proteção de rede é a dos agentes (#527)

## Contexto

Agentes respondem com links o tempo todo: um PR, uma página do cliente, um documento. Na
conversa, o link aparecia como um endereço cortado. Para saber do que se tratava, era preciso
abrir.

## Decisão

1. **Quem busca a página é o servidor do broto,** em `GET /api/w/:ws/previa?url=`. Só quem é do
   workspace pede, e o navegador da pessoa não fala com o site do link até ela clicar.
2. **A busca usa a proteção de rede dos agentes (`buscaSegura`).** Ela confere cada salto de
   redirecionamento e recusa a rede interna, sem exceções. Também recusa:
   - a porta do próprio broto;
   - endereço com usuário e senha;
   - esquema que não seja http ou https.
3. **Lê pouco:**
   - só `text/html`;
   - até 512 KB, parando no fim do `<head>`;
   - 5 s de prazo.
   Do `<head>` saem o título (Open Graph, depois `<title>`), a descrição e o nome do site (ou o
   host). Sem título, não há prévia.
4. **Sem imagem.** A `og:image` seria baixada pelo navegador de cada pessoa a partir do site de
   fora, o que revela quem leu e quando. Também dependeria de afrouxar a política de imagens da
   página. O cartão mostra só texto: site, título e até duas linhas de descrição.
5. **Uma prévia por mensagem:** o primeiro link fora de código. Ficam de fora:
   - link para o próprio broto;
   - mensagem do sistema.
6. **Cache:**
   - no servidor, 6 h para prévia achada, 15 min para falha, até 500 endereços, e pedidos iguais
     ao mesmo tempo viram uma busca só;
   - no navegador, uma por endereço enquanto a página está aberta.

## Consequências

- Uma página que só monta o título com JavaScript não tem prévia: o servidor não roda script.
- O site do link vê o servidor do broto, não a pessoa, e só quando alguém abre uma conversa com o
  link. Nada é buscado quando a mensagem chega.
- Num servidor sem saída para a internet, o link continua só link.
