import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { ZodTypeAny } from 'zod';
import {
  en,
  inPublicLocale,
  resolveLocale,
  runWithLocale,
  setPublicLocale,
  t,
  uk,
} from '../../src/i18n';
import {
  ALGORITHM_NAMES,
  DEFAULT_COMPOSITION,
} from '../../src/modules/balancer/balancer.constants';
import { BalancerService } from '../../src/modules/balancer/balancer.service';
import { BalancerWorkerService } from '../../src/modules/balancer/balancer-worker.service';
import balanceTeamsMeta from '../../src/modules/balancer/commands/balance-teams.meta';
import setupBalanceListMeta from '../../src/modules/balancer/commands/setup-balance-list.meta';
import { InvalidBalancerInputError } from '../../src/modules/balancer/core/errors';
import {
  balancerListSchema,
  zodIssueLines,
} from '../../src/modules/balancer/dto/balancer-input.schema';
import { balancerOptionsSchema } from '../../src/modules/balancer/dto/balancer-options.schema';
import { compositionFormSchema } from '../../src/modules/balancer/dto/composition-form.schema';
import { DEFAULT_SESSION_SETTINGS } from '../../src/modules/balancer/session-settings';
import {
  buildClosedMessage,
  buildEditListComponents,
  buildFullListMessage,
  buildManagerMessage,
  buildPlayerActionsRow,
  buildPlayerSummaryEmbed,
  buildPublicMessage,
} from '../../src/modules/balancer/views/balance-list.view';
import {
  buildBalanceChooserMessage,
  buildBalanceResultEmbed,
  buildBalanceResultRow,
  buildCancelledTeamsMessage,
  buildTeamsMessages,
} from '../../src/modules/balancer/views/balance-teams.view';
import {
  buildDevPanelEmbed,
  buildDevPanelRows,
  buildEndSessionConfirmEmbed,
  buildEndSessionConfirmRow,
  buildMovedEmbed,
  buildSetOwnerComponents,
  buildSetOwnerEmbed,
} from '../../src/modules/balancer/views/dev-actions.view';
import {
  buildCompositionModal,
  buildSettingsMessage,
} from '../../src/modules/balancer/views/settings.view';
import pingMeta from '../../src/modules/discord/commands/ping.meta';
import { MapPool } from '../../src/modules/maps/map-pool';
import { randomMapMeta, setupMapsMeta } from '../../src/modules/maps/maps.meta';
import {
  buildClosedRandomizerMessage,
  buildDrawnMapMessage,
  buildMapFilterMessage,
  buildRandomizerMessage,
} from '../../src/modules/maps/maps.view';

const service = new BalancerService();
const players = Array.from({ length: 12 }, (_, i) => ({
  discordId: String(i + 1),
  username: `player${i + 1}`,
  tank: 1000 + i,
  damage: 1000 + i * 2,
  support: 1000 + i * 3,
}));
const analysis = {
  status: 'ready' as const,
  analysis: service.analyzePool(players, DEFAULT_COMPOSITION),
};
const priorities = { '1': 2 };

const publicScreens = {
  list: () =>
    buildPublicMessage(players, DEFAULT_SESSION_SETTINGS, {
      analysis,
      priorities,
    }),
  emptyList: () => buildPublicMessage([], DEFAULT_SESSION_SETTINGS),
  closedList: () => buildClosedMessage(players, DEFAULT_SESSION_SETTINGS),
  movedList: () => buildMovedEmbed('https://discord.com/channels/1/2/3'),
  teams: () => buildTeamsMessages(service.balanceTeams(players), 'number'),
  cancelledTeams: () => buildCancelledTeamsMessage(),
  drawnMap: () => buildDrawnMapMessage('Busan'),
  randomizer: () => buildRandomizerMessage(new MapPool()),
  closedRandomizer: () => buildClosedRandomizerMessage('closed'),
};

const privateScreens = {
  manager: () => buildManagerMessage(players, DEFAULT_SESSION_SETTINGS),
  fullList: () => buildFullListMessage(players, DEFAULT_SESSION_SETTINGS, 0),
  editList: () => buildEditListComponents(players, 0, 'name'),
  player: () => [
    buildPlayerSummaryEmbed(players[0]),
    buildPlayerActionsRow(players[0]),
  ],
  chooser: () =>
    buildBalanceChooserMessage({
      state: analysis,
      players,
      settings: { ...DEFAULT_SESSION_SETTINGS, teamCount: 2 },
      priorities,
      algorithms: service.listAlgorithms(),
      canUndoGame: true,
    }),
  result: () => {
    const choice = {
      algorithm: 'simulated-annealing',
      mode: 'varied',
    } as const;
    return [
      buildBalanceResultEmbed(
        service.balanceTeams(players, { variety: {} }),
        choice,
        'number',
      ),
      buildBalanceResultRow(choice),
      buildBalanceResultRow(choice, { confirmed: true }),
    ];
  },
  settings: () => buildSettingsMessage(DEFAULT_SESSION_SETTINGS),
  compositionForm: () =>
    buildCompositionModal(DEFAULT_SESSION_SETTINGS, 'settings'),
  dev: () => [buildDevPanelEmbed(12, '1'), buildDevPanelRows()],
  owner: () => [buildSetOwnerEmbed('1'), buildSetOwnerComponents()],
  endSession: () => [
    buildEndSessionConfirmEmbed(12),
    buildEndSessionConfirmRow(),
  ],
  mapFilter: () => buildMapFilterMessage(new MapPool(), 'clash'),
};

