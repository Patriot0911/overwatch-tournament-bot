# Deployment

This describes the files as written. Several parts do not work; see [../audit/technical-issues.md](../audit/technical-issues.md), section "Delivery".

## Local

`docker compose -f docker-compose.dev.yml up -d` starts PostgreSQL only (project `overwatch-tournament-bot-dev`, own volume); then `npm run migration:run` and `npm run start:dev`.

## Images

| File | Purpose |
| --- | --- |
| `Dockerfile` | Bot: multi-stage Node 24, production dependencies only, non-root, `tini` as PID 1, runs `node dist/main` |

`.dockerignore` is an allowlist: a new file or folder needed by a build must be added there.
`tsconfig.build.json` must exclude every TypeScript folder outside `src/`, otherwise the output moves from `dist/main.js` to `dist/src/main.js`.

## `docker-compose.yml`

`postgres` (healthy) → `migrate` (exits 0) → `bot`. If a migration fails, `up` fails and the bot does not start.

- `migrate` and `bot` run the same image with different commands, so code and schema always match. `BOT_IMAGE` selects a prebuilt image; by default it is built locally. After code changes use `up -d --build`.
- Containers always reach the database at `postgres:5432`. `DB_HOST` in `.env` is for the host only; `DB_PORT` is the published port.
- Variables are listed explicitly: a new one must be added to the service's `environment`.
- PostgreSQL is published on localhost only. Logs rotate at 3 × 10 MB per container.

## CI/CD (`deploy.yml`)

Trigger: push to `production` or manual. Builds both images to `ghcr.io/patriot0911/overwatch-tournament-bot/{bot,migrate}:latest`, then over SSH runs `docker compose pull`, `up -d` and `image prune` in `/app/ow-balancer`.

Secrets: `SSH_HOST`, `SSH_USER`, `SSH_KEY`. There are no lint, test or build checks before deployment.
