# Team balancing rules

## How many teams

- Team size is the sum of the composition (see Settings in [manager-panel.md](manager-panel.md)).
- As many teams as the players can **really** form with the roles they play. 18 players with only 2 tanks make 2 teams, not 3. The rest go to the bench.
- A manager can ask for fewer teams. If more are asked for than possible, the possible number is used.
- Fewer than two possible teams is an error.
- `/balance-teams` accepts an exact `teamCount`; there it is an error if that many teams are impossible.

Fewer teams usually mean more variety. 15 players may form 3 teams in only one way, with the same people in the same roles every game, but 2 teams in thousands of ways. The Balance screen shows both numbers for every team count:

| Number | Meaning |
| --- | --- |
| Line-ups | Ways to choose who plays and in which role |
| Team splits | Line-ups times the ways to divide them into teams. Counts every role placement and ignores balance, so it is far above the number of combinations to pick from |

## Who sits out

Every player has a priority, 0 at the start.

1. When a manager **confirms** teams, each player on the bench gets +1 and each player in a team goes back to 0. A benched player whose roles are all absent from the composition gets nothing: they could not have played.
2. The next balancing first picks the players with the highest total priority who can play together. This is a hard rule in every algorithm and mode except Best balance, even if the teams become less even.
3. Among line-ups with the same total, balance decides. The algorithm and mode set how much chance is involved.

Balancing or re-rolling alone does not change priorities, so trying several splits is free. Confirming one result makes all other open results of the session outdated.
The last confirmation can be undone: priorities return to what they were before it.
A player who leaves loses their priority. Respawn, Apply JSON (for players still listed) and rank changes keep it.

## Hard rules

- Every team has exactly the composition (default 1 tank, 2 damage, 2 support). A role may be set to 0.
- A player is placed only in a role they have a rating for.
- Everyone is either in one slot or on the bench.
- The highest possible total priority plays, except in Best balance.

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

| Algorithm | Result | Modes | Who sits out, at equal priority |
| --- | --- | --- | --- |
| Guaranteed | Always finds teams if two are possible. Takes the first random line-up that is balanced well enough, or the best of 10 | One, different every run | Random |
| Snake draft | Simple baseline | Accurate | Weakest players |
| Greedy | Simple baseline | Accurate | Weakest players |
| Exhaustive | Proven best; small lists only: 10 or 11 players with 1-2-2, 12 with 1-2-3 | Accurate, Varied, Wide | Chosen for best balance |
| Simulated annealing (default in `/balance-teams`) | Near-optimal, any size | Accurate, Varied, Wide | Chosen for best balance |

The menu always lists every algorithm. Choosing Exhaustive for a list that is too large returns an error.
"Balanced well enough" is the Varied tolerance below, measured from a perfect score of 0.

## Variety or best balance

Mixes default to variety: everyone gets to play, and balance is the best possible for the people whose turn it is. **Best balance** is a separate last entry of the menu, never preselected. It picks the most even teams (Simulated annealing, Accurate) and ignores priorities, so the same people may sit out again. Confirming its teams still updates priorities.

With 17-19 players and 2 teams, a small simulation gave an average score of about 200 without priorities and 1,100 with them; with 11-14 players the difference is small.

## Modes

| Mode | Result |
| --- | --- |
| Accurate | Best split found; the same list and priorities always give the same teams and bench |
| Varied | Random pick among distinct splits within 5% of the best |
| Wide | The same within 15% |

The percentage is a share of the players' average best rating among the roles in use, not of the score. Different benches count as different splits, so Varied and Wide also rotate who sits out.

## Limits

Every search is bounded:

- Varied and Wide pick from at most 100 combinations. A combination is the full set of teams: who plays with whom.
- The same teams never appear twice. When only the roles differ, the best-balanced placement is kept.
- When more than 100 are close enough, the best one stays and the others are chosen to differ from each other as much as possible. The 100 best would be near copies with a player or two swapped.
- A run is stopped after 30 seconds.
