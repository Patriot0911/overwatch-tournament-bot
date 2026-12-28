import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { PermissionFlagsBits, PermissionsBitField } from 'discord.js';
import type { BalanceListSessionStore } from '../../src/modules/balancer/balance-list-session.store';
import { createPanel } from './helpers/panel';

const PUBLIC_ID = 'public';
const PANEL_ID = 'panel';

/** Every handler reachable from an open panel. Keep in sync with interaction-map.md. */
const PANEL_HANDLERS = {
  edit: [
    'handleEditListButton',
    'handleEditListPageButton',
    'handleEditListSelect',
    'handleEditPlayerButton',
    'handleEditPlayerModalSubmit',
    'handleRemovePlayerButton',
    'handleBackButton',
  ],
  settings: [
    'handleSettingsButton',
    'handleRankDisplayButton',
    'handleCompositionButton',
    'handleCompositionSubmit',
  ],
  setup: ['handleAddPlayerButton', 'handleAddPlayerModalSubmit'],
  balance: [
    'handleBalanceButton',
    'handleBalanceSelect',
    'handleTeamCountSelect',
    'handleReroll',
    'handleConfirmTeams',
    'handleUndoConfirm',
    'handleTeamsMap',
  ],
  dev: [
    'handleDevButton',
    'handleSetOwnerButton',
    'handleSetOwnerSelect',
    'handleRespawn',
    'handleCopyJson',
    'handleApplyJsonButton',
    'handleApplyJsonSubmit',
    'handleEndSessionButton',
    'handleEndSessionConfirm',
  ],
};

function fakeInteraction(userId: string, extra: object = {}): any {
  const calls: { method: string; payload: any }[] = [];
  const record = (method: string) => (payload: any) => {
    calls.push({ method, payload });
    return Promise.resolve();
  };
  return {
    calls,
    message: { id: PANEL_ID },
    user: { id: userId, username: userId },
    memberPermissions: new PermissionsBitField(),
    customId: 'balancer:any:greedy',
    values: ['greedy'],
    users: { first: () => ({ id: 'new-owner', bot: false }) },
    fields: { getTextInputValue: () => '[]' },
    channel: {
      messages: { edit: record('publicEdit') },
      isSendable: () => true,
      send: record('send'),
    },
    isStringSelectMenu: () => true,
    isUserSelectMenu: () => true,
    isFromMessage: () => true,
    update: record('update'),
    reply: record('reply'),
    followUp: record('followUp'),
    deferUpdate: record('deferUpdate'),
    editReply: record('editReply'),
    showModal: record('showModal'),
    ...extra,
  };
}

describe('manager panel access', () => {
  let store: BalanceListSessionStore;
  let panel: ReturnType<typeof createPanel>;
  let commands: Record<keyof typeof PANEL_HANDLERS, any>;

  beforeEach(() => {
    panel = createPanel();
    ({ store, commands } = panel);
    store.set(
      PUBLIC_ID,
      [{ discordId: '1', username: 'one', tank: 100 }],
      'owner',
    );
    store.linkMessage(PANEL_ID, PUBLIC_ID);
  });

  for (const [group, methods] of Object.entries(PANEL_HANDLERS)) {
    for (const method of methods) {
      it(`${method} refuses a former owner`, async () => {
        const interaction = fakeInteraction('former-owner');
        const before = JSON.stringify(store.get(PUBLIC_ID));

        await commands[group as keyof typeof PANEL_HANDLERS][method](
          interaction,
        );

        assert.deepEqual(
          interaction.calls.map((call: any) => call.method),
          ['reply'],
        );
        assert.match(interaction.calls[0].payload.content, /Only admin/);
        assert.equal(JSON.stringify(store.get(PUBLIC_ID)), before);
        assert.equal(store.getOwner(PUBLIC_ID), 'owner');
      });

      it(`${method} reports an ended session`, async () => {
        store.remove(PUBLIC_ID);
        const interaction = fakeInteraction('owner');

        await commands[group as keyof typeof PANEL_HANDLERS][method](
          interaction,
        );

        assert.equal(interaction.calls.length, 1);
        assert.match(interaction.calls[0].payload.content, /Session expired/);
      });
    }
  }

  it('closes the panel of an owner who hands the balancer over', async () => {
    const interaction = fakeInteraction('owner');
    await commands.dev.handleSetOwnerSelect(interaction);

    assert.equal(store.getOwner(PUBLIC_ID), 'new-owner');
    assert.deepEqual(interaction.calls[0].payload.components, []);
  });

  it('keeps the panel of an administrator who assigns an owner', async () => {
    const interaction = fakeInteraction('admin', {
      memberPermissions: new PermissionsBitField(
        PermissionFlagsBits.Administrator,
      ),
    });
    await commands.dev.handleSetOwnerSelect(interaction);

    assert.equal(store.getOwner(PUBLIC_ID), 'new-owner');
    assert.equal(interaction.calls[0].payload.components.length, 2);
  });

  it('opens the panel only for the owner and administrators', async () => {
    const join = panel.commands.join;
    const open = async (userId: string) => {
      const interaction = fakeInteraction(userId, {
        message: { id: PUBLIC_ID },
        fetchReply: () => Promise.resolve({ id: `panel-${userId}` }),
      });
      await join.handleCallManagerButton(interaction);
      return interaction.calls[0].payload;
    };

    assert.ok((await open('owner')).components);
    assert.match((await open('stranger')).content, /Only admin/);
  });

  it('switches the rank display for the panel and the public message', async () => {
    const interaction = fakeInteraction('owner', {
      customId: 'balancer:rank-display-button:name',
    });
    await commands.settings.handleRankDisplayButton(interaction);

    const description = (message: any) =>
      message.embeds[0].toJSON().description as string;
    assert.match(
      description(interaction.calls[0].payload),
      /shown as \*\*names/,
    );
    assert.match(description(panel.publicList.render(PUBLIC_ID)), /one +B4/);

    store.moveSession(PUBLIC_ID, 'respawned');
    assert.equal(store.getSettings(PANEL_ID).rankDisplay, 'name');
  });

  it('lets anyone page through the full list, also after a respawn', async () => {
    const players = Array.from({ length: 120 }, (_, i) => ({
      discordId: `${i}`,
      username: `player-${i + 1}`,
      tank: 100,
    }));
    store.replacePlayers(PUBLIC_ID, players);
    const list = panel.commands.join;
    const open = fakeInteraction('stranger', {
      message: { id: PUBLIC_ID },
      fetchReply: () => Promise.resolve({ id: 'full-list' }),
    });
    await list.handleFullListButton(open);
    assert.equal(open.calls[0].payload.ephemeral, true);

    store.moveSession(PUBLIC_ID, 'respawned');
    const last = fakeInteraction('stranger', {
      message: { id: 'full-list' },
      customId: 'balancer:full-list-page:2',
    });
    await list.handleFullListPage(last);
    const text = last.calls[0].payload.embeds[0].toJSON().description;
    assert.match(text, /101 player-101/);
    assert.match(text, /120 player-120/);
  });

  it('falls back to the last page when the list has shrunk', async () => {
    const interaction = fakeInteraction('owner', {
      customId: 'balancer:edit-list-page:3',
    });
    await commands.edit.handleEditListPageButton(interaction);

    const [select] =
      interaction.calls[0].payload.components[0].toJSON().components;
    assert.equal(select.options.length, 1);
  });
});
