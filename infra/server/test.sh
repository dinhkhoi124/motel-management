#!/usr/bin/env bash
# Installs, updates, backs up and restores on this machine, in a folder and a project of its own.
set -euo pipefail
source=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
export PROJECT=motel-test SKIP_PULL=1 HTTP_PORT=8371 HTTPS_PORT=8372
cp "$source"/{compose.yaml,deploy.sh,backup.sh,restore.sh} "$work"
cd "$work"
printf 'SITE_ADDRESS=:80\nDB_PASSWORD=test\nBACKUP_PASSPHRASE=test\nID_NUMBER_KEY=bWFkZS11cCBrZXkgZm9yIGRldmVsb3BtZW50IG9ubHk=\n' > .env

clean() { TAG=one docker compose --profile migrate down -v --remove-orphans > /dev/null 2>&1; rm -rf "$work"; }
trap clean EXIT
expect() { [ "$1" = "$2" ] || { echo "FAIL $3: got '$1' instead of '$2'" >&2; exit 1; }; echo "ok   $3"; }
query() { TAG=one docker compose exec -T db psql -U motel -d motel -Atc "$1"; }
version() { curl -fs "http://127.0.0.1:$HTTP_PORT/api/health" | sed 's/.*"version":"\([^"]*\)".*/\1/'; }

bash deploy.sh one
expect "$(version)" one 'first installation'
page=$(curl -fs "http://127.0.0.1:$HTTP_PORT/any/page")
case $page in *'id="root"'*) echo 'ok   a page address opens the web app' ;; *) echo 'FAIL no web app' >&2; exit 1 ;; esac

page=$(curl -s "http://127.0.0.1:$HTTP_PORT/h/wrong")
case $page in *'Không tìm thấy hóa đơn'*) echo 'ok   the page of a tenant comes from the API' ;; *) echo 'FAIL no page of a tenant' >&2; exit 1 ;; esac

query "INSERT INTO ai_runs (purpose, status, duration_ms) VALUES ('kept', 'ai', 1)" > /dev/null
bash deploy.sh two
expect "$(version)" two 'update'

query "DELETE FROM ai_runs" > /dev/null
backup=$(ls backups/*.gpg)
bash restore.sh "$backup"
expect "$(query 'SELECT purpose FROM ai_runs')" kept 'restore from the backup made by the update'

if bash deploy.sh broken > /dev/null 2>&1; then expect broken refused 'a broken release is refused'; fi
expect "$(version)" two 'the previous release runs again'
expect "$(cat .release)" two 'the release on record'
