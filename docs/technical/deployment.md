# Deployment

## Local

`docker compose -f docker-compose.dev.yml up -d` starts PostgreSQL only (project `overwatch-tournament-bot-dev`, own volume); then `npm run migration:run` and `npm run start:dev`.

## Images

| File | Purpose |
| --- | --- |
| `Dockerfile` | Bot: multi-stage Node 24, production dependencies only, non-root, `tini` as PID 1, entrypoint `docker-entrypoint.sh` |
| `docker-entrypoint.sh` | Image commands: `serve` (default), `migrate`, `migrate:revert`, `migrate:show`; anything else is executed as is |

`.dockerignore` is an allowlist: a new file or folder needed by a build must be added there.
`tsconfig.build.json` must exclude every TypeScript folder outside `src/`, otherwise the output moves from `dist/main.js` to `dist/src/main.js`.

## `docker-compose.yml` (local full stack)

`postgres` (healthy) → `migrate` (exits 0) → `bot`. If a migration fails, `up` fails and the bot does not start.

- `migrate` and `bot` run the same image with different commands, so code and schema always match. `BOT_IMAGE` selects a prebuilt image; by default it is built locally. After code changes use `up -d --build`.
- Containers always reach the database at `postgres:5432`. `DB_HOST` in `.env` is for the host only; `DB_PORT` is the published port.
- Variables are listed explicitly: a new one must be added to the service's `environment`.
- PostgreSQL is published on localhost only. Logs rotate at 3 × 10 MB per container.

## Production (`deploy/`)

`deploy/docker-compose.yml` is the server stack: the same `postgres` → `migrate` → `bot` chain, but with the prebuilt GHCR image, memory limits and no published ports. Setup and manual operations: [../../deploy/README.md](../../deploy/README.md).

## CI/CD

- `ci.yml`: pull requests to `master` / `production`, push to `master`, manual, and called by `deploy.yml`. Jobs: lint, typecheck and build; tests; migrations on an empty database with revert and re-run; image build without push. The bot itself is not started: that needs a Discord token.
- `deploy.yml`: push to `production` or manual. CI → image `ghcr.io/patriot0911/overwatch-tournament-bot` tagged `latest` and `sha-<short>` → over SSH in `/app/ow-balancer`: `pull`, `up -d`, check after 20 s that the bot is running and not restarting, `image prune`.
- Secrets in the `production` environment: `SSH_HOST`, `SSH_USER`, `SSH_KEY`.
- Dependabot opens pull requests to `master` for npm, Docker and GitHub Actions.
