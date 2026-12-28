import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { RankDisplay } from '../../src/modules/balancer/balancer.constants';
import { BalancerService } from '../../src/modules/balancer/balancer.service';
import { IssueReportCommand } from '../../src/modules/balancer/commands/issue-report.command';
import {
  balancerListSchema,
  type BalancerPlayerInput,
} from '../../src/modules/balancer/dto/balancer-input.schema';
import {
  buildEditListComponents,
  buildListEmbed,
  buildPlayerActionsRow,
  buildPlayerSummaryEmbed,
  buildPublicMessage,
} from '../../src/modules/balancer/views/balance-list.view';
import {
  buildBalanceResultEmbed,
  buildTeamsMessages,
} from '../../src/modules/balancer/views/balance-teams.view';
import { DEFAULT_SESSION_SETTINGS } from '../../src/modules/balancer/session-settings';
import { truncate } from '../../src/modules/balancer/views/text';
import { replyWithError } from '../../src/modules/discord/interaction-error';

const pool = (size: number, username = 'player'): BalancerPlayerInput[] =>
  Array.from({ length: size }, (_, i) => ({
    discordId: `${100000000000000000n + BigInt(i)}`,
    username: `${username}${i}`,
    tank: 9000,
    damage: 7400,
    support: 1200,
  }));

const describeList = (
  players: BalancerPlayerInput[],
  rankDisplay: RankDisplay = 'number',
) =>
  buildListEmbed(players, { ...DEFAULT_SESSION_SETTINGS, rankDisplay }).toJSON()
    .description!;
const tableRows = (description: string) =>
  description.split('```')[1].trim().split('\n');

describe('player list embed', () => {
  const heroes = [
    { discordId: '1', username: 'Ana', tank: 1200, support: 9450 },
    { discordId: '2', username: 'Reinhardt', damage: 900 },
  ];

  it('shows right-aligned numbers by default', () => {
    assert.deepEqual(tableRows(describeList(heroes)), [
      '# Player     TNK DPS  SUP',
      '1 Ana       1200   · 9450',
      '2 Reinhardt    · 900    ·',
    ]);
  });

  it('shows one aligned row per player with short ranks', () => {
    const rows = tableRows(describeList(heroes, 'name'));
    assert.deepEqual(rows, [
      '# Player    TNK DPS SUP',
      '1 Ana       G3  ·   CH',
      '2 Reinhardt ·   G5  ·',
    ]);
  });

  it('stays narrow enough for phones with any names', () => {
    for (const row of tableRows(describeList(pool(100, 'x'.repeat(300))))) {
      assert.ok(row.length <= 32, row);
    }
  });

  it('shows 100 players and counts the rest within the limit', () => {
    assert.equal(tableRows(describeList(pool(100))).length, 101);

    const description = describeList(pool(400, 'long-player-name'));
    const shown = tableRows(description).length - 1;
    assert.ok(description.length <= 4096);
    assert.match(description, new RegExp(`and ${400 - shown} more player`));
  });

  it('does not let a name break out of the table', () => {
    const description = describeList([
      { discordId: '1', username: '```\n# hi', tank: 100 },
    ]);
    assert.equal(description.split('```').length, 3);
    assert.equal(tableRows(description).length, 2);
  });
});

