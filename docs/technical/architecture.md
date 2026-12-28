# Architecture

NestJS 10 application context (no HTTP server), discord.js 14, TypeORM 0.3 + PostgreSQL 16, zod 3, TypeScript 5. Tests use `node:test`.

## Layout

```
src/main.ts                 bootstrap
src/config/                 zod env schema, global ConfigModule
src/database/               TypeORM module, CLI data source, entities, migrations
src/modules/discord/        client, decorators, handler discovery, /ping
src/modules/balancer/
  balancer.service.ts       facade of the engine
  algorithms/               four strategies + registry
  core/                     problem model, scoring, Hungarian, RNG, variants
  dto/                      zod schemas, JSON helpers
  interfaces/               option and result types
  rank-parser.ts            rank name <-> number
  balance-list-session.store.ts   in-memory sessions
  balance-list.publisher.ts       edits the public message from a panel
  manager-access.service.ts       session and rights check for manager handlers
  player-ref.ts             encodes a player's id into a custom id
  balance-choice.ts         encodes algorithm + mode into a custom id
  balancer.constants.ts     domain defaults, custom ids, Discord limits, styling
  commands/                 all interaction handlers (not only slash commands)
  views/                    embeds and components, no state
scripts/                    migrations, seed, benchmark
test/balancer/              see testing.md
```

## Dependencies

`commands → session store, publisher, service, views, dto`; `service → algorithms → core`.
`algorithms/` and `core/` use neither NestJS nor discord.js, but import types from `dto/` and defaults from `balancer.constants.ts`.
`BalancerModule` does not import `DiscordModule`: its handlers are found by scanning all providers.

## Startup

1. Env is validated; invalid config stops the process.
2. The TypeORM connection opens.
3. The `DISCORD_CLIENT` provider logs in and waits for `ClientReady`.
4. `DiscordExplorer.onModuleInit` finds handlers, registers global slash commands over REST, then attaches listeners. A failed registration stops startup.

## Conventions

- Slash command body: `*.meta.ts`; handler: `*.command.ts`.
- User-facing text is English, hardcoded in handlers and views. README is Ukrainian.
- Every handler reachable from the manager panel starts with `ManagerAccessService.authorize`; add it to `manager-access.spec.ts`.
- Views cut user-supplied text to Discord limits (`views/text.ts`).
- Expected balancing failures throw `InvalidBalancerInputError`; handlers show its message.
