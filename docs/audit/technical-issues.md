# Technical issues

Audited at commit `e5e81ee`. "Confirmed" = reproduced by running the code; "Read" = found by reading, not reproduced. Delete an entry when it is fixed.

Priority: **P1** broken or wrong result, **P2** blocks growth (persistence, tournaments), **P3** cleanup.

## Delivery

| Id | P | Issue | Evidence | Fix |
| --- | --- | --- | --- | --- |
| D1 | 1 | The bot image cannot start: the build emits `dist/src/main.js` because `scripts/` is compiled too, but `Dockerfile` and `start:prod` run `dist/main` | Confirmed: "Cannot find module" | Exclude `scripts` in `tsconfig.build.json` |
| D2 | 1 | The workflow directory is named `.github/workflows ` with a trailing space, so GitHub does not see the workflow | Confirmed name | Rename |
| D3 | 1 | `docker-compose.yml` has `build:` and no `image:`, so `docker compose pull` never fetches the images CI pushes | Read; the server may have its own compose file | Add `image:` |
| D4 | 2 | No lint, test or build check before deploy; only `latest` tags, so no rollback | Read | CI job, tag by commit SHA |
| D5 | 2 | No `.dockerignore`: `COPY . .` puts host `node_modules` over the installed ones and copies `.env` into the builder stage | Read | Add the file |
| D6 | 3 | `npm install` instead of `npm ci`; Node 20 is end-of-life, and `npm test` needs 21+; no `engines` | Read | `npm ci`, one current LTS everywhere |

## State and data

| Id | P | Issue | Evidence | Fix |
| --- | --- | --- | --- | --- |
| S1 | 1 | Players are addressed by list index in custom ids. If the list changes while a panel is open, Edit / Remove hits another player | Confirmed on the store | Address by `discordId` |
| S2 | 1 | Saving a prefilled rank form unchanged alters custom ratings (3100 → 3250, 9500 → 9450) | Confirmed | Prefill the number when it is not an exact rank |
| S3 | 2 | Sessions live only in memory: a restart loses every list; abandoned ones are never freed | Read | Persist sessions; add a lifetime |
| S4 | 2 | The session id is the Discord message id; no guild or channel stored. Respawn has to re-key everything, and tournaments cannot refer to a list | Read | Own id; message, channel and guild as fields |
| S5 | 2 | Results are not stored or modelled as an entity, so they cannot be published, replayed or used in a bracket | Read | Store results |

## Discord layer

| Id | P | Issue | Evidence | Fix |
| --- | --- | --- | --- | --- |
| I1 | 1 | Manager actions do not re-check rights: a former owner's open panel keeps working, although the UI says access is lost | Read | One guard for all manager handlers |
| I2 | 1 | Usernames from Add Player / JSON have no maximum length; over 33 characters the Edit ranks modal throws, over 100 the select menu is invalid | Confirmed for the modal | Limit in the schema, truncate in views |
| I3 | 1 | Unhandled errors only reach the log; the user sees Discord's generic failure. Long validation errors do this too (30 bad players → 2828 characters, limit 2000) | Length confirmed | Central error reply; truncate |
| I4 | 2 | Copy JSON exports lists of any size as a file, but import only accepts a modal field of 4000 characters (about 39 players with three roles) | Size confirmed | Accept a file attachment |
| I5 | 2 | Expired sessions are handled inconsistently: Edit List says "The list is empty", Back shows an empty list, and paging builds a select with no options, which Discord rejects | Empty select confirmed | Resolve the session in the same guard as I1 |
| I6 | 2 | The explorer silently overwrites duplicate ids, ignores unknown ones, and leaves event listener errors unhandled | Read | Fail on duplicates, log unknown ids, wrap listeners |
| I7 | 2 | Commands are registered globally on every start, and a Discord REST failure stops the bot | Read | Separate deploy step; guild commands in development |
| I8 | 2 | `ClientReady` is awaited after `login()`; if it fires earlier, startup hangs | Read; not observed | Subscribe before `login()` |
| I9 | 3 | `ephemeral: true` is deprecated in discord.js 14 | Confirmed in the installed 14.27 | Use `flags` |

## Engine

| Id | P | Issue | Evidence | Fix |
| --- | --- | --- | --- | --- |
| E1 | 2 | Balancing blocks the event loop: 1.3 s for Exhaustive with 11 players, 2.1 s for Wide with 60. The whole bot is frozen meanwhile | Confirmed | Worker thread, or a time budget |
| E2 | 3 | The menu offers Exhaustive for lists it cannot handle (12+ players by default) | Confirmed | Filter by `supports` |
| E3 | 3 | The result embed fails at 25 or more teams with a bench | Confirmed | Paginate if such sizes are needed |

## Code organisation

| Id | P | Issue | Fix |
| --- | --- | --- | --- |
| O1 | 2 | `BalancerModule` holds the engine, the list session and the Discord UI. A tournament module could not reuse one without the others | Split: pure engine, roster/session, Discord UI per format |
| O2 | 2 | Handlers contain application logic: they parse, validate, change the store and render. It cannot be tested or reused without an interaction | Service between handlers and store |
| O3 | 2 | The zod input type is the domain model everywhere, so storage and input format cannot change separately | Own `Player` type |
| O4 | 3 | `balancer.constants.ts` mixes domain defaults, custom ids, Discord limits and styling | Split by concern |
| O5 | 3 | Duplication: "session expired" reply, rank form building and parsing (three places), JSON parsing, two result renderers | Shared helpers |
| O6 | 3 | Names: `commands/` mostly holds button and modal handlers; Add Player sits in the setup command | Rename, group by feature |
| O7 | 3 | Entities are registered twice, differently (array and glob) | One shared list |
| O8 | 3 | TypeScript strictness is partly off (`noImplicitAny`, `strictBindCallApply`); lint fails with 67 formatting errors, mostly `discord.explorer.ts` | Format; enable `strict` |
| O9 | 3 | `scripts/migrate.ts`, `@Autocomplete` and `compareAlgorithms` are not used by the bot; `seed.ts` is empty | Remove or put to use |
| O10 | 2 | Tests cover only the engine; none for handlers, session store or explorer | Add with O2 |

## Keep as is

- `core/` and `algorithms/`: free of framework code, a clear strategy interface, thorough tests (1002 pass).
- Discovery-based handler registration and stateless views.
