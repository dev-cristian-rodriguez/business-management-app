#!/usr/bin/env bash
# Backs up the Postgres database with pg_dump (custom format, compressed) and keeps the last N dumps.
#
#   scripts/backup-db.sh                       # dump the docker compose `postgres` service
#   DATABASE_URL=postgresql://... scripts/backup-db.sh   # dump any reachable database (needs pg_dump locally)
#
# Environment:
#   BACKUP_DIR       where dumps go                     (default: ./backups)
#   BACKUP_KEEP      how many dumps to keep             (default: 14)
#   DATABASE_URL     if set, dump this URL with the local pg_dump instead of the compose service
#   COMPOSE_FILE     compose file of the stack          (default: docker-compose.prod.yml)
#   COMPOSE_SERVICE  Postgres service name              (default: postgres)
#   POSTGRES_USER / POSTGRES_DB   credentials inside the compose service (defaults: business / business_management)
#
# Output: $BACKUP_DIR/<db>-YYYYmmdd-HHMMSS.dump  (restore with scripts/restore-db.sh)
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
BACKUP_KEEP="${BACKUP_KEEP:-14}"
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
COMPOSE_SERVICE="${COMPOSE_SERVICE:-postgres}"
PGUSER_IN="${POSTGRES_USER:-business}"
PGDB_IN="${POSTGRES_DB:-business_management}"

if ! [[ "$BACKUP_KEEP" =~ ^[0-9]+$ ]] || [ "$BACKUP_KEEP" -lt 1 ]; then
  echo "BACKUP_KEEP must be a positive integer" >&2
  exit 2
fi

mkdir -p "$BACKUP_DIR"
umask 077 # dumps contain all business data: owner-only

stamp="$(date +%Y%m%d-%H%M%S)"
out=""
# Never leave a half-written dump behind if pg_dump fails.
trap '[ -n "$out" ] && rm -f -- "$out.partial"' EXIT
if [ -n "${DATABASE_URL:-}" ]; then
  # Prisma URLs carry ?schema=public, which libpq doesn't understand: strip the query string.
  url="${DATABASE_URL%%\?*}"
  name="$(basename "$url")"
  out="$BACKUP_DIR/${name}-${stamp}.dump"
  echo "Dumping $name (DATABASE_URL) → $out"
  pg_dump --format=custom --no-owner --no-privileges --dbname="$url" --file="$out.partial"
else
  name="$PGDB_IN"
  out="$BACKUP_DIR/${name}-${stamp}.dump"
  echo "Dumping $name (compose service '$COMPOSE_SERVICE' in $COMPOSE_FILE) → $out"
  docker compose -f "$COMPOSE_FILE" exec -T "$COMPOSE_SERVICE" \
    pg_dump --format=custom --no-owner --no-privileges -U "$PGUSER_IN" -d "$PGDB_IN" >"$out.partial"
fi

# Only a complete dump gets the final name (a failed run never replaces a good backup).
if [ ! -s "$out.partial" ]; then
  rm -f "$out.partial"
  echo "Backup failed: empty dump" >&2
  exit 1
fi
mv "$out.partial" "$out"
echo "OK: $(du -h "$out" | cut -f1) $out"

# Retention: keep the newest $BACKUP_KEEP dumps of this database.
mapfile -t old < <(ls -1t "$BACKUP_DIR/${name}-"*.dump 2>/dev/null | tail -n +"$((BACKUP_KEEP + 1))")
for f in "${old[@]}"; do
  rm -f -- "$f"
  echo "Removed old backup $f"
done
