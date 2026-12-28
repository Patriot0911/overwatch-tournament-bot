# Balancer engine

Rules it implements: [../business/team-balancing.md](../business/team-balancing.md). Files: `src/modules/balancer/`.

## Service API (`balancer.service.ts`)

| Method | Returns |
| --- | --- |
| `balanceTeams(players, options?)` | `BalancedTeams`; throws `InvalidBalancerInputError` |
| `planTeams(playerCount, options?)` | team count, team size, bench size, whether there are enough players; ignores roles |
| `analyzePool(players, composition)` | `PoolAnalysis`: real team count, what limits it, line-ups and splits per team count |
| `listAlgorithms()` | name, description, `supportsVariety`, `isRandomized` |
| `isAlgorithmName(value)` | type guard |
| `compareAlgorithms(players, options?)` | results of all suitable algorithms, best first; not called in `src/` |

Options (`interfaces/balanced-teams.interface.ts`): `algorithm`, `teamCount` (exact), `maxTeamCount` (cap), `priorities`, `composition`, `roleWeights`, `weights` (objective), `variety.toleranceFactor`, `seed`.
The solver seed defaults to 1, so results repeat; handlers pass a random one to `isRandomized` algorithms. Without a seed, the variety pick uses `Math.random`.

## Pipeline

1. `createProblem` (`core/problem.ts`) validates config, plans teams and creates slots, team by team in role order.
2. `segmentRoles` (`core/segmentation.ts`) checks feasibility and fills role pools with the Hungarian algorithm, maximising total priority, then the weighted rating. The priority reached becomes `requiredPriority`. Unchosen players form the default bench.
3. An algorithm returns a `SlotAssignment`: player indices, first one per slot, then the bench.
4. `evaluate` (`core/evaluate.ts`) scores it. A player in a role they do not play, or a total priority below `requiredPriority`, gives `Infinity`, so no search can return it.
5. The service builds the result. Slot `rating` is raw; `totalRating` is role-weighted.

## Team count and variety (`core/feasibility.ts`, `core/pool-analysis.ts`)

- **Real team count.** By Hall's theorem, T teams are possible exactly when every group of roles has at least T × (slots of the group) players able to play one of its roles. There are at most seven groups, so no search is needed.
- **Line-ups.** One dynamic programme over (tanks, damage, supports) chosen so far counts them for every team count at once. Above 10⁹ steps (several hundred players) the counts are left out.

## Algorithms (`algorithms/`)

| Name | Method | Limits |
| --- | --- | --- |
| `guaranteed` | Up to 10 random line-ups of the highest priority (Hungarian with random values), 3,000 annealing steps each without touching the bench; stops at the first within the Varied tolerance of 0 | `isRandomized` |
| `snake-draft` | Deals each role pool in snake order, direction flips per role | Fixed role pools |
| `greedy` | Most valuable player to the weakest team with a free slot | Fixed role pools |
| `exhaustive` | Visits every bench, split and role placement | `supports` is false above 2,000,000 estimated evaluations |
| `simulated-annealing` | Starts from greedy; 5 runs of 20,000 swaps / 3-cycles, then hill climbing | Above 60 players hill climbing uses swaps only: 3-cycles cost n³ / 3 evaluations. Scores are 1-4% worse, 150 players take 1 s instead of 19 s |

`exhaustive` and `simulated-annealing` implement `findVariants`. `core/variant-collector.ts` collects splits within tolerance. Its key is the set of teams without roles; for equal teams the best score wins. Of up to 2,000 best candidates it returns 100: the best one, then repeatedly the candidate with the most new teammate pairs compared to everything picked. Annealing explores neighbours of what it found until it has 2,000 candidates or has made about 300,000 evaluations.

## Timing

The engine is synchronous; the bot runs it in worker threads (below). One run on the development Mac, all-flex pools:

| Players | Annealing accurate | Annealing Wide | Exhaustive |
| --- | --- | --- | --- |
| 10 | 0.09 s | 0.15 s | 0.13 s |
| 11 | 0.10 s | 0.20 s | 1.3 s |
| 20 | 0.17 s | 0.2 s | - |
| 40 | 0.3 s | 0.4 s | - |
| 60 | 0.8 s | 1.1 s | - |

`guaranteed` through a worker: 0.13 s for 15 players, 0.25 s for 60, 0.5 s for 150. Annealing: 1.1 s for 150, 1.9 s for 200.

## Worker threads

`BalancerWorkerService` starts `balancer.worker.ts` in a new thread for every `balance` task, and for `analyze` when the list is large (`isQuickToAnalyze`). Starting a thread takes about 70 ms, analysing up to about 45 players only a few, so usual lists are analysed at once on the main thread.

- Two tasks run at a time; others queue.
- An `AbortSignal` is the cancellation token: aborting terminates the thread at once and rejects with the abort reason.
- A task is terminated after 30 seconds and reported as an `InvalidBalancerInputError`.
- Input errors are sent as text and thrown again as `InvalidBalancerInputError`.
- Task and result must survive structured cloning: no class instances or functions.

## Adding an algorithm

Implement `BalancerAlgorithm`, add the name to `ALGORITHM_NAMES`, register it in `algorithms/index.ts`. The menu and slash command pick it up; tests iterate over all names.
