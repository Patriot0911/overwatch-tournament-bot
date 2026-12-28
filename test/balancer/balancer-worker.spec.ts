import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { BalancerWorkerService } from '../../src/modules/balancer/balancer-worker.service';
import { DEFAULT_COMPOSITION } from '../../src/modules/balancer/balancer.constants';
import { BalancerService } from '../../src/modules/balancer/balancer.service';
import { isQuickToAnalyze } from '../../src/modules/balancer/core/pool-analysis';
import { InvalidBalancerInputError } from '../../src/modules/balancer/core/errors';
import type { BalancerPlayerInput } from '../../src/modules/balancer/dto/balancer-input.schema';

const flexPool = (size: number): BalancerPlayerInput[] =>
  Array.from({ length: size }, (_, i) => ({
    discordId: `${i}`,
    username: `p${i}`,
    tank: 1000 + i * 37,
    damage: 1500 + i * 53,
    support: 2000 - i * 41,
  }));

describe('balancer worker', () => {
  const worker = new BalancerWorkerService();
  after(() => worker.onModuleDestroy());

  // The larger pool is analysed in a thread, the smaller one is not.
  for (const size of [13, 80])
    it(`returns the same results as the service for ${size} players`, async () => {
      const service = new BalancerService();
      const players = flexPool(size);
      const [analysis, result] = await Promise.all([
        worker.analyze(players, DEFAULT_COMPOSITION),
        worker.balance(players, {}),
      ]);

      assert.deepEqual(
        analysis,
        service.analyzePool(players, DEFAULT_COMPOSITION),
      );
      assert.deepEqual(result, service.balanceTeams(players));
    });

  it('starts a thread only for lists that take long to analyse', () => {
    assert.equal(isQuickToAnalyze(flexPool(40), DEFAULT_COMPOSITION), true);
    assert.equal(isQuickToAnalyze(flexPool(80), DEFAULT_COMPOSITION), false);
  });

  it('passes input errors on', async () => {
    await assert.rejects(
      worker.balance(flexPool(4), {}),
      InvalidBalancerInputError,
    );
  });

  it('stops at once when cancelled, without blocking the main thread', async () => {
    const cancellation = new AbortController();
    // About two seconds of work.
    const search = worker.balance(
      flexPool(12),
      {
        algorithm: 'exhaustive',
        composition: { tank: 1, damage: 2, support: 3 },
      },
      cancellation.signal,
    );
    const startedAt = Date.now();
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.ok(Date.now() - startedAt < 500, 'the main thread was blocked');

    cancellation.abort();
    await assert.rejects(search, { name: 'AbortError' });
    assert.ok(Date.now() - startedAt < 700);
  });

  it('runs queued tasks after cancelled ones', async () => {
    const cancelled = AbortSignal.abort();
    const results = await Promise.allSettled([
      ...Array.from({ length: 5 }, () =>
        worker.balance(flexPool(10), {}, cancelled),
      ),
      worker.balance(flexPool(10), {}),
    ]);

    assert.deepEqual(
      results.map(({ status }) => status),
      [...Array.from({ length: 5 }, () => 'rejected'), 'fulfilled'],
    );
  });
});