/** Serialising also makes discord.js check the lengths of all texts. */
const render = (locale: 'uk' | 'en', build: () => unknown): string =>
  JSON.stringify(runWithLocale(locale, build));

describe('localization', () => {
  before(() => setPublicLocale('uk'));
  after(() => setPublicLocale('en'));

  it('picks the language of the Discord client', () => {
    assert.equal(resolveLocale('uk'), 'uk');
    assert.equal(resolveLocale('en-US'), 'en');
    assert.equal(resolveLocale('en-GB'), 'en');
    assert.equal(resolveLocale('pl'), 'uk');
  });

  it('keeps the language of each handler while others run', async () => {
    const labelLater = async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return t().buttons.back;
    };
    assert.deepEqual(
      await Promise.all([
        runWithLocale('en', labelLater),
        runWithLocale('uk', labelLater),
      ]),
      [en.buttons.back, uk.buttons.back],
    );
    assert.equal(
      runWithLocale('en', () => inPublicLocale(() => t().buttons.back)),
      uk.buttons.back,
    );
  });

  for (const [name, build] of Object.entries(publicScreens)) {
    it(`shows "${name}" in the public language to everyone`, () => {
      const text = render('en', build);
      assert.equal(text, render('uk', build));
      assert.match(text, /[а-яіїєґ]/i);
    });
  }

  for (const [name, build] of Object.entries(privateScreens)) {
    it(`shows "${name}" in the language of its reader`, () => {
      assert.match(render('uk', build), /[а-яіїєґ]/i);
      assert.doesNotMatch(render('en', build), /[а-яіїєґ]/i);
    });
  }

  it('declines Ukrainian nouns', () => {
    const summary = (count: number) => uk.list.summary(count, '');
    assert.match(summary(1), /\*\*1\*\* гравець /);
    assert.match(summary(3), /\*\*3\*\* гравці /);
    assert.match(summary(11), /\*\*11\*\* гравців /);
    assert.match(summary(22), /\*\*22\*\* гравці /);
  });

  for (const [locale, messages] of Object.entries({ en, uk })) {
    it(`fits Discord limits (${locale})`, () => {
      const { editRanksTitle, playersPerTeam, ...forms } = messages.forms;
      const formTexts = [
        ...Object.values(forms),
        ...Object.values(playersPerTeam),
      ];
      for (const text of formTexts) assert.ok(text.length <= 45, text);
      assert.ok(editRanksTitle('').length < 20);
      for (const text of Object.values(messages.commands)) {
        assert.ok(text.length <= 100, text);
      }
    });
  }

  it('keeps Ukrainian algorithm descriptions whole in the menu', () => {
    for (const name of ALGORITHM_NAMES) {
      const { description } = uk.algorithms[name];
      assert.ok(description.length <= 100, description);
    }
  });

  it('translates every slash command', () => {
    for (const command of [
      pingMeta(),
      setupBalanceListMeta(),
      balanceTeamsMeta(),
      setupMapsMeta(),
      randomMapMeta(),
    ]) {
      for (const item of [command, ...(command.options ?? [])]) {
        assert.match(item.description_localizations?.uk ?? '', /[а-яіїєґ]/i);
      }
    }
  });

  it('translates validation problems', () => {
    const check = (schema: ZodTypeAny, value: unknown): string =>
      runWithLocale('uk', () =>
        zodIssueLines(schema.safeParse(value).error!).join('\n'),
      );
    const player = { discordId: '1', username: 'a', tank: 1000 };

    assert.match(
      check(balancerListSchema, [{ ...player, tank: 'Wood 1' }]),
      /^0\.tank: Некоректний ранг/,
    );
    assert.match(check(balancerListSchema, [player, player]), /унікальними/);
    assert.match(
      check(balancerListSchema, [{ tank: 1 }]),
      /^0\.discordId: Обов'язкове поле/,
    );
    assert.match(check(balancerListSchema, {}), /Очікується масив, отримано/);
    assert.match(check(balancerOptionsSchema, { teams: 1 }), /Невідомі ключі/);
    assert.match(
      check(balancerOptionsSchema, { teamCount: 1 }),
      /щонайменше 2/,
    );
    assert.match(
      check(compositionFormSchema, { tank: 'x', damage: '1', support: '1' }),
      /^tank: має бути цілим числом від 0 до 10$/,
    );
  });

  it('translates balancing errors that come from a worker thread', async () => {
    const worker = new BalancerWorkerService();
    await assert.rejects(
      worker.balance(players.slice(0, 4), {}),
      (error: unknown) => {
        assert.ok(error instanceof InvalidBalancerInputError);
        assert.match(error.message, /^Not enough players/);
        assert.match(uk.balancerIssue(error.issue), /щонайменше 10, є 4$/);
        return true;
      },
    );
    worker.onModuleDestroy();
  });
});
