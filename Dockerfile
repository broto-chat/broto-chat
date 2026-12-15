# Imagem única: o servidor serve a API e o front compilado; os dados ficam em /dados.
FROM oven/bun:1.4 AS build
WORKDIR /app
COPY . .
RUN bun install --frozen-lockfile && bun run --filter '@broto/web' build

FROM oven/bun:1.4-slim
WORKDIR /app
COPY --from=build /app /app
ENV NODE_ENV=production WEB_DIR=/app/apps/web/dist PORT=3000 DATA_DIR=/dados
# Sem root (#461): o usuário `bun` (uid 1000, já na imagem base) é dono só de /dados. O código em /app
# fica do root, só leitura para ele. Criar e dar dono antes do VOLUME faz o volume novo nascer dele.
RUN mkdir -p /dados && chown bun:bun /dados
VOLUME /dados
USER bun
EXPOSE 3000
# Sem curl na imagem slim: o próprio bun roda scripts/healthcheck.ts (health 200 com "publico" e ponte MCP diferente de 404).
HEALTHCHECK --interval=30s --timeout=8s --start-period=20s --retries=3 \
  CMD ["bun", "scripts/healthcheck.ts"]
CMD ["bun", "apps/server/src/main.ts"]
