import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { PermissionFlagsBits, PermissionsBitField } from 'discord.js';
import {
  MAP_CATALOG,
  MAP_MODES,
  modeOf,
  standardMaps,
} from '../../src/modules/maps/map-catalog';
import { MapPool } from '../../src/modules/maps/map-pool';
import { MapRandomizerService } from '../../src/modules/maps/map-randomizer.service';
import { MapsCommand } from '../../src/modules/maps/maps.command';

describe('map catalog', () => {
  it('has unique names that fit into a select menu', () => {
    const maps = MAP_MODES.flatMap((mode) => MAP_CATALOG[mode].maps);
    assert.equal(new Set(maps).size, maps.length);
    assert.equal(standardMaps().length, 31);
    for (const mode of MAP_MODES) {
      assert.ok(MAP_CATALOG[mode].maps.length <= 25);
    }
  });
});

describe('map pool', () => {
  it('draws every map once before any repeats', () => {
    for (let run = 0; run < 50; run++) {
      const pool = new MapPool();
      const draw = () => Array.from({ length: 31 }, () => pool.draw());
      assert.deepEqual(draw().sort(), standardMaps().sort());
      const last = pool.current;
      const second = draw();
      assert.notEqual(second[0], last);
      assert.equal(new Set(second).size, 31);
    }
  });

  it('does not repeat a mode while there is another one', () => {
    const pool = new MapPool();
    for (let run = 0; run < 200; run++) {
      const before = pool.current && modeOf(pool.current);
      const map = pool.draw();
      assert.notEqual(modeOf(map), before);
      if (run % 12 === 11) break;
    }
  });

  it('gives small modes the same chance as large ones', () => {
    const counts = new Map<string, number>();
    for (let i = 0; i < 5_000; i++) {
      const mode = modeOf(new MapPool().draw());
      counts.set(mode, (counts.get(mode) ?? 0) + 1);
    }
    assert.equal(counts.size, 5);
    for (const count of counts.values()) {
      assert.ok(count > 800 && count < 1_200, `${count}`);
    }
  });

  it('works with a single map and with one mode', () => {
    const pool = new MapPool();
    pool.setModes(['flashpoint']);
    assert.ok(pool.setMaps('flashpoint', ['Aatlis']));
    assert.deepEqual([pool.draw(), pool.draw()], ['Aatlis', 'Aatlis']);
    assert.equal(pool.setMaps('flashpoint', []), false);
    assert.equal(pool.size, 1);
  });

  it('keeps single map choices when other modes change', () => {
    const pool = new MapPool();
    pool.setMaps('hybrid', ["King's Row"]);
    pool.setModes(['hybrid', 'clash']);
    assert.deepEqual(pool.enabledIn('hybrid'), ["King's Row"]);
    assert.equal(pool.enabledIn('clash').length, 2);
    assert.equal(pool.size, 3);

    pool.reset();
    assert.equal(pool.size, 31);
  });
});

