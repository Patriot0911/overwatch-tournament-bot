# Config and database

## Environment

Validated by `src/config/config.schema.ts`; template in `.env.example`.

| Variable | Default |
| --- | --- |
| `NODE_ENV` (`development` / `production`) | `development` |
| `DISCORD_TOKEN`, `DISCORD_CLIENT_ID` | required |
| `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | required |
| `DB_PORT` | 5432 |

SQL logging is on unless `NODE_ENV=production`.

## Two TypeORM configurations

| File | Used by | Entities |
| --- | --- | --- |
| `src/database/database.module.ts` | the bot | explicit array |
| `src/database/data-source.ts` | CLI and scripts | glob over `entities/` |

A new entity must be exported from `entities/index.ts` **and** added to the array. `synchronize` and `migrationsRun` are off: schema changes only through migrations.

## Schema

`discord_users`: `id` uuid PK, `discord_id` unique, `username`, `last_seen_at`, `created_at`, `updated_at`.
Only `/ping` writes to it and nothing reads it. Players, sessions and results are not stored.

## Commands

| Command | Action |
| --- | --- |
| `npm run migration:generate -- <Name>` | Diff entities against the database |
| `npm run migration:run` / `migration:revert` | Apply / roll back |
| `npm run seed:run` | Empty placeholder |

`scripts/migrate.ts` also runs migrations, but no npm script calls it.
