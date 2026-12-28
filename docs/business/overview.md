# Product overview

A Discord bot that splits Overwatch players into balanced teams.

## Formats

| Format | Meaning | Status |
| --- | --- | --- |
| Mix | Quick game: collect a list of players, split it into teams, play | Partly implemented |
| Tournament | Teams plus a bracket / standings | Not implemented; no code exists |

## Entry points

| Command | Purpose |
| --- | --- |
| `/setup-balancer` | Main flow. Posts a public list that players join; a manager balances it. See [mix-session.md](mix-session.md) |
| `/balance-teams` | One-off tool. Paste players as JSON, get teams as private text. Uses no list and stores nothing |
| `/random-map`, `/setup-maps` | Draw a random map; choose the maps of a channel. Independent of the balancer. See [map-randomizer.md](map-randomizer.md) |

`/ping` is a health check.

## Glossary

| Term | Meaning |
| --- | --- |
| Session (balancer) | One player list tied to one public message |
| Public message | The message everyone sees, with Join / Leave / Call Manager |
| Manager panel | Private (ephemeral) message with management controls |
| Owner | User who ran `/setup-balancer`, or was assigned later |
| Manager | The owner or any server administrator |
| Role | `tank`, `damage` or `support` |
| Rating | Positive integer strength of a player in one role |
| Flex player | Player with a rating in more than one role |
| Composition | Slots per role in one team; default 1 tank, 2 damage, 2 support. Set per session |
| Bench | Players left out after all teams are full |
| Priority | Games in a row a player has sat out; the highest total plays first |
| Line-up | Who plays and in which role, before dividing into teams |
| Split | One concrete distribution of players over teams, roles and bench |
| Score | Imbalance of a split; lower is better, 0 is perfect |

## Not supported today

- Saving results, match history, wins and losses.
- Player profiles: ranks are typed again for every session.
- Changing role weights in the main flow (only `/balance-teams` accepts them).
- Constraints such as "keep together", "keep apart", captains or role preference order.
- Tournaments, brackets, standings.