describe('Discord limits', () => {
  const [longNamed] = balancerListSchema.parse([
    { discordId: '1', username: '*'.repeat(1000), tank: 100 },
  ]);

  it('very long names fit every manager view', () => {
    assert.doesNotThrow(() => {
      buildPlayerSummaryEmbed(longNamed).toJSON();
      buildEditListComponents([longNamed], 0, 'name').map((row) =>
        row.toJSON(),
      );
      buildPlayerActionsRow(longNamed).toJSON();
    });
  });

  it('rejects an id that cannot be stored in a button', () => {
    const parse = (discordId: string) =>
      balancerListSchema.safeParse([{ discordId, username: 'a', tank: 1 }]);
    assert.equal(parse('1'.repeat(64)).success, true);
    assert.equal(parse('1'.repeat(65)).success, false);
  });

  it('truncate never leaves half of an emoji', () => {
    assert.equal(truncate('ab😀cd', 4), 'ab…');
  });

  it('pages through every validation problem', async () => {
    const result = balancerListSchema.safeParse(
      Array.from({ length: 50 }, () => ({
        discordId: 1,
        username: 'a',
        tank: 1,
      })),
    );
    const report = new IssueReportCommand();
    const pages: any[] = [];
    const push = (page: any) => Promise.resolve(void pages.push(page));
    await report.reply(
      {
        reply: push,
        fetchReply: () => Promise.resolve({ id: 'report' }),
      } as any,
      'Invalid players data:',
      result.error!,
    );

    for (;;) {
      const next = pages.at(-1).components[0].toJSON().components[1];
      if (next.disabled) break;
      await report.handlePage({
        message: { id: 'report' },
        customId: next.custom_id,
        update: push,
      } as any);
    }

    const text = pages.map((page) => page.content).join('\n');
    for (let i = 0; i < 50; i++) {
      assert.match(text, new RegExp(`^${i}\\.discordId`, 'm'));
    }
    assert.ok(pages.every((page) => page.content.length <= 2000));
  });

  it('offers the full list only when players are hidden', () => {
    const labels = (size: number) =>
      buildPublicMessage(pool(size), DEFAULT_SESSION_SETTINGS)
        .components[0].toJSON()
        .components.map((button: any) => button.label);
    assert.ok(!labels(20).includes('Show full list'));
    assert.ok(labels(300).includes('Show full list'));
  });

  for (const size of [40, 125, 200]) {
    it(`fits the result for ${size} players and mentions hidden teams`, () => {
      const result = new BalancerService().balanceTeams(
        pool(size + 3, '*'.repeat(50)),
        { algorithm: 'greedy' },
      );
      const embed = buildBalanceResultEmbed(
        result,
        {
          algorithm: 'greedy',
          mode: 'accurate',
        },
        'number',
      ).toJSON();
      const teams = embed.fields!.filter((f) => f.name.includes('Team'));
      const total =
        embed.title!.length +
        embed.description!.length +
        embed.fields!.reduce((n, f) => n + f.name.length + f.value.length, 0);

      assert.ok(total <= 6000, String(total));
      assert.ok(embed.fields!.length <= 25);
      assert.match(embed.fields!.at(-1)!.name, /Bench · 3/);
      const hidden = size / 5 - teams.length;
      assert.equal(embed.description!.includes('do not fit'), hidden > 0);
    });
  }
});

describe('replyWithError', () => {
  const run = async (state: object) => {
    const used: string[] = [];
    await replyWithError({
      isRepliable: () => true,
      reply: () => Promise.resolve(used.push('reply')),
      followUp: () => Promise.resolve(used.push('followUp')),
      ...state,
    } as any);
    return used;
  };

  it('replies, or follows up when already acknowledged', async () => {
    assert.deepEqual(await run({}), ['reply']);
    assert.deepEqual(await run({ deferred: true }), ['followUp']);
    assert.deepEqual(await run({ replied: true }), ['followUp']);
    assert.deepEqual(await run({ isRepliable: () => false }), []);
  });
});

describe('public list with details', () => {
  it('fits the embed limit with long names and many priorities', () => {
    const players = Array.from({ length: 200 }, (_, i) => ({
      discordId: `${i}`,
      username: `*_${i}_`.padEnd(32, '_*'),
      tank: 1000,
      damage: 1000,
      support: 1000,
    }));
    const { embeds } = buildPublicMessage(players, DEFAULT_SESSION_SETTINGS, {
      analysis: { status: 'pending' },
      priorities: Object.fromEntries(
        players.map(({ discordId }) => [discordId, 12]),
      ),
    });
    const text = embeds[0].toJSON().description!;

    assert.ok(text.length <= 4096, `${text.length}`);
    assert.match(text, /more player\(s\)/);
    assert.match(text, /⏫ Play first: .* and 190 more$/);
  });
});

describe('published teams', () => {
  it('shows every player, in several messages when needed', () => {
    const players = Array.from({ length: 203 }, (_, i) => ({
      discordId: `${i}`,
      username: `_${i}_`.padEnd(32, '_*'),
      tank: 1000,
      damage: 1000,
      support: 1000,
    }));
    const result = new BalancerService().balanceTeams(players, {
      algorithm: 'greedy',
    });
    const embeds = buildTeamsMessages(result, 'number').flatMap((message) =>
      message.embeds.map((embed) => embed.toJSON()),
    );
    const fields = embeds.flatMap((embed) => embed.fields ?? []);

    assert.ok(embeds.length > 1);
    for (const embed of embeds) {
      const length =
        embed.title!.length +
        embed.fields!.reduce((n, f) => n + f.name.length + f.value.length, 0);
      assert.ok(length <= 6000 && embed.fields!.length <= 25);
    }
    assert.equal(fields.length, 41);
    const text = fields.map(({ value }) => value).join('\n');
    for (let i = 0; i < 203; i++) assert.ok(text.includes(`\\_${i}\\_`));
  });
});
