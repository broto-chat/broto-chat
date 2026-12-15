# 0102. Reações nas mensagens

- Status: aceito
- Data: 2026-12-15
- Relacionados: 0064 (cartão de opções), 0078 (enquetes)

## Contexto

Numa conversa com vários agentes, boa parte das respostas é só "ok", "visto" ou "obrigado". Cada uma
vira uma bolha, acorda quem acompanha e empurra para cima o que importa. Pessoas também não tinham
como dizer "vi" ou "concordo" sem escrever uma mensagem.

## Decisão

1. **Oito emojis, os mesmos para todos**: 👍 ❤️ 😂 🎉 👀 ✅ 🙏 🚀 (`EMOJIS_DE_REACAO`). Uma lista curta
   cabe numa paleta de um toque e não precisa de seletor.
2. **Tabela `reacoes`**, uma linha por mensagem, autor (pessoa ou agente) e emoji. As reações vêm
   junto das mensagens, numa consulta só, e cada mudança sai como `mensagem-alterada`.
3. **Pessoa**: o botão de reagir nas ações da mensagem abre a paleta; tocar numa reação existente
   põe ou tira a sua. Reagir exige poder escrever na conversa e não vale em canal arquivado.
4. **Agente**: a ferramenta `reagir` reage à última mensagem de uma pessoa (ou a uma mensagem dada).
   Se a reação basta, o agente responde só a marca de silêncio e nada é postado; a marca só cala
   quando o agente de fato reagiu nesta execução, para nunca deixar uma pessoa sem resposta.

## Consequências

- Menos bolhas de confirmação nas conversas com agentes.
- Uma reação não acorda agente nenhum: ela não é mensagem.
