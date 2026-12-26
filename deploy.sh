#!/bin/sh
# Copies the game, and nothing else, to a web server with rsync.
#   ./deploy.sh user@example.com:/var/www/html/air-race
#   ./deploy.sh user@example.com:/var/www/html/air-race --dry-run   (only lists what would be copied)
# Nothing is ever deleted on the server.
set -eu
[ $# -ge 1 ] || { echo "usage: $0 user@host:/path/to/folder [rsync options]" >&2; exit 1; }
dest=$1; shift
cd "$(dirname "$0")"

# Collect the game's files in a temporary folder and make them readable by the web server.
# (The rsync that comes with macOS ignores --chmod, so the permissions are set on this copy.)
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
mkdir -p "$stage/planes/models" "$stage/icons"
cp index.html manifest.json "$stage/"
cp icons/*.png "$stage/icons/"
cp -R vendor "$stage/"
find src -name '*.js' | while read -r f; do mkdir -p "$stage/$(dirname "$f")"; cp "$f" "$stage/$f"; done
cp planes/models/*.glb "$stage/planes/models/"
chmod -R u=rwX,go=rX "$stage"

rsync -rptvz "$@" "$stage/" "${dest%/}/"
