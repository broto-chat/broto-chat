# Configuração do servidor

Todas as variáveis de ambiente do servidor ficam num esquema só, em `packages/config/src/index.ts`.
Nenhuma é obrigatória: sem chave de IA, os agentes rodam no modo demonstração. Numa VPS
instalada pelo `instalar.sh`, as variáveis ficam em `/etc/broto-chat.env`, que só o root lê (veja
[vps.md](vps.md)); depois de mudar, `sudo systemctl restart broto-chat`.
Com Docker, ficam no `docker-compose.yml`. No desenvolvimento, ficam num `.env` (modelo em
[.env.example](../.env.example)).

Valor inválido derruba o servidor na subida, com a mensagem de qual variável está errada.

## Endereço e rede

| Variável | Padrão | O que faz |
|---|---|---|
| `PORT` | `3000` | Porta do servidor. |
| `HOST` | `0.0.0.0` | Onde escutar: `0.0.0.0` (a rede toda) ou `127.0.0.1` (só este computador, como no app). |
| `PUBLIC_URL` | `http://localhost:3000` | Endereço que o navegador usa. Vale para links, cookies e o retorno do OAuth dos apps. |
| `ENDERECO_INTERNO` | `http://localhost:PORT` | Por onde as máquinas deste servidor chegam até ele (servidor atrás de proxy). |
| `TRUST_PROXY` | `false` | `true` só atrás de um proxy de confiança (nginx, Tailscale Funnel). O IP passa a vir de `X-Forwarded-For`. |
| `CONEXOES_REDE_INTERNA` | vazio | Hosts da rede interna que os apps por HTTP podem alcançar, separados por vírgula (ex.: `localhost:8765,10.0.0.7`). Sem isso, endereço interno é recusado. |
| `CONEXOES_STDIO` | automático | Apps por comando local (MCP stdio). Sem valor: ligados só no app de computador; num servidor exposto, desligados. |

## Dados e segredos

| Variável | Padrão | O que faz |
|---|---|---|
| `DATA_DIR` | `.broto` | Pasta do banco SQLite, do segredo e do computador de cada agente. Só o dono lê (permissão 700): o servidor a cria assim e fecha ao subir a que já existia aberta. |
| `BROTO_SECRET` | gerado | Segredo-mestre (mínimo 32 caracteres); as chaves de cifra derivam dele. Sem ele, um é gerado em `DATA_DIR/segredo`. |
| `BROTO_SECRET_NOVO` | gerado | Só para `broto-servidor segredo-trocar` (ADR 0079): o segredo novo. |
| `WEB_DIR` | vazio | Pasta do front compilado, servida pelo servidor em produção. |
| `MAQUINA_BIN` | vazio | O programa da máquina já compilado; liga as máquinas "Neste servidor". |
| `APP_TOKEN` | vazio | Token do app de computador que ligou o servidor; abre as rotas de sistema (cópia do banco, agentes trabalhando). |

## Contas, cadastro e e-mail

