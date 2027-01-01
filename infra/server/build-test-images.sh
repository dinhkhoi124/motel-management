#!/usr/bin/env bash
# The images that test.sh installs. "broken" is a release that never starts.
set -euo pipefail
cd "$(dirname "$0")/../.."
build() { docker build -q -f infra/Dockerfile --target "$1" -t "motel-$1:$2" --build-arg APP_VERSION="$2" .; }
build api one
build api two
build web one
docker tag motel-web:one motel-web:two
docker tag motel-web:one motel-web:broken
printf 'FROM motel-api:two\nCMD ["node", "-e", "process.exit(1)"]\n' | docker build -q -t motel-api:broken -
