#!/bin/bash
# Troca o app do broto.chat instalado no Mac por um build da main, sem tag e sem release.
# Uso: scripts/rebuild-mac.sh   (de dentro do clone do repositório)
# Variáveis opcionais: BROTO_APP, BROTO_DB, BROTO_PORTA, BROTO_REBUILD_DIR (onde ficam backups e worktree).
# Ordem: build -> backup do banco (com o servidor ainda no ar) -> troca do app -> confere /api/health.
# Se o backup falhar, sai com erro e não troca o app. Se o servidor não responder depois da troca,
# sai com erro e diz onde está o app guardado para rollback. Passo a passo: docs/rebuild-do-app.md
set -euo pipefail
REPO="$(git rev-parse --show-toplevel)"
APP="${BROTO_APP:-/Applications/broto.chat.app}"
DB="${BROTO_DB:-$HOME/Library/Application Support/broto.chat/dados/broto.db}"
PORTA="${BROTO_PORTA:-47821}"
BASE="${BROTO_REBUILD_DIR:-$HOME/broto-rebuild}"
umask 077
mkdir -p "$BASE"
chmod 700 "$BASE"
mkdir "$BASE/rebuild.lock" 2>/dev/null || { echo "ABORTA: já há rebuild rodando ($BASE/rebuild.lock)"; exit 2; }
WT=""
trap 'rmdir "$BASE/rebuild.lock" 2>/dev/null; [ -n "$WT" ] && git -C "$REPO" worktree remove --force "$WT" 2>/dev/null || true' EXIT
saude() { curl -s -m 3 "127.0.0.1:$PORTA/api/health" || true; }
commit_de() { printf '%s' "$1" | sed -n 's/.*"commit":"\([0-9a-f]*\)".*/\1/p'; }

git -C "$REPO" fetch -q origin
SHA=$(git -C "$REPO" rev-parse --short=7 origin/main)
echo "commit: $SHA"
[ "$(commit_de "$(saude)")" = "$SHA" ] && { echo "app já está em $SHA, nada a fazer"; exit 0; }

WT="$BASE/wt-$SHA"
git -C "$REPO" worktree remove --force "$WT" 2>/dev/null || true
git -C "$REPO" worktree add --detach "$WT" origin/main >/dev/null
cd "$WT"
bun install --frozen-lockfile
bun run build
bun run app:mac
NOVO="$WT/apps/desktop/build/pacote/broto.chat-darwin-arm64/broto.chat.app"
[ -d "$NOVO" ] || { echo "ERRO: pacote não gerado"; exit 1; }
codesign --verify --deep --strict "$NOVO"

# backup do banco real, antes de parar o servidor
[ -f "$DB" ] || { echo "ERRO: $DB não existe"; exit 1; }
BK="$BASE/backup-db-antes-$SHA.db"
rm -f "$BK"
sqlite3 "$DB" ".backup '$BK'"
TAM=$(stat -f %z "$BK")
IC=$(sqlite3 "$BK" "pragma integrity_check")
NT=$(sqlite3 "$BK" "select count(*) from sqlite_master where type='table'")
echo "backup do banco: $TAM bytes, integrity=$IC, tabelas=$NT"
if [ "$TAM" -lt 100000 ] || [ "$IC" != "ok" ] || [ "$NT" -lt 5 ]; then
  echo "ERRO: backup do banco inválido, app NÃO trocado"; rm -f "$BK"; exit 1
fi

# guarda o app atual para rollback
ANT=$(commit_de "$(saude)")
ROLLBACK="$BASE/backup-app-pre-$SHA"
rm -rf "$ROLLBACK"
cp -R "$APP" "$ROLLBACK"

# o pedido de fechar via osascript costuma dar timeout; sem fechar o antigo, o servidor novo não sobe
osascript -e 'quit app "broto.chat"' || true
for _ in $(seq 1 10); do pgrep -f "$APP/Contents" >/dev/null || break; sleep 1; done
if pgrep -f "$APP/Contents" >/dev/null; then
  echo "app antigo não fechou em 10s: pkill -9"
  pkill -9 -f "$APP/Contents" || true
  sleep 2
fi
pkill -9 -f broto-servidor || true
pkill -9 -f broto-notch || true
sleep 2
pgrep -f "$APP/Contents|broto-servidor|broto-notch" >/dev/null && { echo "ERRO: processo antigo ainda vivo, app NÃO trocado"; exit 1; }

rm -rf "$APP"
cp -R "$NOVO" "$APP"
codesign --verify --deep --strict "$APP"
open "$APP"

r=""
for _ in $(seq 1 24); do r=$(saude); [ -n "$r" ] && break; sleep 10; done
echo "$r"
[ -n "$r" ] || { echo "ERRO: servidor NÃO subiu depois da troca. Rollback: $ROLLBACK"; exit 1; }
[ "$(commit_de "$r")" = "$SHA" ] || { echo "ERRO: o servidor no ar não é o commit $SHA. Rollback: $ROLLBACK"; exit 1; }
echo "ponte GET: $(curl -s -o /dev/null -w '%{http_code}' "127.0.0.1:$PORTA/api/mcp/ponte") (404 é erro)"
pgrep -fl broto-servidor || echo "servidor NÃO rodando"
pgrep -fl broto-notch || echo "notch NÃO rodando"
echo "app anterior era ${ANT:-desconhecido}. Rollback: $ROLLBACK. Banco: $BK"
echo "Anote no runbook se o macOS pediu liberação do Chaveiro (observe a tela)."
