import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Collection, type Guild } from 'discord.js';
import { inPublicLocale } from '../../src/i18n';
import { BalancerService } from '../../src/modules/balancer/balancer.service';
import {
  buildBalanceResultEmbed,
  buildTeamsMessages,
} from '../../src/modules/balancer/views/balance-teams.view';
import { roleEmoji } from '../../src/modules/balancer/views/role-emoji';
import { runInGuild } from '../../src/modules/discord/guild-context';
import { createPanel } from './helpers/panel';

const ID = '1234567890123456789';
const TANK = `<:uaow_tanks:${ID}>`;

function guildWith(names: string[], available = true): Guild {
  const emojis = names.map((name, index) => {
    const toString = () => `<:${name}:${ID}>`;
    return [String(index), { name, available, toString }] as const;
  });
  return { emojis: { cache: new Collection(emojis) } } as unknown as Guild;
}
const ourGuild = guildWith(['other', 'uaow_dps', 'uaow_tanks', 'uaow_heal']);

const pool = (size: number) =>
  Array.from({ length: size }, (_, i) => ({
    discordId: `${i}`,
    username: `player-${i}-`.padEnd(20, 'x'),
    tank: 1000,
    damage: 1000,
    support: 1000,
  }));

describe('role emojis', () => {
  it('uses the emojis of the server, each with its own fallback', () => {
    assert.equal(
      runInGuild(ourGuild, () => roleEmoji('tank')),
      TANK,
    );
    const partial = guildWith(['uaow_dps']);
    assert.match(
      runInGuild(partial, () => roleEmoji('damage')),
      /uaow_dps/,
    );
    assert.equal(
      runInGuild(partial, () => roleEmoji('tank')),
      '🔵',
    );
    const disabled = guildWith(['uaow_tanks'], false);
    assert.equal(
      runInGuild(disabled, () => roleEmoji('tank')),
      '🔵',
    );
    assert.equal(
      runInGuild(null, () => roleEmoji('tank')),
      '🔵',
    );
    assert.equal(roleEmoji('tank'), '🔵');
    assert.equal(
      runInGuild(ourGuild, () => inPublicLocale(() => roleEmoji('tank'))),
      TANK,
    );
  });

  for (const [size, perRole, custom] of [
    [10, 2, true],
    [40, 2, true],
    [200, 2, false],
    [60, 10, false],
  ] as const) {
    it(`keeps every player of ${size} in teams with ${perRole} per role`, () => {
      const result = new BalancerService().balanceTeams(pool(size), {
        algorithm: 'greedy',
        composition: {
          tank: perRole === 10 ? 10 : 1,
          damage: perRole,
          support: perRole,
        },
      });
      const { embeds, shown, plain } = runInGuild(ourGuild, () => {
        const build = () =>
          buildBalanceResultEmbed(
            result,
            { algorithm: 'greedy', mode: 'accurate' },
            'number',
          ).toJSON();
        return {
          embeds: buildTeamsMessages(result, 'number').flatMap((message) =>
            message.embeds.map((embed) => embed.toJSON()),
          ),
          shown: build(),
          plain: runInGuild(null, build),
        };
      });
      const text = embeds
        .flatMap((embed) => embed.fields ?? [])
        .map(({ value }) => value)
        .join('\n');

      assert.equal(text.includes(TANK), custom);
      assert.equal(shown.fields!.length, plain.fields!.length);
      if (perRole === 2) {
        for (let i = 0; i < size; i++) assert.ok(text.includes(`player-${i}-`));
      }
    });
  }

  it('reaches delayed edits of the public message', async () => {
    const { store, publicList } = createPanel();
    store.set('list', pool(10), 'owner');
    // The edit comes about four seconds later, from timers that do not keep the
    // process alive by themselves.
    const keepAlive = setTimeout(() => {}, 10_000);
    const edited = await new Promise<string>((resolve) =>
      runInGuild(ourGuild, () =>
        publicList.track({
          id: 'list',
          edit: ((message: unknown) =>
            Promise.resolve(resolve(JSON.stringify(message)))) as never,
        }),
      ),
    );
    clearTimeout(keepAlive);
    publicList.onModuleDestroy();
    assert.ok(edited.includes(TANK));
  });
});
