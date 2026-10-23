# Backups and restore

**What to back up**: the database (all users, orders, bookings, private journal data in encrypted form) and the uploaded photos. **And** the secret `DATA_ENCRYPTION_KEY`: without it, encrypted journal/chat data in a backup cannot be read.

## Make a backup
- VPS / docker compose: `scripts/backup.sh` (saves `backups/db-DATE.sql.gz` and `backups/uploads-DATE.tar.gz`, keeps 14 days).
- Any other host: `DATABASE_URL=postgres://... scripts/backup.sh` (database only; needs `pg_dump` installed).
- Render: also enable the database plan's own backups, and run the command above from your laptop with Render's external database address for extra copies.

## Restore
`scripts/restore.sh backups/db-DATE.sql.gz` (asks you to type YES; it replaces the current data). Use `DATABASE_URL=...` first for a non-docker host. Photos: `docker compose exec -T api tar -C /data -xzf - < backups/uploads-DATE.tar.gz`.

## Restore test (do this once before launch, and every few months)
1. Make a backup. 2. Create an empty test database. 3. Restore into it with `DATABASE_URL=<test database> scripts/restore.sh <file>`. 4. Check the user and order counts match.
Tested in the build workspace: backup of the dev database restored into a new database with the same users (39), orders (8) and tables.
