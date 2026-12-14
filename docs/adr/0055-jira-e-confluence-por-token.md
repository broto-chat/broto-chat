# 0055. Jira e Confluence por token de API, além do OAuth

- Status: aceito
- Data: 2026-12-14
- Relacionados: 0047 (confiança em ferramentas de apps MCP)

## Contexto

O conector do Jira e do Confluence (Atlassian Rovo MCP, `https://mcp.atlassian.com/v2/mcp`) só entrava
por OAuth. Numa VPS de cliente isso costuma travar: o admin da organização Atlassian precisa liberar o
domínio de cada cliente MCP (Rovo MCP server › Domains). O Rovo MCP também aceita token de API, quando o
admin liga essa entrada: token pessoal como `Authorization: Basic base64(email:token)` e chave de conta
de serviço como `Authorization: Bearer <chave>`. Token de API não passa pela lista de domínios, mas
continua sujeito à lista de IPs da organização.

## Decisão

1. **Modos de token no catálogo.** `AppCatalogo.modosToken` lista outras entradas por token de um app.
   O Atlassian ganha `pessoal` (e-mail + token de API, vira `Basic`) e `servico` (chave de conta de
   serviço, vai como `Bearer`). O OAuth continua o padrão.
2. **O servidor monta o cabeçalho.** A rota recebe `modoToken`, `email` e `token`, confere que o modo
   existe para aquele app, que o e-mail é válido quando o modo pede, e que a chave de serviço não traz
   espaço (não dá para enfiar outro esquema). Guarda no cofre o valor pronto, como qualquer token.
3. **A tela explica o que o admin precisa fazer.** No OAuth, o aviso da lista de domínios; nos modos de
   token, onde gerar e que a entrada por token precisa estar ligada.

## Consequências

- Um cliente sem acesso ao admin para liberar domínio entra com token pessoal no mesmo dia.
- Os agentes agem como a pessoa do token (ou como a conta de serviço), com o que ela pode no Jira e no
  Confluence.
- Trocar o token de uma conexão `pessoal` pede criar a conexão de novo (a troca de token ainda não
  pede e-mail).
