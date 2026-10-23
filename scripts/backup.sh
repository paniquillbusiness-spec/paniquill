#!/usr/bin/env bash
# Paniquill backup: saves the database (and uploaded photos) into ./backups, keeps the newest 14 days.
# Usage:  scripts/backup.sh            (when the site runs with docker compose)
#         DATABASE_URL=postgres://... scripts/backup.sh   (any other host)
# Run it every night with cron, for example:  0 2 * * * cd /opt/paniquill && scripts/backup.sh >> backups/backup.log 2>&1
# IMPORTANT: also keep a safe copy of DATA_ENCRYPTION_KEY (from .env). Without it, private journal data in a backup cannot be read.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${BACKUP_DIR:-backups}"; KEEP_DAYS="${KEEP_DAYS:-14}"
mkdir -p "$OUT"
STAMP="$(date +%Y%m%d-%H%M%S)"
if [ -n "${DATABASE_URL:-}" ]; then
  pg_dump --no-owner --clean --if-exists "$DATABASE_URL" | gzip > "$OUT/db-$STAMP.sql.gz"
else
  docker compose exec -T db pg_dump -U paniquill --no-owner --clean --if-exists paniquill | gzip > "$OUT/db-$STAMP.sql.gz"
  docker compose exec -T api tar -C /data -czf - uploads > "$OUT/uploads-$STAMP.tar.gz" || echo "No uploads saved (none yet)"
fi
# A backup that is too small is almost certainly broken
[ "$(stat -c %s "$OUT/db-$STAMP.sql.gz")" -gt 1000 ] || { echo "Backup looks empty, please check." >&2; exit 1; }
find "$OUT" -name 'db-*.sql.gz' -mtime +"$KEEP_DAYS" -delete
find "$OUT" -name 'uploads-*.tar.gz' -mtime +"$KEEP_DAYS" -delete
echo "Backup saved: $OUT/db-$STAMP.sql.gz"
