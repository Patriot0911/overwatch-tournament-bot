# Balancer engine

Rules it implements: [../business/team-balancing.md](../business/team-balancing.md). Files: `src/modules/balancer/`.

## Service API (`balancer.service.ts`)

| Method | Returns |
| --- | --- |
| `balanceTeams(players, options?)` | `BalancedTeams`; throws `InvalidBalancerInputError` |
| `planTeams(playerCount, options?)` | team count, team size, bench size, whether there are enough players |
| `listAlgorithms()` | name, description, `supportsVariety` |
| `isAlgorithmName(value)` | type guard |
| `compareAlgorithms(players, options?)` | results of all suitable algorithms, best first; not called in `src/` |

Options (`interfaces/balanced-teams.interface.ts`): `algorithm`, `teamCount`, `composition`, `roleWeights`, `weights` (objective), `variety.toleranceFactor`, `seed`.
The solver seed defaults to 1, so results repeat. Without a seed, the variety pick uses `Math.random`.

## Pipeline

1. `createProblem` (`core/problem.ts`) validates config, plans teams and creates slots, team by team in role order.
2. `segmentRoles` (`core/segmentation.ts`) checks feasibility and fills role pools with the Hungarian algorithm, maximising the weighted rating. Unchosen players form the default bench.
3. An algorithm returns a `SlotAssignment`: player indices, first one per slot, then the bench.
4. `evaluate` (`core/evaluate.ts`) scores it. A player in a role they do not play gives `Infinity`.
5. The service builds the result. Slot `rating` is raw; `totalRating` is role-weighted.

## Algorithms (`algorithms/`)

| Name | Method | Limits |
| --- | --- | --- |
| `snake-draft` | Deals each role pool in snake order, direction flips per role | Fixed role pools |
| `greedy` | Most valuable player to the weakest team with a free slot | Fixed role pools |
| `exhaustive` | Visits every bench, split and role placement | `supports` is false above 2,000,000 estimated evaluations |
| `simulated-annealing` | Starts from greedy; 5 runs of 20,000 swaps / 3-cycles, then hill climbing | Cost of hill climbing grows with n³ |

The last two implement `findVariants`. `core/variant-collector.ts` keeps distinct splits within tolerance (max 10,000) using a key that ignores team order, order within a role and bench order. Annealing then explores neighbours, up to about 300,000 evaluations.

## Timing

Everything is synchronous on the main thread. One run on the development Mac, all-flex pools:

| Players | Annealing accurate | Annealing Wide | Exhaustive |
| --- | --- | --- | --- |
| 10 | 0.09 s | 0.14 s | 0.13 s |
| 11 | 0.10 s | 0.20 s | 1.3 s |
| 20 | 0.17 s | 0.7 s | - |
| 40 | 0.3 s | 1.0 s | - |
| 60 | 0.8 s | 2.1 s | - |

## Adding an algorithm

Implement `BalancerAlgorithm`, add the name to `ALGORITHM_NAMES`, register it in `algorithms/index.ts`. The menu and slash command pick it up; tests iterate over all names.
