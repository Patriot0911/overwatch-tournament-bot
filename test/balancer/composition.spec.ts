import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import type { BalanceListSessionStore } from '../../src/modules/balancer/balance-list-session.store';
import {
  DEFAULT_COMPOSITION,
  ROLES,
  type RoleComposition,
} from '../../src/modules/balancer/balancer.constants';
import { BalancerService } from '../../src/modules/balancer/balancer.service';
import type { BalanceManagerCommand } from '../../src/modules/balancer/commands/balance-manager.command';
import type { SettingsCommand } from '../../src/modules/balancer/commands/settings.command';
import type { BalancerPlayerInput } from '../../src/modules/balancer/dto/balancer-input.schema';
import { createPanel } from './helpers/panel';

const PUBLIC_ID = 'public';
const PANEL_ID = 'panel';
const HEALERS: RoleComposition = { tank: 1, damage: 2, support: 3 };

const flexPool = (size: number): BalancerPlayerInput[] =>
  Array.from({ length: size }, (_, i) => ({
    discordId: `${i}`,
    username: `player${i}`,
    tank: 1000 + i * 37,
    damage: 1500 + i * 53,
    support: 2000 - i * 41,
  }));

describe('team composition of a session', () => {
  let panel: ReturnType<typeof createPanel>;
  let store: BalanceListSessionStore;
  let settings: SettingsCommand;
  let balance: BalanceManagerCommand;

  beforeEach(() => {
    panel = createPanel();
    store = panel.store;
    ({ settings, balance } = panel.commands);
  });

  const start = (players: BalancerPlayerInput[]) => {
    store.set(PUBLIC_ID, players, 'owner');
    store.linkMessage(PANEL_ID, PUBLIC_ID);
    panel.publicList.track({
      id: PUBLIC_ID,
      edit: () => Promise.resolve({} as never),
    });
  };

  const run = async (
    handler: (interaction: any) => Promise<void>,
    extra: object = {},
  ) => {
    const sent: Record<string, any> = {};
    const record = (name: string) => (payload: any) =>
      Promise.resolve(void (sent[name] = payload));
    await handler({
      message: { id: PANEL_ID },
      user: { id: 'owner' },
      isFromMessage: () => true,
      isStringSelectMenu: () => true,
      update: record('update'),
      reply: record('reply'),
      followUp: record('followUp'),
      showModal: record('modal'),
      deferUpdate: () => Promise.resolve(),
      editReply: record('editReply'),
      ...extra,
    });
    return sent;
  };

  const submit = (values: Record<string, string>, origin = 'settings') =>
    run((i) => settings.handleCompositionSubmit(i), {
      customId: `balancer:composition-modal:${origin}`,
      fields: { getTextInputValue: (id: string) => values[id] ?? '' },
    });
  const openChooser = () => run((i) => balance.handleBalanceButton(i));
  const balanceWith = (algorithm: string) =>
    run((i) => balance.handleBalanceSelect(i), { values: [algorithm] });

  const text = (payload: any): string =>
    payload.embeds[0].toJSON().description as string;
  const selectOf = (payload: any) =>
    payload.components[0].toJSON().components[0];

  it('starts as 1-2-2 and prefills the form with the current values', async () => {
    start([]);
    assert.deepEqual(
      store.getSettings(PANEL_ID).composition,
      DEFAULT_COMPOSITION,
    );
    await submit({ tank: '1', damage: '2', support: '3' });

    const { modal } = await run((i) => settings.handleCompositionButton(i), {
      customId: 'balancer:composition-button:settings',
    });
    assert.deepEqual(
      modal.toJSON().components.map((r: any) => r.components[0].value),
      ['1', '2', '3', undefined],
    );
  });

  it('is shown to players and survives a respawn', async () => {
    start(flexPool(12));
    await submit({ tank: '1', damage: '2', support: '3' });
    assert.match(
      text(panel.publicList.render(PUBLIC_ID)),
      /Team of \*\*6\*\*: 🔵 \*\*1\*\* · 🔴 \*\*2\*\* · 🟢 \*\*3\*\*/,
    );

    store.moveSession(PUBLIC_ID, 'respawned');
    assert.deepEqual(store.getSettings(PANEL_ID).composition, HEALERS);
    assert.deepEqual(
      store.getSettings('another-session').composition,
      DEFAULT_COMPOSITION,
    );
  });

  for (const algorithm of [
    'guaranteed.rotating',
    'snake-draft',
    'greedy',
    'exhaustive',
    'simulated-annealing',
  ]) {
    it(`${algorithm} fills 1-2-3 teams`, async () => {
      start(flexPool(12));
      await submit({ tank: '1', damage: '2', support: '3' });

      const { editReply, followUp } = await balanceWith(algorithm);

      assert.equal(followUp, undefined);
      const { fields } = editReply.embeds[0].toJSON();
      assert.equal(fields.length, 2);
      for (const { value } of fields) {
        assert.equal(value.match(/🔵/g).length, 1);
        assert.equal(value.match(/🔴/g).length, 2);
        assert.equal(value.match(/🟢/g).length, 3);
      }
    });
  }

  it('checks the total number of players against the composition', async () => {
    start(flexPool(11));
    assert.match(text((await openChooser()).update), /✅ \*\*2\*\* possible/);

    const { update } = await submit(
      { tank: '1', damage: '2', support: '3' },
      'balance',
    );

    assert.match(
      text(update),
      /2 teams need \*\*12\*\* players, there are \*\*11\*\*/,
    );
    assert.notEqual(selectOf(update).disabled, true);
  });

  it('marks every role that lacks players', async () => {
    start(
      flexPool(12).map((player, i) =>
        i < 11 ? { ...player, tank: undefined, support: undefined } : player,
      ),
    );
    await submit({ tank: '1', damage: '2', support: '3' });
    const { update } = await openChooser();

    assert.match(text(update), /Tank: need \*\*2\*\*, can play \*\*1\*\* ⚠️/);
    assert.match(text(update), /Damage: need \*\*4\*\*, can play \*\*12\*\*\n/);
    assert.match(
      text(update),
      /Support: need \*\*6\*\*, can play \*\*1\*\* ⚠️/,
    );
  });

  it('notices roles that only the same players can fill', async () => {
    start([
      ...['a', 'b'].map((id) => ({
        discordId: id,
        username: id,
        tank: 1000,
        support: 1000,
      })),
      ...['c', 'd'].map((id) => ({
        discordId: id,
        username: id,
        damage: 1000,
      })),
    ]);
    const { update } = await submit(
      { tank: '1', damage: '0', support: '1' },
      'balance',
    );

    assert.doesNotMatch(text(update), /can play \*\*2\*\* ⚠️/);
    assert.match(
      text(update),
      /2 teams need \*\*4\*\* players, there are \*\*2\*\*/,
    );
  });

  it('supports teams without a role', async () => {
    start(flexPool(6));
    await submit({ tank: '0', damage: '3', support: '0' });

    const { editReply } = await balanceWith('simulated-annealing.varied');
    for (const { value } of editReply.embeds[0].toJSON().fields) {
      assert.match(value, /^(🔴[^\n]*\n?){3}$/u);
    }
  });

  it('ignores unused roles when measuring the variety tolerance', () => {
    const service = new BalancerService();
    const players = flexPool(4);
    const options = {
      composition: { tank: 0, damage: 2, support: 0 },
      variety: { toleranceFactor: 0.1 },
      seed: 1,
    };
    const tolerance = (pool: BalancerPlayerInput[]) =>
      service.balanceTeams(pool, options).variety!.tolerance;

    assert.equal(
      tolerance(players.map((player) => ({ ...player, tank: 9000 }))),
      tolerance(players),
    );
  });

  for (const [label, values] of [
    ['text', { tank: 'one', damage: '2', support: '2' }],
    ['negative numbers', { tank: '-1', damage: '2', support: '2' }],
    ['fractions', { tank: '1.5', damage: '2', support: '2' }],
    ['an empty field', { tank: '', damage: '2', support: '2' }],
    ['too many players', { tank: '11', damage: '2', support: '2' }],
    ['a single team', { tank: '1', damage: '2', support: '2', teamCount: '1' }],
    ['an empty team', { tank: '0', damage: '0', support: '0' }],
  ] as const) {
    it(`rejects ${label} and keeps the composition`, async () => {
      start(flexPool(10));
      const sent = await submit(values);

      assert.match(sent.reply.content, /^The composition was not changed:\n./);
      assert.deepEqual(
        ROLES.map((role) => store.getSettings(PANEL_ID).composition[role]),
        [1, 2, 2],
      );
    });
  }
});