| Variável | Padrão | O que faz |
|---|---|---|
| `CADASTRO_ABERTO` | automático | Cadastro sem convite depois da primeira conta. Sem valor: aberto só em endereço local; em endereço público, fechado. |
| `ENTRAR_NESTE_COMPUTADOR` | `desligado` | "Entrar neste computador" sem senha (#356). Só vale com `HOST` em loopback, `APP_TOKEN` e o pedido vindo do próprio computador. |
| `SMTP_URL` | vazio | Servidor de e-mail para convites e avisos: `smtps://usuario:senha@host:465` ou `smtp://host:25` (texto puro, só em rede local). Com usuário na URL, entra com AUTH LOGIN. Sem ele, o convite vira só um link para copiar. |
| `SMTP_DE` | `broto.chat <naoresponda@broto.chat>` | Remetente dos e-mails. |
| `LIMITE_TENTATIVAS` | `10` | Falhas de entrada por IP (ou por e-mail) na janela antes de responder 429. |
| `LIMITE_JANELA_S` | `900` | Janela do limite de tentativas, em segundos. |

## IA

| Variável | Padrão | O que faz |
|---|---|---|
| `ANTHROPIC_API_KEY` | vazio | Chave usada quando o workspace não cadastrou a sua. |
| `OPENAI_API_KEY` | vazio | Idem, para a OpenAI ou um compatível. |
| `OPENAI_BASE_URL` | vazio | Endereço de um provedor compatível com a OpenAI. |
| `OLLAMA_URL` | `http://localhost:11434` | Ollama local, o provedor sem nuvem. |
| `CLAUDE_BIN` | `claude` | Comando do Claude Code, para agentes que rodam com ele. |
| `CODEX_BIN` | `codex` | Comando do Codex, para agentes que rodam com ele. |
| `MAX_CONTAS_IA` | `50` | Teto de contas de IA em uso por workspace. |
| `CONTAS_IA_REDE_PRIVADA` | `false` | Aceita contas de IA locais em rede privada (10/8, 172.16/12, 192.168/16). |
| `PROVEDOR_REPETICOES` | `2` | Repetições de uma chamada ao provedor em erro passageiro (429, 5xx, rede); `0` desliga. |
| `PROVEDOR_RECUO_MS` | `1000` | Espera antes da primeira repetição, em ms; dobra a cada uma. |
| `PROVEDOR_RECUO_MAX_MS` | `30000` | Teto da espera entre repetições, em ms. |
| `VOZ_URL`, `VOZ_API_KEY`, `VOZ_MODELO` | vazio | Transcrição das mensagens de voz (ADR 0077), no formato `/audio/transcriptions` da OpenAI. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | vazio | App OAuth do Google (aplicativo da Web) para as Reuniões seguirem a agenda de cada pessoa, só leitura. Endereço de volta autorizado: `PUBLIC_URL` + `/api/agenda/google/volta`. Sem eles, a agenda não aparece. |
| `MEMORIA_EMBEDDINGS` | `desligado` | Busca por similaridade na memória dos agentes, com embeddings do Ollama (ADR 0033). |
| `MEMORIA_EMBEDDING_MODELO` | `nomic-embed-text` | Modelo de embedding do Ollama para essa busca. |

## Trabalho dos agentes

| Variável | Padrão | O que faz |
|---|---|---|
| `EXECUCOES_SIMULTANEAS` | pela memória | Trabalhos de agente ao mesmo tempo neste servidor. Sem valor: 2 por GB de memória, de 4 a 50. |
| `COMANDO_TIMEOUT_S` | `60` | Tempo máximo de um comando do agente, em segundos (até 600). |
| `COMANDO_MAX_SAIDA_KB` | `256` | Saída máxima de um comando, em KB; passou disso, o comando é encerrado. |
| `FERRAMENTAS_LIMITE` | `60` | Acima de quantas ferramentas de apps elas saem da lista inicial e o agente as acha por busca (ADR 0041); `0` manda todas. |
| `AGENDADOR_MS` | `30000` | Intervalo do agendador de rotinas, em ms. |

## Atualização, logs e auditoria

| Variável | Padrão | O que faz |
|---|---|---|
| `BROTO_INSTALACAO` | vazio | Como o servidor foi instalado (ADR 0058): `vps` (atualiza pelo botão e de madrugada) ou `docker` (mostra o comando). Sem valor, não procura versão nova. |
| `CANAL` | `estavel` | Canal de atualização (`estavel` ou `beta`), mostrado na tela Servidor. |
| `LOG_NIVEL` | `info` | Nível mínimo dos logs: `debug`, `info`, `warn` ou `error`. |
| `LOG_FORMATO` | `texto` | `json` (uma linha por evento) ou `texto`. Veja [observabilidade.md](observabilidade.md). |
| `METRICAS_TOKEN` | vazio | Token (mínimo 32 caracteres) que abre `GET /api/metricas`. Sem ele, as métricas ficam fechadas. |
| `AUDITORIA_WEBHOOK_URL` | vazio | Webhook que recebe a auditoria exportada (JSON Lines). Sem ele, só o download existe. O envio não segue redirecionamento e espera no máximo 10 s; campo com nome de segredo (senha, token, chave, cookie e afins), em qualquer nível, sai como `[oculto]`. |
| `NODE_ENV` | `development` | `development`, `test` ou `production`. |
