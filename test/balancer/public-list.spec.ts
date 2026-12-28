import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import type { BalancerWorkerService } from '../../src/modules/balancer/balancer-worker.service';
import type { BalancerPlayerInput } from '../../src/modules/balancer/dto/balancer-input.schema';
import type { BalancedTeams } from '../../src/modules/balancer/interfaces/balanced-teams.interface';
import { createPanel, inlineWorker } from './helpers/panel';

const PUBLIC_ID = 'public';
const PANEL_ID = 'panel';

const flexPlayer = (id: number): BalancerPlayerInput => ({
  discordId: `${id}`,
  username: `player${id}`,
  tank: 1000 + id * 37,
  damage: 1500 + id * 53,
  support: 2000 - id * 41,
});
const flexPool = (size: number) =>
  Array.from({ length: size }, (_, id) => flexPlayer(id));

describe('public list updates', () => {
  let edits: string[];
  let signals: AbortSignal[];
  let panel: ReturnType<typeof createPanel>;

  const textOf = (message: any): string =>
    message.embeds[0].data.description ?? message.embeds[0].data.title;
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  const pass = async (ms: number) => {
    // Small steps let promises between timers run.
    for (let passed = 0; passed < ms; passed += 50) {
      mock.timers.tick(50);
      await settle();
    }
  };

  const start = (size: number) => {
    panel.store.set(PUBLIC_ID, flexPool(size), 'owner');
    panel.store.linkMessage(PANEL_ID, PUBLIC_ID);
    panel.publicList.track({
      id: PUBLIC_ID,
      edit: (message: any) => {
        edits.push(textOf(message));
        return Promise.resolve({} as never);
      },
    });
  };
  const addPlayer = (id: number) => {
    panel.store.addPlayer(PANEL_ID, flexPlayer(id));
    panel.publicList.changed(PANEL_ID);
  };
  const press = async (
    handler: (interaction: any) => Promise<void>,
    extra: object = {},
  ) => {
    const calls: { method: string; payload: any }[] = [];
    const record = (method: string) => (payload: any) => {
      calls.push({ method, payload });
      return Promise.resolve();
    };
    await handler({
      message: { id: PANEL_ID, embeds: [] },
      channelId: 'channel',
      user: { id: 'owner', username: 'owner' },
      isStringSelectMenu: () => true,
      isFromMessage: () => true,
      update: record('update'),
      reply: record('reply'),
      followUp: record('followUp'),
      deferUpdate: record('deferUpdate'),
      editReply: record('editReply'),
      channel: {
        isSendable: () => true,
        send: (payload: any) => {
          calls.push({ method: 'send', payload });
          return Promise.resolve({ id: 'teams-post', edit: () => {} });
        },
      },
      ...extra,
    });
    return calls;
  };

  beforeEach(() => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
    edits = [];
    signals = [];
    const inline = inlineWorker();
    panel = createPanel({
      balance: (players, options) => inline.balance(players, options),
      analyze: (players, composition, signal) => {
        signals.push(signal!);
        return inline.analyze(players, composition, signal);
      },
    } as BalancerWorkerService);
  });
  afterEach(() => mock.timers.reset());

  it('shows the players first and the teams once they are known', async () => {
    start(12);
    assert.match(textOf(panel.publicList.render(PUBLIC_ID)), /⏳ \*Checking/);

    await pass(3_900);
    assert.deepEqual(edits, []);
    await pass(200);
    assert.equal(edits.length, 1);
    assert.match(edits[0], /✅ \*\*2\*\* possible teams · 🪑 \*\*2\*\* on/);
  });

  it('edits at most once in 4 seconds and always shows the last state', async () => {
    start(10);
    await pass(8_000);
    edits = [];

    for (let id = 10; id < 30; id++) {
      addPlayer(id);
      await pass(100);
    }
    assert.equal(edits.length, 1);
    assert.match(edits[0], /⏳/);

    await pass(8_000);
    assert.ok(edits.length <= 3, `${edits.length} edits`);
    assert.match(edits.at(-1)!, /\*\*30\*\* players/);
    assert.match(edits.at(-1)!, /✅ \*\*6\*\* possible teams/);
  });

  it('analyses once for quick changes and cancels an outdated run', async () => {
    start(10);
    await pass(300);
    assert.equal(signals.length, 1);

    addPlayer(10);
    addPlayer(11);
    assert.equal(signals[0].aborted, true);
    await pass(300);
    assert.equal(signals.length, 2);
    assert.equal(signals[1].aborted, false);
  });

  it('reports a failed analysis', async () => {
    panel = createPanel({
      analyze: () => Promise.reject(new Error('expected in this test')),
    } as unknown as BalancerWorkerService);
    start(10);
    await pass(4_100);

    assert.match(edits[0], /Could not check/);
  });

  it('answers Leave with an update only when an edit is due', async () => {
    start(12);
    await pass(8_100);
    edits = [];
    const leave = (id: string) =>
      press((i) => panel.commands.join.handleLeaveButton(i), {
        message: { id: PUBLIC_ID },
        user: { id },
      });

    assert.equal((await leave('0'))[0].method, 'update');
    assert.equal((await leave('1'))[0].method, 'deferUpdate');
    assert.deepEqual(edits, []);
    await pass(4_100);
    assert.equal(edits.length, 1);
    assert.match(edits[0], /\*\*10\*\* players/);
  });

  it('leaves the closing message in place', async () => {
    start(12);
    await pass(8_000);
    addPlayer(12);
    addPlayer(13);
    await press((i) => panel.commands.dev.handleEndSessionConfirm(i));
    const count = edits.length;
    await pass(10_000);

    assert.equal(edits.length, count);
    assert.doesNotMatch(edits.at(-1)!, /⏳|✅/);
  });

  const select = (value: string) =>
    press((i) => panel.commands.balance.handleBalanceSelect(i), {
      values: [value],
    });
  const confirm = (extra: object = {}) =>
    press((i) => panel.commands.balance.handleConfirmTeams(i), {
      customId: 'balancer:confirm-teams-button:guaranteed.rotating',
      ...extra,
    });
  const methodsOf = (calls: any[]) => calls.map((call) => call.method);
  const benchOf = (calls: any[]): string =>
    calls
      .find((call) => call.method === 'editReply')
      .payload.embeds[0].toJSON()
      .fields.at(-1).value;

  it('raises the priority of the bench only when teams are confirmed', async () => {
    start(12);
    await pass(300);

    await select('guaranteed.rotating');
    const firstBench = benchOf(await select('guaranteed.rotating'));
    assert.deepEqual(panel.store.getPriorities(PUBLIC_ID), {});

    await confirm();
    const names = () =>
      Object.keys(panel.store.getPriorities(PUBLIC_ID)).map(
        (id) => `player${id}`,
      );
    assert.deepEqual(names().sort(), firstBench.split(', ').sort());
    assert.match(
      textOf(panel.publicList.render(PUBLIC_ID)),
      /⏫ Play first: player\d+ \*\*\+1\*\*/,
    );

    const again = await confirm();
    assert.equal(again[0].method, 'reply');
    assert.match(again[0].payload.content, /outdated/);

    // The former bench plays, so its priority starts from 0 again.
    const waited = names();
    const secondBench = benchOf(await select('simulated-annealing'));
    for (const name of waited) {
      assert.ok(!secondBench.split(', ').includes(name));
    }
    await confirm();
    assert.deepEqual(names().sort(), secondBench.split(', ').sort());
    assert.deepEqual(
      Object.values(panel.store.getPriorities(PUBLIC_ID)),
      [1, 1],
    );
  });

  it('posts the confirmed teams for everyone', async () => {
    start(12);
    await pass(300);
    const shown = (await select('guaranteed.rotating')).find(
      (call) => call.method === 'editReply',
    )!.payload.embeds[0];

    const calls = await confirm();

    assert.deepEqual(methodsOf(calls), ['deferUpdate', 'send', 'editReply']);
    const posted = calls[1].payload.embeds[0].toJSON();
    assert.deepEqual(posted.fields, shown.toJSON().fields);
    assert.match(posted.title, /Teams for the game$/);
  });

  for (const [reason, channel] of [
    ['is missing', null],
    ['is read-only', { isSendable: () => false }],
    [
      'rejects the message',
      {
        isSendable: () => true,
        send: () => Promise.reject(new Error('expected in this test')),
      },
    ],
  ] as const) {
    it(`does not confirm teams when the channel ${reason}`, async () => {
      start(12);
      await pass(300);
      await select('guaranteed.rotating');

      const calls = await confirm({ channel });
      assert.deepEqual(methodsOf(calls), ['deferUpdate', 'followUp']);
      assert.match(calls[1].payload.content, /not confirmed/);
      assert.deepEqual(panel.store.getPriorities(PUBLIC_ID), {});

      assert.ok(methodsOf(await confirm()).includes('send'));
    });
  }

  it('posts the teams once on a double click', async () => {
    start(12);
    await pass(300);
    await select('guaranteed.rotating');

    const calls = (await Promise.all([confirm(), confirm()])).flat();
    assert.equal(calls.filter(({ method }) => method === 'send').length, 1);
    assert.deepEqual(
      Object.values(panel.store.getPriorities(PUBLIC_ID)),
      [1, 1],
    );
  });

  const undo = (target = 'guaranteed.rotating') =>
    press((i) => panel.commands.balance.handleUndoConfirm(i), {
      customId: `balancer:undo-confirm-button:${target}`,
    });
  const labelsOf = (payload: any): string[] =>
    payload.components
      .at(-1)
      .toJSON()
      .components.map((button: any) => button.label);
  /** A channel whose posts record their edits. */
  const recordingChannel = () => {
    const edited: string[] = [];
    return {
      edited,
      channel: {
        isSendable: () => true,
        send: () =>
          Promise.resolve({
            id: 'teams-post',
            edit: (message: any) =>
              Promise.resolve(void edited.push(textOf(message))),
          }),
      },
    };
  };

  it('undoes a confirmation: priorities, the public teams and the panel', async () => {
    start(12);
    await pass(300);
    await select('guaranteed.rotating');
    await confirm();
    const before = panel.store.getPriorities(PUBLIC_ID);
    await select('guaranteed.rotating');
    const proposal = panel.store.getProposal(PANEL_ID);
    const { channel, edited } = recordingChannel();
    const confirmed = await confirm({ channel });
    assert.deepEqual(labelsOf(confirmed.at(-1)!.payload), [
      'Next game',
      'Undo confirm',
      'Change algorithm',
      'Back',
    ]);
    assert.notDeepEqual(panel.store.getPriorities(PUBLIC_ID), before);

    const [{ payload }] = await undo();

    assert.deepEqual(panel.store.getPriorities(PUBLIC_ID), before);
    assert.equal(edited.length, 1);
    assert.match(edited[0], /took these teams back/);
    assert.deepEqual(labelsOf(payload), [
      'Confirm teams',
      'Re-roll',
      'Change algorithm',
      'Back',
    ]);
    assert.equal(panel.store.getProposal(PANEL_ID), proposal);

    const [again] = await undo();
    assert.match(again.payload.content, /Only the last confirmed game/);
  });

  it('undoes the last game from the Balance screen', async () => {
    start(12);
    await pass(300);
    const open = () =>
      press((i) => panel.commands.balance.handleBalanceButton(i));
    assert.ok(!labelsOf((await open())[0].payload).includes('Undo last game'));

    await select('guaranteed.rotating');
    await confirm();
    assert.ok(labelsOf((await open())[0].payload).includes('Undo last game'));

    const [{ payload }] = await undo('chooser');
    assert.deepEqual(panel.store.getPriorities(PUBLIC_ID), {});
    assert.ok(!labelsOf(payload).includes('Undo last game'));
  });

  it('does not undo a game that another panel confirmed later', async () => {
    start(12);
    await pass(300);
    await select('guaranteed.rotating');
    await confirm();
    panel.store.linkMessage('other-panel', PUBLIC_ID);
    const other = { message: { id: 'other-panel', embeds: [] } };
    await press((i) => panel.commands.balance.handleBalanceSelect(i), {
      ...other,
      values: ['greedy'],
    });
    await confirm(other);
    const priorities = panel.store.getPriorities(PUBLIC_ID);

    assert.equal((await undo())[0].method, 'reply');
    assert.deepEqual(panel.store.getPriorities(PUBLIC_ID), priorities);
  });

  it('refuses teams with a player who left or dropped the role', async () => {
    start(12);
    await pass(300);
    for (const change of [
      (id: string) => panel.store.removePlayer(PUBLIC_ID, id),
      (id: string) =>
        panel.store.updatePlayer(PUBLIC_ID, {
          discordId: id,
          username: `player${id}`,
        }),
    ]) {
      await select('simulated-annealing');
      const { player } = panel.store.getProposal(PANEL_ID)!.teams[0].slots[0];
      change(player.discordId);

      const calls = await confirm();
      assert.deepEqual(methodsOf(calls), ['reply']);
      assert.match(
        calls[0].payload.content,
        new RegExp(`Not confirmed: ${player.username} left`),
      );
      panel.store.replacePlayers(PUBLIC_ID, flexPool(12));
    }
  });

  it('lets only Best balance ignore the players who sat out', async () => {
    start(12);
    await pass(300);
    await select('simulated-annealing');
    await confirm();
    const waited = Object.keys(panel.store.getPriorities(PUBLIC_ID));
    const benched = () =>
      panel.store.getProposal(PANEL_ID)!.bench.map((p) => p.discordId);

    await select('simulated-annealing.best');
    assert.deepEqual(benched().sort(), waited.sort());
    await select('simulated-annealing');
    assert.ok(benched().every((id) => !waited.includes(id)));
  });

  it('gives no priority to a player without a role in the composition', () => {
    const supportOnly = { discordId: '9', username: 'p9', support: 1000 };
    panel.store.set(PUBLIC_ID, [...flexPool(3), supportOnly], 'owner');
    panel.store.updateSettings(PUBLIC_ID, {
      composition: { tank: 1, damage: 0, support: 0 },
    });
    panel.store.recordGame({
      panelMessageId: PUBLIC_ID,
      result: {
        teams: [{ slots: [{ player: flexPlayer(0) }] }],
        bench: [flexPlayer(1), supportOnly],
      } as unknown as BalancedTeams,
      posts: [],
    });
    assert.deepEqual(panel.store.getPriorities(PUBLIC_ID), { '1': 1 });
  });

  it('offers a map under the posted teams and lets managers change it', async () => {
    const shown: string[] = [];
    start(12);
    await pass(300);
    await select('guaranteed.rotating');
    const posted = (await confirm()).find(({ method }) => method === 'send')!
      .payload.embeds[0];
    const pool = panel.mapRandomizers.poolOf('channel');
    assert.equal(pool.current, undefined);
    assert.equal(posted.toJSON().description, undefined);

    const draw = (user: string) =>
      press((i) => panel.commands.balance.handleTeamsMap(i), {
        message: { id: 'teams-post', embeds: [posted] },
        user: { id: user },
      });
    assert.match((await draw('player'))[0].payload.content, /Only admin/);
    assert.equal(pool.current, undefined);

    // Without /setup-maps the standard maps are used.
    const [{ payload }] = await draw('owner');
    const first = pool.current!;
    assert.ok(textOf(payload).includes(`Map: **${first}**`));
    assert.deepEqual(payload.embeds[0].toJSON().fields, posted.toJSON().fields);
    assert.deepEqual(labelsOf(payload), ['Another map']);

    // A randomizer opened later goes on with the same pool.
    await panel.mapRandomizers.open('channel', 'owner', {
      edit: (message: any) =>
        Promise.resolve(void shown.push(textOf(message)) as never),
    });
    await draw('owner');
    assert.notEqual(pool.current, first);
    assert.ok(shown.at(-1)!.endsWith(`Last drawn: ${pool.current}, ${first}`));
  });

  it('adds up the priority of a player who keeps sitting out', () => {
    panel.store.set(PUBLIC_ID, flexPool(3), 'owner');
    for (let game = 0; game < 3; game++) {
      panel.store.recordGame({
        panelMessageId: PUBLIC_ID,
        result: {
          teams: [{ slots: [{ player: flexPlayer(0) }] }],
          bench: [flexPlayer(1), flexPlayer(2), flexPlayer(99)],
        } as unknown as BalancedTeams,
        posts: [],
      });
    }
    assert.deepEqual(panel.store.getPriorities(PUBLIC_ID), { '1': 3, '2': 3 });

    panel.store.removePlayer(PUBLIC_ID, '1');
    panel.store.moveSession(PUBLIC_ID, 'respawned');
    assert.deepEqual(panel.store.getPriorities('respawned'), { '2': 3 });
  });

  it('lets the manager choose the number of teams', async () => {
    start(15);
    await pass(300);
    const open = await press((i) =>
      panel.commands.balance.handleBalanceButton(i),
    );
    const [, countRow] = open[0].payload.components.map((row: any) =>
      row.toJSON(),
    );
    const options = countRow.components[0].options;
    assert.deepEqual(
      options.map(({ value }: any) => value),
      ['auto', '3', '2'],
    );
    assert.equal(options[0].default, true);
    assert.match(options[1].description, /line-ups · .* team splits/);

    const chosen = await press(
      (i) => panel.commands.balance.handleTeamCountSelect(i),
      { values: ['2'] },
    );
    assert.match(
      textOf(chosen[0].payload),
      /\*\*2\*\* of \*\*3\*\* possible teams · 🪑 \*\*5\*\*/,
    );
    const result = await select('greedy');
    const { fields } = result
      .find((call) => call.method === 'editReply')!
      .payload.embeds[0].toJSON();
    assert.equal(fields.length, 3);
  });

  it('warns when only one line-up makes that many teams', async () => {
    const strict = flexPool(15).map((player, i) => ({
      discordId: player.discordId,
      username: player.username,
      tank: i < 3 ? 1000 : undefined,
      damage: i >= 3 && i < 9 ? 1000 : undefined,
      support: i >= 9 ? 1000 : undefined,
    }));
    start(0);
    panel.store.replacePlayers(PUBLIC_ID, strict);
    panel.publicList.changed(PUBLIC_ID);
    await pass(300);
    const [{ payload }] = await press((i) =>
      panel.commands.balance.handleBalanceButton(i),
    );
    assert.match(textOf(payload), /Only one line-up makes \*\*3\*\* teams/);
  });
});
