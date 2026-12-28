# Architecture

NestJS 10 application context (no HTTP server), discord.js 14, TypeORM 0.3 + PostgreSQL 16, zod 3, TypeScript 5. Tests use `node:test`.

## Layout

```
src/main.ts                 bootstrap
src/config/                 zod env schema, global ConfigModule
src/i18n/                   Ukrainian and English texts, current language
src/database/               TypeORM module, CLI data source, entities, migrations
src/modules/discord/        client, decorators, handler discovery, /ping
src/modules/balancer/
  balancer.service.ts       facade of the engine
  balancer-worker.service.ts      runs the engine in worker threads
  balancer.worker.ts        entry point of a worker thread
  algorithms/               five strategies + registry
  core/                     problem model, feasibility, pool analysis, scoring, Hungarian, RNG, variants
  dto/                      zod schemas, JSON helpers
  interfaces/               option and result types
  rank-parser.ts            rank name <-> number
  balance-list-session.store.ts   in-memory sessions
  public-list.service.ts    background analysis, throttled edits of the public message
  balance-chooser.service.ts      builds the Balance screen
  manager-access.service.ts       session and rights check for manager handlers
  session-settings.ts       per-session settings and their defaults
  player-ref.ts             encodes a player's id into a custom id
  balance-choice.ts         encodes algorithm + mode into a custom id
  balancer.constants.ts     domain defaults, custom ids, Discord limits, styling
  commands/                 all interaction handlers (not only slash commands)
  views/                    embeds and components, no state
src/modules/maps/
  map-catalog.ts            list of maps by mode: edit it when the game adds or removes one
  map-pool.ts               chosen maps, history and drawing rules, no framework code
  map-randomizer.service.ts one pool and public message per channel, in memory
  maps.command.ts, maps.view.ts   handlers and embeds
scripts/                    migrations, seed, benchmark
test/balancer/              see testing.md
```

## Dependencies

`commands → session store, public list, chooser, worker service, views, dto`; `public list → worker service → (thread) service → algorithms → core`.
`algorithms/` and `core/` use neither NestJS nor discord.js, but import types from `dto/` and defaults from `balancer.constants.ts`.
`BalancerModule` imports `MapsModule` for the map button under posted teams; maps know nothing about the balancer.
`BalancerModule` does not import `DiscordModule`: its handlers are found by scanning all providers.

## Startup

1. Env is validated; invalid config stops the process.
2. The TypeORM connection opens.
3. The `DISCORD_CLIENT` provider logs in and waits for `ClientReady`.
4. `DiscordExplorer.onModuleInit` finds handlers, registers global slash commands over REST, then attaches listeners. A failed registration stops startup.

## Conventions

- Slash command body: `*.meta.ts`; handler: `*.command.ts`.
- User-facing text lives in `src/i18n/`, never in handlers or views; see [localization.md](localization.md). README is Ukrainian.
- Every handler reachable from the manager panel starts with `ManagerAccessService.authorize`; add it to `manager-access.spec.ts`.
- Views cut user-supplied text to Discord limits (`views/text.ts`).
- Expected balancing failures throw `InvalidBalancerInputError`; handlers show its translated `issue`.
