# Testing

`npm test` runs `node:test` through ts-node without type checking. About 1200 tests, 40 s. The glob in the script needs Node 21+.

Only the engine, schemas, rank parser, player editing, manager access and views are covered. The explorer, the database and the successful paths of most other handlers have no tests.

| File in `test/balancer/` | Covers |
| --- | --- |
| `scenarios.spec.ts` + `scenarios/*.json` | Data-driven cases for every algorithm |
| `schema.spec.ts` | Players and options schemas, JSON helpers |
| `rank-parser.spec.ts` | Rank parsing and formatting |
| `core.spec.ts` | Hungarian, RNG, problem, scoring, canonical key |
| `player-editing.spec.ts` | Join, Leave, Edit and Remove handlers with fake interactions |
| `manager-access.spec.ts` | Every panel handler refuses former owners and ended sessions |
| `views.spec.ts` | Player table, Discord limits, validation reports, error reply |
| `team-count.spec.ts` | Real team count, line-up counts and priorities against brute force |
| `public-list.spec.ts` | Throttled edits, background analysis, team count menu, confirming teams (mocked timers) |
| `balancer-worker.spec.ts` | Real worker threads: results, errors, cancellation, queue |
| `composition.spec.ts` | Composition setting, what the Balance screen says, balancing with other compositions |
| `variety.spec.ts` | Varied / Wide against a brute-force oracle |
| `bench.spec.ts` | Team planning, who sits out, embed size for 4-8 teams |
| `properties.spec.ts` | Random pools and metamorphic properties |
| `../maps/maps.spec.ts` | Map catalog, drawing rules, randomizer screens and access |
| `../i18n/i18n.spec.ts` | Language of every screen, translated errors and commands, text limits |
| `role-emoji.spec.ts` | Server emojis for roles, their fallbacks and embed limits |
| `helpers/` | Independent result checker, random pool generator, all handlers wired to an inline worker (`panel.ts`) |

Run one file: `node --require ts-node/register/transpile-only --test test/balancer/core.spec.ts`

## Adding a scenario

Append to a file in `scenarios/`; the name must be unique and a description is required.

```json
{
  "name": "my-case",
  "description": "what is checked",
  "options": { "teamCount": 2 },
  "algorithms": ["greedy", "simulated-annealing"],
  "expect": { "forcedRoles": { "t1": "tank" }, "perfect": false },
  "players": [{ "discordId": "t1", "username": "t1", "tank": "Gold 3" }]
}
```

`expect` keys: `schemaError`, `optionsError`, `error`, `forcedRoles`, `perfect` (best score is 0), `annealingOptimal` (equals exhaustive). General invariants are always checked.

## Benchmark

`npm run balancer:benchmark` compares score and time of all algorithms on random pools.
