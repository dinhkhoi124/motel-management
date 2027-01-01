#!/usr/bin/env bash
# Puts a backup back: ./restore.sh backups/<file>
# The backup is read into a new database first. The current one is renamed and kept.
set -euo pipefail
cd "$(dirname "$0")"
file=${1:?Usage: ./restore.sh backups/<file>}
set -a
# shellcheck source=/dev/null
. ./.env
set +a
TAG=$(cat .release)
export TAG

sql() { docker compose exec -T db psql -U motel -d postgres -v ON_ERROR_STOP=1 -qc "$1"; }

sql 'DROP DATABASE IF EXISTS motel_restore'
sql 'CREATE DATABASE motel_restore'
gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 --decrypt "$file" 3<<<"$BACKUP_PASSPHRASE" |
  docker compose exec -T db pg_restore -U motel -d motel_restore --exit-on-error

kept="motel_before_$(date -u +%Y%m%d%H%M%S)"
docker compose stop api
sql "ALTER DATABASE motel RENAME TO $kept"
sql 'ALTER DATABASE motel_restore RENAME TO motel'
docker compose up -d --wait api
echo "Restored $file. The previous data is in the database $kept."
