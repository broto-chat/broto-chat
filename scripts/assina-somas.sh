#!/bin/sh
# Assina o SHA256SUMS com minisign (ADR 0072). Uso: sh scripts/assina-somas.sh <pasta com o SHA256SUMS>
# A chave secreta vem em MINISIGN_CHAVE_SECRETA (segredo do GitHub, chave gerada sem senha).
# Sem a chave, avisa e sai sem erro: o lançamento segue só com o SHA256SUMS, como hoje.
set -eu
PASTA="${1:?uso: assina-somas.sh <pasta>}"
if [ -z "${MINISIGN_CHAVE_SECRETA:-}" ]; then
  echo "sem MINISIGN_CHAVE_SECRETA: o SHA256SUMS fica sem assinatura"
  exit 0
fi
command -v minisign >/dev/null || { echo "minisign não está instalado" >&2; exit 1; }
umask 077
CHAVE="$(mktemp)"
trap 'rm -f "$CHAVE"' EXIT
printf '%s\n' "$MINISIGN_CHAVE_SECRETA" > "$CHAVE"
rm -f "$PASTA/SHA256SUMS.minisig"
minisign -S -s "$CHAVE" -m "$PASTA/SHA256SUMS" -x "$PASTA/SHA256SUMS.minisig" -t "broto.chat ${GITHUB_REF_NAME:-local}" < /dev/null
test -s "$PASTA/SHA256SUMS.minisig"
echo "assinado: $PASTA/SHA256SUMS.minisig"
