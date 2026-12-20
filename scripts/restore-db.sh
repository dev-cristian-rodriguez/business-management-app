#!/usr/bin/env bash
# Restores a dump made by scripts/backup-db.sh. DESTRUCTIVE: replaces the database's contents.
#
#   scripts/restore-db.sh backups/business_management-20261219-030000.dump
#   DATABASE_URL=postgresql://... scripts/restore-db.sh <file>     # any reachable database (local pg_restore)
#
# Asks for confirmation (type the database name). Set CONFIRM=<database name> to run unattended,
# e.g. for a restore drill into a scratch database.
#
# Environment: DATABASE_URL, COMPOSE_FILE, COMPOSE_SERVICE, POSTGRES_USER, POSTGRES_DB (same as backup-db.sh).
# Stop the app first (docker compose -f docker-compose.prod.yml stop app) so nobody writes meanwhile.
set -euo pipefail

file="${1:-}"
if [ -z "$file" ] || [ ! -f "$file" ]; then
  echo "Usage: $0 <dump file>" >&2
  exit 2
fi

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
COMPOSE_SERVICE="${COMPOSE_SERVICE:-postgres}"
PGUSER_IN="${POSTGRES_USER:-business}"
PGDB_IN="${POSTGRES_DB:-business_management}"

if [ -n "${DATABASE_URL:-}" ]; then
  url="${DATABASE_URL%%\?*}"
  target="$(basename "$url")"
  where="DATABASE_URL (${url%%@*}@…/$target)"
else
  target="$PGDB_IN"
  where="compose service '$COMPOSE_SERVICE' in $COMPOSE_FILE"
fi

echo "About to restore $file"
echo "  into database '$target' via $where"
echo "Every table in '$target' will be dropped and replaced with the dump's contents."
if [ "${CONFIRM:-}" != "$target" ]; then
  read -r -p "Type the database name ($target) to continue: " answer
  if [ "$answer" != "$target" ]; then
    echo "Aborted." >&2
    exit 1
  fi
fi

# --clean --if-exists drops each object before recreating it; one transaction, stop at the first error.
args=(--clean --if-exists --no-owner --no-privileges --single-transaction --exit-on-error)
if [ -n "${DATABASE_URL:-}" ]; then
  pg_restore "${args[@]}" --dbname="$url" "$file"
else
  docker compose -f "$COMPOSE_FILE" exec -T "$COMPOSE_SERVICE" pg_restore "${args[@]}" -U "$PGUSER_IN" -d "$PGDB_IN" <"$file"
fi
echo "Restore complete. Start the app again and check /api/health."
