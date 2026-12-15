#!/bin/sh
# Cópia noturna do banco para o compose (#461): todo dia às 03:30 UTC roda `copia` (VACUUM INTO,
# o mesmo método do instalar.sh) em /dados/copias e deixa as COPIAS_MANTER mais novas (padrão 14).
# `sh copia-noturna.sh uma-vez` faz uma cópia agora e sai.
set -eu
DADOS="${DATA_DIR:-/dados}"
PASTA="${COPIAS_DIR:-$DADOS/copias}"
MANTER="${COPIAS_MANTER:-14}"
HORA="${COPIA_HORA:-03:30}"
umask 077
mkdir -p "$PASTA"

faz_copia() {
  NOME="broto-$(date -u +%Y-%m-%d_%H-%M-%S).db"
  trap 'rm -f "$PASTA/$NOME.parcial"' EXIT
  bun /app/apps/server/src/main.ts copia "$PASTA/$NOME.parcial"
  mv "$PASTA/$NOME.parcial" "$PASTA/$NOME"
  trap - EXIT
  ls -1 "$PASTA" | grep '^broto-.*\.db$' | sort -r | tail -n +"$((MANTER + 1))" | while read -r velha; do
    rm -f "$PASTA/$velha"
  done
  echo "cópia pronta: $PASTA/$NOME"
}

if [ "${1:-}" = "uma-vez" ]; then
  faz_copia
  exit 0
fi

while :; do
  agora=$(date -u +%s)
  hoje=$(date -u +%Y-%m-%d)
  # GNU date (imagem Debian) ou BSD date (teste no Mac)
  alvo=$(date -u -d "$hoje $HORA:00" +%s 2>/dev/null || date -u -j -f '%Y-%m-%d %H:%M:%S' "$hoje $HORA:00" +%s)
  [ "$alvo" -le "$agora" ] && alvo=$((alvo + 86400))
  sleep "$((alvo - agora))"
  faz_copia || echo "cópia falhou, tento de novo amanhã" >&2
done
