# broto.chat com Docker numa VPS

Para quem prefere contêiner ao `instalar.sh`. A imagem roda **sem root**: o processo é o usuário `bun` (uid 1000), dono só de `/dados`. O código em `/app` é do root e ele não escreve lá.

## Subir com HTTPS (Caddy) e cópia noturna

1. Aponte um domínio para o IP da VPS (portas 80 e 443 abertas).
2. Na pasta do projeto, crie o arquivo de ambiente `.env` com duas linhas:
   - `BROTO_DOMINIO=broto.exemplo.com`
   - `BROTO_SECRET=` seguido de um segredo de pelo menos 32 caracteres (`head -c 48 /dev/urandom | base64 | tr -d '\n'`). Guarde uma cópia **fora do servidor**: sem ele a cópia do banco não abre o cofre (ver `docs/copia-na-vps.md`).
3. `docker compose -f docker-compose.exemplo.yml up -d`.

Três serviços: `app` (sem porta no hospedeiro), `caddy` (80 e 443, certificado automático) e `copia` (toda noite às 03:30 UTC faz `VACUUM INTO` em `/dados/copias` e fica com as 14 mais novas; `COPIAS_MANTER` e `COPIA_HORA` ajustam). Fazer uma cópia agora: `docker compose -f docker-compose.exemplo.yml exec copia sh /app/scripts/copia-noturna.sh uma-vez`.

`BROTO_VERSAO` fixa a versão da imagem (padrão `latest`). Prefira fixar.

## Imagem pronta

Cada lançamento (tag `v*`) publica `ghcr.io/enrick-dev/broto-chat:<versão>` e `:latest` (amd64 e arm64). A assinatura da imagem entra com a T8.

## Volume antigo criado como root

Quem já tinha o volume `dados` de uma imagem antiga (root) corrige uma vez: `docker compose run --rm --user root --entrypoint chown app -R bun:bun /dados`.