describe('/setup-maps', () => {
  let service: MapRandomizerService;
  let command: MapsCommand;
  let edits: any[];

  const run = async (method: keyof MapsCommand, extra: object = {}) => {
    const calls: { method: string; payload: any }[] = [];
    const record = (name: string) => (payload: any) =>
      Promise.resolve(void calls.push({ method: name, payload }));
    await (command[method] as (i: any) => Promise<void>).call(command, {
      channelId: 'channel',
      user: { id: 'owner' },
      memberPermissions: new PermissionsBitField(),
      customId: 'maps:any:',
      values: [],
      reply: record('reply'),
      update: record('update'),
      fetchReply: () =>
        Promise.resolve({
          edit: (payload: any) => Promise.resolve(void edits.push(payload)),
        }),
      ...extra,
    });
    return calls;
  };
  const textOf = (message: any): string =>
    message.embeds[0].toJSON().description;
  const menusOf = (message: any): any[] =>
    message.components.map((row: any) => row.toJSON().components[0]);

  beforeEach(async () => {
    service = new MapRandomizerService();
    command = new MapsCommand(service);
    edits = [];
    await run('handle');
  });

  const titleOf = (message: any): string => message.embeds[0].toJSON().title;

  it('posts a drawn map as a message of its own', async () => {
    const [{ method, payload }] = await run('handleRandomMap');
    const { current } = service.poolOf('channel');
    assert.equal(method, 'reply');
    assert.ok(!payload.ephemeral);
    assert.equal(titleOf(payload), `🗺️ ${current}`);
    assert.match(textOf(edits.at(-1)), new RegExp(`Last drawn: ${current}$`));
  });

  it('/random-map needs no setup and uses the maps of its channel', async () => {
    await run('handleModesSelect', { values: ['clash'] });
    const anyone = { user: { id: 'anyone' } };

    const [here] = await run('handleRandomMapCommand', anyone);
    assert.match(textOf(here.payload), /Clash/);

    const [elsewhere] = await run('handleRandomMapCommand', {
      ...anyone,
      channelId: 'other',
    });
    assert.equal(elsewhere.method, 'reply');
    assert.equal(service.poolOf('other').size, 31);
    assert.equal(service.isOpen('other'), false);
  });

  it('lets only the person who drew a map and managers replace it', async () => {
    await run('handleRandomMapCommand');
    const first = service.poolOf('channel').current;
    const message = { interactionMetadata: { user: { id: 'player' } } };

    const [refused] = await run('handleAnotherMap', {
      message,
      user: { id: 'stranger' },
    });
    assert.match(refused.payload.content, /Only the person who drew/);
    assert.equal(service.poolOf('channel').current, first);

    for (const id of ['player', 'owner']) {
      const [{ method, payload }] = await run('handleAnotherMap', {
        message,
        user: { id },
      });
      assert.equal(method, 'update');
      assert.equal(titleOf(payload), `🗺️ ${service.poolOf('channel').current}`);
    }
  });

  it('filters by type, then by single maps, and updates both messages', async () => {
    const [{ payload: panel }] = await run('handleFilterButton');
    assert.equal(panel.ephemeral, true);
    assert.equal(
      menusOf(panel)[0].options.filter((o: any) => o.default).length,
      5,
    );

    await run('handleModesSelect', { values: ['control', 'push'] });
    assert.match(titleOf(edits.at(-1)), /channel · 11$/);

    const [{ payload: details }] = await run('handleModeDetailsSelect', {
      values: ['push'],
    });
    const list = menusOf(details)[2];
    assert.equal(list.custom_id, 'maps:list-select:push');
    assert.equal(list.options.length, 4);

    const [{ payload: result }] = await run('handleMapListSelect', {
      customId: list.custom_id,
      values: ['Colosseo'],
    });
    assert.match(textOf(result), /Push: Colosseo\n/);
    assert.match(textOf(edits.at(-1)), /Control: all 7\n.*Push: Colosseo/);
  });

  it('refuses an empty pool', async () => {
    await run('handleModesSelect', { values: ['push'] });
    const [{ method, payload }] = await run('handleMapListSelect', {
      customId: 'maps:list-select:push',
    });
    assert.equal(method, 'reply');
    assert.match(payload.content, /At least one map/);
    assert.equal(service.poolOf('channel').size, 4);
  });

  const HANDLERS = [
    'handleRandomMap',
    'handleFilterButton',
    'handleModesSelect',
    'handleModeDetailsSelect',
    'handleMapListSelect',
    'handleReset',
    'handleClose',
  ] as const;
  for (const handler of HANDLERS) {
    it(`${handler} is only for the owner and administrators`, async () => {
      const stranger = { user: { id: 'stranger' }, values: ['push'] };
      const [refused] = await run(handler, stranger);
      assert.match(refused.payload.content, /Only administrators/);
      assert.equal(service.poolOf('channel').size, 31);

      const [allowed] = await run(handler, {
        ...stranger,
        customId: 'maps:any:push',
        memberPermissions: new PermissionsBitField(
          PermissionFlagsBits.Administrator,
        ),
      });
      assert.doesNotMatch(allowed.payload.content ?? '', /Only admin/);

      const [expired] = await run(handler, { channelId: 'other' });
      assert.match(expired.payload.content, /no longer active/);
    });
  }

  it('moves to a new message and keeps the chosen maps', async () => {
    await run('handleModesSelect', { values: ['push'] });
    await run('handle');
    assert.match(textOf(edits.at(-1)), /set up again/);
    assert.deepEqual(edits.at(-1).components, []);
    assert.equal(service.poolOf('channel').size, 4);
  });
});
