# Input schemas

Files: `src/modules/balancer/dto/`, `src/modules/balancer/rank-parser.ts`. Rank scale: [../business/players-and-ranks.md](../business/players-and-ranks.md).

## Players JSON

```json
[
  { "discordId": "1", "username": "a", "tank": "Gold 3", "support": 2500 },
  { "discordId": "2", "username": "b", "damage": "Champion", "tank": null }
]
```

- `discordId`: non-empty, at most 64 characters once URI-encoded (it goes into custom ids); the format is not checked.
- `username`: non-empty, any length; views cut it.
- Roles: rank name, positive integer or numeric string; `null` or absent means not played; at least one is required.
- Unknown fields are dropped. IDs must be unique.
- Parsed ratings are always numbers. Exports write numbers, so export → import is lossless.

| Schema | Size | Used by |
| --- | --- | --- |
| `balancerPlayerInputSchema` | one player | Join, Add, Edit |
| `balancerListSchema` | any, including 0 | Apply JSON |
| `balancerInputSchema` | at least 2 | `/setup-balancer` import, `/balance-teams` |

`BalancerPlayerInput`, inferred from the schema, is also the domain type used by the store and engine.

## Options JSON (`/balance-teams` only)

```json
{
  "teamCount": 2,
  "composition": { "tank": 1, "damage": 2, "support": 2 },
  "roleWeights": { "tank": 1.6 }
}
```

All keys are optional and unknown keys are rejected. `teamCount` ≥ 2; `composition` needs all three roles, integers ≥ 0; `roleWeights` are positive and may be partial.

## Helpers

`zodIssueLines` (one line per problem), `emptyToUndefined`, `tryParseJson`, `stringifyPlayers` (one player per line), all in `balancer-input.schema.ts`.

Handlers report schema errors through `IssueReportCommand.reply`. It pages them and keeps the last 100 multi-page reports in memory.
