import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { BalanceListSessionStore } from '../../src/modules/balancer/balance-list-session.store';
import { EditBalanceListCommand } from '../../src/modules/balancer/commands/edit-balance-list.command';
import { IssueReportCommand } from '../../src/modules/balancer/commands/issue-report.command';
import { PublicBalancerCommand } from '../../src/modules/balancer/commands/public-balancer.command';
import { ManagerAccessService } from '../../src/modules/balancer/manager-access.service';
import type { BalancerPlayerInput } from '../../src/modules/balancer/dto/balancer-input.schema';

const PUBLIC_ID = 'public-message';
const PANEL_ID = 'panel-message';

const player = (
  discordId: string,
  ratings: Partial<BalancerPlayerInput> = { tank: 1000 },
): BalancerPlayerInput => ({
  discordId,
  username: `name-${discordId}`,
  ...ratings,
});

/** Records what a handler sends and plays the user's next step from it. */
function fakeInteraction(messageId: string, extra: object = {}) {
  const sent: { update?: any; reply?: any; modal?: any } = {};
  const interaction: any = {
    message: { id: messageId },
    user: { id: 'manager', username: 'manager' },
    channel: { messages: { edit: () => Promise.resolve() } },
    isStringSelectMenu: () => true,
    isFromMessage: () => true,
    update: (payload: any) => Promise.resolve(void (sent.update = payload)),
    reply: (payload: any) => Promise.resolve(void (sent.reply = payload)),
    showModal: (modal: any) =>
      Promise.resolve(void (sent.modal = modal.toJSON())),
    ...extra,
  };
  return { interaction, sent };
}

const modalValues = (modal: any): Record<string, string> =>
  Object.fromEntries(
    modal.components.map((row: any) => [
      row.components[0].custom_id,
      row.components[0].value ?? '',
    ]),
  );

const fieldsOf = (values: Record<string, string>) => ({
  getTextInputValue: (id: string) => values[id],
});

describe('editing players from the manager panel', () => {
  let store: BalanceListSessionStore;
  let edit: EditBalanceListCommand;
  let join: PublicBalancerCommand;

  const start = (players: BalancerPlayerInput[]) => {
    store.set(PUBLIC_ID, players, 'manager');
    store.linkMessage(PANEL_ID, PUBLIC_ID);
  };
  const ids = () => store.get(PUBLIC_ID)!.map((p) => p.discordId);
  const leave = (discordId: string) =>
    join.handleLeaveButton(
      fakeInteraction(PUBLIC_ID, { user: { id: discordId } }).interaction,
    );

  const openList = async () => {
    const { interaction, sent } = fakeInteraction(PANEL_ID);
    await edit.handleEditListButton(interaction);
    return sent.update.components[0].toJSON().components[0].options;
  };
  const select = async (options: any[], discordId: string) => {
    const { value } = options.find((o) => o.label === `name-${discordId}`);
    const { interaction, sent } = fakeInteraction(PANEL_ID, {
      values: [value],
    });
    await edit.handleEditListSelect(interaction);
    return sent;
  };
  const openCard = async (discordId: string) => {
    const sent = await select(await openList(), discordId);
    const [editButton, removeButton] =
      sent.update.components[0].toJSON().components;
    return {
      editId: editButton.custom_id as string,
      removeId: removeButton.custom_id as string,
    };
  };
  const openEditModal = async (customId: string) => {
    const { interaction, sent } = fakeInteraction(PANEL_ID, { customId });
    await edit.handleEditPlayerButton(interaction);
    return sent;
  };
  const submitEditModal = async (modal: any, changes = {}) => {
    const { interaction, sent } = fakeInteraction(PANEL_ID, {
      customId: modal.custom_id,
      fields: fieldsOf({ ...modalValues(modal), ...changes }),
    });
    await edit.handleEditPlayerModalSubmit(interaction);
    return sent;
  };

  beforeEach(() => {
    store = new BalanceListSessionStore();
    const access = new ManagerAccessService(store);
    edit = new EditBalanceListCommand(store, access, new IssueReportCommand());
    join = new PublicBalancerCommand(store, access, new IssueReportCommand());
  });

  it('removes the selected player after an earlier one left', async () => {
    start(['a', 'b', 'c', 'd'].map((id) => player(id)));
    const { removeId } = await openCard('c');
    await leave('a');

    const { interaction } = fakeInteraction(PANEL_ID, { customId: removeId });
    await edit.handleRemovePlayerButton(interaction);

    assert.deepEqual(ids(), ['b', 'd']);
  });

  it('removes nobody when the selected player has already left', async () => {
    start(['a', 'b', 'c'].map((id) => player(id)));
    const { removeId } = await openCard('b');
    await leave('b');

    const { interaction, sent } = fakeInteraction(PANEL_ID, {
      customId: removeId,
    });
    await edit.handleRemovePlayerButton(interaction);

    assert.deepEqual(ids(), ['a', 'c']);
    assert.match(sent.reply.content, /Player not found/);
  });

  it('selects the player shown in an outdated menu', async () => {
    start(['a', 'b', 'c'].map((id) => player(id)));
    const options = await openList();
    await leave('a');

    const sent = await select(options, 'b');

    assert.equal(sent.update.embeds[0].toJSON().title, 'name-b');
  });

  it('applies an open edit form to the player it was opened for', async () => {
    start(['a', 'b', 'c'].map((id) => player(id)));
    const { modal } = await openEditModal((await openCard('b')).editId);
    await leave('a');

    await submitEditModal(modal, { tank: '2000' });

    assert.deepEqual(
      store.get(PUBLIC_ID)!.map((p) => [p.discordId, p.tank]),
      [
        ['b', 2000],
        ['c', 1000],
      ],
    );
  });

  it('supports ids that contain the custom id separator', async () => {
    start([player('team:1%'), player('b')]);
    const { removeId } = await openCard('team:1%');

    const prefix = removeId.slice(0, removeId.lastIndexOf(':'));
    assert.equal(prefix, 'balancer:remove-player-button');

    const { interaction } = fakeInteraction(PANEL_ID, { customId: removeId });
    await edit.handleRemovePlayerButton(interaction);
    assert.deepEqual(ids(), ['b']);
  });

  const ratings = { tank: 3100, damage: 9500, support: 900 };

  it('keeps ratings when the manager form is saved unchanged', async () => {
    start([player('a', ratings)]);
    const { modal } = await openEditModal((await openCard('a')).editId);
    await submitEditModal(modal);

    assert.deepEqual(store.get(PUBLIC_ID), [player('a', ratings)]);
  });

  it('keeps ratings when the join form is saved unchanged', async () => {
    start([player('a', ratings)]);
    const user = { id: 'a', username: 'name-a' };
    const opened = fakeInteraction(PUBLIC_ID, { user });
    await join.handleJoinButton(opened.interaction);

    const { interaction } = fakeInteraction(PUBLIC_ID, {
      user,
      fields: fieldsOf(modalValues(opened.sent.modal)),
    });
    await join.handleJoinModalSubmit(interaction);

    assert.deepEqual(store.get(PUBLIC_ID), [player('a', ratings)]);
  });

  it('prefills exact ranks by name and other ratings by number', async () => {
    start([player('a', ratings)]);
    const { modal } = await openEditModal((await openCard('a')).editId);

    assert.deepEqual(modalValues(modal), {
      tank: '3100',
      damage: '9500',
      support: 'Gold 5',
    });
  });
});
