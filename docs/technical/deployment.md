# Deployment

This describes the files as written. Several parts do not work; see [../audit/technical-issues.md](../audit/technical-issues.md), section "Delivery".

## Local

`docker compose -f docker-compose.dev.yml up -d` starts PostgreSQL only; then `npm run migration:run` and `npm run start:dev`.

## Images

| File | Purpose |
| --- | --- |
| `Dockerfile` | Bot: multi-stage Node 20, runs `node dist/main` |
| `Dockerfile.migrate` | One-shot migrations and seed through ts-node |

## `docker-compose.yml`

`postgres` (healthy) → `migrate` (completed) → `bot`. Both app services build from source. PostgreSQL is bound to localhost.

## CI/CD (`deploy.yml`)

Trigger: push to `production` or manual. Builds both images to `ghcr.io/patriot0911/overwatch-tournament-bot/{bot,migrate}:latest`, then over SSH runs `docker compose pull`, `up -d` and `image prune` in `/app/ow-balancer`.

Secrets: `SSH_HOST`, `SSH_USER`, `SSH_KEY`. There are no lint, test or build checks before deployment.
