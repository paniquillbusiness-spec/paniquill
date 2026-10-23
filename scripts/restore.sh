#!/usr/bin/env bash
# Restores a database backup made by backup.sh. THIS REPLACES the current data.
# Usage:  scripts/restore.sh backups/db-20260101-020000.sql.gz            (docker compose)
#         DATABASE_URL=postgres://... scripts/restore.sh backups/db-....sql.gz
set -euo pipefail
cd "$(dirname "$0")/.."
FILE="${1:?Give the backup file, for example backups/db-20260101-020000.sql.gz}"
[ -f "$FILE" ] || { echo "File not found: $FILE" >&2; exit 1; }
read -r -p "This will REPLACE the current database with $FILE. Type YES to continue: " ok
[ "$ok" = "YES" ] || { echo "Cancelled."; exit 1; }
if [ -n "${DATABASE_URL:-}" ]; then
  gunzip -c "$FILE" | psql -v ON_ERROR_STOP=1 "$DATABASE_URL"
else
  gunzip -c "$FILE" | docker compose exec -T db psql -v ON_ERROR_STOP=1 -U paniquill paniquill
fi
echo "Restore finished."
