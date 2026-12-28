# Testing

`npm test` runs `node:test` through ts-node without type checking. About 1000 tests, 40 s. The glob in the script needs Node 21+.

Only the engine, schemas, rank parser, player editing and part of the result view are covered. Other handlers, the explorer and the database have no tests.

| File in `test/balancer/` | Covers |
| --- | --- |
| `scenarios.spec.ts` + `scenarios/*.json` | Data-driven cases for every algorithm |
| `schema.spec.ts` | Players and options schemas, JSON helpers |
| `rank-parser.spec.ts` | Rank parsing and formatting |
| `core.spec.ts` | Hungarian, RNG, problem, scoring, canonical key |
| `player-editing.spec.ts` | Join, Leave, Edit and Remove handlers with fake interactions |
| `variety.spec.ts` | Varied / Wide against a brute-force oracle |
| `bench.spec.ts` | Team planning, who sits out, embed size for 4-8 teams |
| `properties.spec.ts` | Random pools and metamorphic properties |
| `helpers/` | Independent result checker, random pool generator |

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
