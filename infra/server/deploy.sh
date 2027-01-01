#!/usr/bin/env bash
# Installs a release: ./deploy.sh <tag>
# Goes back to the previous images when the new ones do not answer. Migrations are not undone, so a migration
# must also work with the previous version.
set -euo pipefail
cd "$(dirname "$0")"

new=${1:?Usage: ./deploy.sh <tag>}
old=$(cat .release 2>/dev/null || true)

release() { TAG=$1 docker compose up -d --wait --wait-timeout 90 --remove-orphans; }

export TAG=$new
[ -n "${SKIP_PULL:-}" ] || docker compose --profile migrate pull --quiet
docker compose up -d --wait db
[ -z "$old" ] || ./backup.sh
docker compose run --rm migrate

if release "$new"; then
  echo "$new" > .release
  echo "Release $new is running."
  exit 0
fi

echo "Release $new does not answer." >&2
docker compose logs --tail 50 api >&2
if [ -n "$old" ]; then
  release "$old"
  echo "Back on release $old." >&2
fi
exit 1
