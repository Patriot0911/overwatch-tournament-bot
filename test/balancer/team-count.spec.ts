import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ExhaustiveAlgorithm } from '../../src/modules/balancer/algorithms/exhaustive.algorithm';
import {
  ALGORITHM_NAMES,
  DEFAULT_ROLE_WEIGHTS,
  DEFAULT_WEIGHTS,
  ROLES,
  type RoleComposition,
} from '../../src/modules/balancer/balancer.constants';
import { BalancerService } from '../../src/modules/balancer/balancer.service';
import { createProblem } from '../../src/modules/balancer/core/problem';
import { createRng } from '../../src/modules/balancer/core/rng';
import type { BalancerPlayerInput } from '../../src/modules/balancer/dto/balancer-input.schema';

const service = new BalancerService();
const ONE_EACH: RoleComposition = { tank: 1, damage: 1, support: 1 };

function randomPool(size: number, rng: () => number): BalancerPlayerInput[] {
  return Array.from({ length: size }, (_, i) => {
    const player: BalancerPlayerInput = {
      discordId: `${i}`,
      username: `player${i}`,
    };
    for (const role of ROLES) {
      if (rng() < 0.45) player[role] = 1000 + Math.floor(rng() * 3000);
    }
    return player;
  });
}

/** Counts, by trying everything, the ways to fill `teams` teams. */
function countLineups(
  players: BalancerPlayerInput[],
  composition: RoleComposition,
  teams: number,
): number {
  const left = ROLES.map((role) => composition[role] * teams);
  const visit = (index: number): number => {
    if (index === players.length) return left.every((n) => n === 0) ? 1 : 0;
    let total = visit(index + 1);
    ROLES.forEach((role, r) => {
      if (players[index][role] === undefined || left[r] === 0) return;
      left[r]--;
      total += visit(index + 1);
      left[r]++;
    });
    return total;
  };
  return visit(0);
}

describe('real number of teams', () => {
  it('matches brute force on random pools', () => {
    const rng = createRng(7);
    for (let i = 0; i < 60; i++) {
      const composition = [ONE_EACH, { tank: 0, damage: 1, support: 2 }][i % 2];
      const players = randomPool(6 + (i % 4), rng);
      const { maxTeams, teamOptions } = service.analyzePool(
        players,
        composition,
      );

      assert.equal(countLineups(players, composition, maxTeams + 1), 0);
      if (maxTeams > 0) {
        assert.ok(countLineups(players, composition, maxTeams) > 0);
      }
      assert.deepEqual(
        teamOptions.map((option) => option.teamCount),
        Array.from({ length: Math.max(0, maxTeams - 1) }, (_, n) => n + 2),
      );
      for (const { teamCount, lineups } of teamOptions) {
        assert.equal(lineups, countLineups(players, composition, teamCount));
      }
    }
  });

  it('explains a shortage by the group that lacks the most players', () => {
    const flex = randomPool(7, () => 0.4);
    const limitOf = (players: BalancerPlayerInput[]) =>
      service.analyzePool(players, { tank: 1, damage: 2, support: 2 }).limit!;

    assert.deepEqual(limitOf(flex).roles, ['tank', 'damage', 'support']);
    assert.deepEqual(
      limitOf(
        randomPool(12, () => 0.4).map((player, i) =>
          i === 0 ? player : { ...player, tank: undefined },
        ),
      ).roles,
      ['tank'],
    );
  });

  it('counts the same splits as exhaustive search', () => {
    const players = Array.from({ length: 7 }, (_, i) => ({
      discordId: `${i}`,
      username: `p${i}`,
      tank: i < 4 ? 1000 + i : undefined,
      damage: 1100 + i * 3,
      support: i > 1 ? 1200 + i * 7 : undefined,
    }));
    const [option] = service.analyzePool(players, ONE_EACH).teamOptions;
    const problem = createProblem(players, {
      composition: ONE_EACH,
      roleWeights: DEFAULT_ROLE_WEIGHTS,
      weights: DEFAULT_WEIGHTS,
      seed: 1,
    });
    let visited = 0;
    // Visits every valid split exactly once, role placements included.
    new ExhaustiveAlgorithm()['enumerate'](problem, () => visited++);

    assert.equal(option.combinations, visited);
  });

  // 18 players are enough for 3 teams, but there are tanks only for 2.
  const fewTanks = Array.from({ length: 18 }, (_, i) => ({
    discordId: `${i}`,
    username: `p${i}`,
    tank: i < 2 ? 2000 : undefined,
    damage: 1500 + i * 31,
    support: 2500 - i * 17,
  }));

  // Exhaustive search refuses a pool of this size.
  for (const algorithm of ALGORITHM_NAMES.filter((n) => n !== 'exhaustive')) {
    it(`${algorithm} makes fewer teams instead of failing`, () => {
      const { teams, bench } = service.balanceTeams(fewTanks, { algorithm });
      assert.equal(teams.length, 2);
      assert.equal(bench.length, 8);
    });
  }

  it('never makes more teams than wanted, nor fails when fewer fit', () => {
    const flex = fewTanks.map((player) => ({ ...player, tank: 1800 }));
    const count = (players: BalancerPlayerInput[], maxTeamCount?: number) =>
      service.balanceTeams(players, { algorithm: 'greedy', maxTeamCount }).teams
        .length;

    assert.equal(count(flex), 3);
    assert.equal(count(flex, 2), 2);
    assert.equal(count(flex, 9), 3);
    assert.equal(count(fewTanks, 3), 2);
  });

  it('skips counting for a huge pool but still knows the team count', () => {
    const players = Array.from({ length: 600 }, (_, i) => ({
      discordId: `${i}`,
      username: `p${i}`,
      tank: 1000,
      damage: 1000,
      support: 1000,
    }));
    const startedAt = Date.now();
    const analysis = service.analyzePool(players, ONE_EACH);

    assert.equal(analysis.maxTeams, 200);
    assert.equal(analysis.teamOptions.length, 199);
    assert.equal(analysis.teamOptions[0].lineups, undefined);
    assert.ok(Date.now() - startedAt < 500);
  });
});

