#!/bin/sh
set -e

typeorm() {
  exec node node_modules/typeorm/cli.js "$@" -d dist/database/data-source.js
}

case "$1" in
  serve)          exec node dist/main.js ;;
  migrate)        exec node dist/database/migrate.js ;;
  migrate:revert) typeorm migration:revert ;;
  migrate:show)   typeorm migration:show ;;
  *)              exec "$@" ;;
esac
