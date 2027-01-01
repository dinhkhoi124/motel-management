#!/usr/bin/env bash
# Writes an encrypted copy of the database to backups/, keeps 14 days, and copies it to BACKUP_REMOTE.
set -euo pipefail
cd "$(dirname "$0")"
umask 077
set -a
# shellcheck source=/dev/null
. ./.env
set +a
: "${BACKUP_PASSPHRASE:?Set BACKUP_PASSPHRASE in .env}"
export TAG=${TAG:-$(cat .release)}

mkdir -p backups
file="backups/motel-$(date -u +%Y%m%d-%H%M%S).dump.gpg"
trap 'rm -f "$file.part"' EXIT
docker compose exec -T db pg_dump -U motel -Fc motel |
  gpg --batch --yes --pinentry-mode loopback --passphrase-fd 3 --symmetric --cipher-algo AES256 -o "$file.part" 3<<<"$BACKUP_PASSPHRASE"
mv "$file.part" "$file"

if [ -n "${BACKUP_REMOTE:-}" ]; then rclone copy "$file" "$BACKUP_REMOTE"; fi
find backups -name 'motel-*.dump.gpg' -mtime +14 -delete
if [ -n "${BACKUP_PING_URL:-}" ]; then curl -fsS -m 10 -o /dev/null "$BACKUP_PING_URL"; fi
echo "$file"