describe('priority of players who sat out', () => {
  const played = (result: ReturnType<BalancerService['balanceTeams']>) =>
    new Set(
      result.teams.flatMap(({ slots }) => slots.map((s) => s.player.discordId)),
    );

  for (const algorithm of ALGORITHM_NAMES) {
    it(`${algorithm} plays the highest total priority`, () => {
      const rng = createRng(11);
      for (let i = 0; i < 25; i++) {
        const players = randomPool(9, rng);
        if (service.analyzePool(players, ONE_EACH).maxTeams < 2) continue;

        const priorities = Object.fromEntries(
          players.map(({ discordId }) => [discordId, Math.floor(rng() * 4)]),
        );
        const options = {
          composition: ONE_EACH,
          maxTeamCount: 2,
          algorithm,
          priorities,
        };
        const result = service.balanceTeams(players, options);

        let best = 0;
        const chosen: string[] = [];
        const left = [2, 2, 2];
        const visit = (index: number): void => {
          if (chosen.length === 6) {
            best = Math.max(
              best,
              chosen.reduce((sum, id) => sum + priorities[id], 0),
            );
          }
          if (index === players.length || chosen.length === 6) return;
          visit(index + 1);
          ROLES.forEach((role, r) => {
            if (players[index][role] === undefined || left[r] === 0) return;
            left[r]--;
            chosen.push(players[index].discordId);
            visit(index + 1);
            chosen.pop();
            left[r]++;
          });
        };
        visit(0);

        const sum = [...played(result)].reduce(
          (total, id) => total + priorities[id],
          0,
        );
        assert.equal(sum, best);
        assert.equal(result.priority.played, best);
        assert.ok(Number.isFinite(result.metrics.score));
      }
    });
  }

  it('keeps every variant within the highest priority', () => {
    const players = randomPool(9, () => 0.4);
    for (let seed = 1; seed <= 20; seed++) {
      const result = service.balanceTeams(players, {
        composition: ONE_EACH,
        maxTeamCount: 2,
        priorities: { '3': 2, '7': 1 },
        variety: { toleranceFactor: 1 },
        seed,
      });
      assert.ok(played(result).has('3') && played(result).has('7'));
    }
  });

  it('guaranteed rotates equal players between runs', () => {
    const players = Array.from({ length: 9 }, (_, i) => ({
      discordId: `${i}`,
      username: `p${i}`,
      tank: 1500,
      damage: 1500,
      support: 1500,
    }));
    const benches = new Set<string>();
    for (let seed = 0; seed < 30; seed++) {
      const { bench } = service.balanceTeams(players, {
        algorithm: 'guaranteed',
        composition: ONE_EACH,
        maxTeamCount: 2,
        seed,
      });
      benches.add(bench.map(({ discordId }) => discordId).join());
    }
    assert.ok(benches.size > 10, `only ${benches.size} different benches`);
  });

  it('requires the highest priority the pool allows', () => {
    const problem = createProblem(
      randomPool(8, () => 0.4),
      {
        composition: ONE_EACH,
        roleWeights: DEFAULT_ROLE_WEIGHTS,
        weights: DEFAULT_WEIGHTS,
        seed: 1,
        priorities: { '0': 5, '1': 1, unknown: 9 },
      },
    );
    assert.equal(problem.requiredPriority, 6);
  });
});
