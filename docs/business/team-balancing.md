# Team balancing rules

## How many teams

- As many full teams as fit, never fewer than two. With 5-player teams: 10-14 players → 2 teams, 15-19 → 3.
- Too few players for two teams is an error.
- An explicit team count is possible only in `/balance-teams`.
- Leftover players go to the bench.

## Hard rules

- Every team has exactly the composition (default 1 tank, 2 damage, 2 support).
- A player is placed only in a role they have a rating for.
- Everyone is either in one slot or on the bench.
- If roles cannot be filled, balancing fails with an explanation.

## What "balanced" means

Three spreads (strongest minus weakest team) are combined into the score:

| Spread | Compares | Weight |
| --- | --- | --- |
| Total | Sum of ratings per team | 1 |
| Role | Sum per role, added over the three roles | 1 |
| Star | Best single player per team | 0.5 |

Lower is better. A role weight multiplies ratings of that role in all three spreads; the default is 1 for every role, and only `/balance-teams` can change it.
The balancer does not try to put flex players on their strongest role: only the score matters.

## Algorithms

| Algorithm | Result | Modes | Who sits out |
| --- | --- | --- | --- |
| Simulated annealing (default in `/balance-teams`) | Near-optimal, any size | Accurate, Varied, Wide | Chosen for best balance |
| Exhaustive | Proven best; with the default composition only 10 or 11 players | Accurate, Varied, Wide | Chosen for best balance |
| Snake draft | Simple baseline | Accurate | Weakest players |
| Greedy | Simple baseline | Accurate | Weakest players |

The menu lists Exhaustive even when the list is too large; choosing it then returns an error.

## Modes

| Mode | Result |
| --- | --- |
| Accurate | Best split found; the same list always gives the same teams and bench |
| Varied | Random pick among distinct splits within 5% of the best |
| Wide | The same within 15% |

The percentage is a share of the players' average best-role rating, not of the score. Different benches count as different splits, so Varied and Wide also rotate who sits out. Nothing remembers who sat out before.
