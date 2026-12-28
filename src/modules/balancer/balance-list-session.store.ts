import { Injectable } from '@nestjs/common';
import type { Message } from 'discord.js';
import { ROLES } from './balancer.constants';
import type { BalancerPlayerInput } from './dto/balancer-input.schema';
import type { BalancedTeams } from './interfaces/balanced-teams.interface';
import {
  DEFAULT_SESSION_SETTINGS,
  type SessionSettings,
} from './session-settings';

/** A confirmed game, kept so that it can be undone. */
export interface ConfirmedGame {
  /** The panel it was confirmed in. */
  panelMessageId: string;
  result: BalancedTeams;
  /** The public messages that show the teams. */
  posts: Pick<Message, 'edit'>[];
  /** Drawn for the game when the channel has a map randomizer. */
  map?: string;
}

interface Session {
  players: BalancerPlayerInput[];
  ownerId: string;
  settings: SessionSettings;
  /** Games in a row each player has sat out, by Discord id; missing means 0. */
  priorities: Map<string, number>;
  /** The unconfirmed result shown in each panel, by the panel's message id. */
  proposals: Map<string, BalancedTeams>;
  lastGame?: ConfirmedGame & { prioritiesBefore: Map<string, number> };
}

/**
 * Lists are keyed by the id of the public balancer message. Ephemeral messages
 * opened from it are linked to it, so every method accepts either message id.
 */
@Injectable()
export class BalanceListSessionStore {
  private readonly sessions = new Map<string, Session>();
  private readonly linkedMessages = new Map<string, string>();

  resolve(messageId: string): string {
    return this.linkedMessages.get(messageId) ?? messageId;
  }

  /** `messageId` may itself be a linked message. */
  linkMessage(linkedMessageId: string, messageId: string): void {
    this.linkedMessages.set(linkedMessageId, this.resolve(messageId));
  }

  getSettings(messageId: string): SessionSettings {
    return this.find(messageId)?.settings ?? DEFAULT_SESSION_SETTINGS;
  }

  updateSettings(
    messageId: string,
    changes: Partial<SessionSettings>,
  ): SessionSettings {
    const updated = { ...this.getSettings(messageId), ...changes };
    const session = this.find(messageId);
    if (session) session.settings = updated;
    return updated;
  }

  get(messageId: string): BalancerPlayerInput[] | undefined {
    return this.find(messageId)?.players;
  }

  /** `ownerId` is the Discord id of the user who set the balancer up. */
  set(
    sessionId: string,
    players: BalancerPlayerInput[],
    ownerId: string,
  ): void {
    this.sessions.set(sessionId, {
      players,
      ownerId,
      settings: DEFAULT_SESSION_SETTINGS,
      priorities: new Map(),
      proposals: new Map(),
    });
  }

  isOwner(messageId: string, userId: string): boolean {
    return this.getOwner(messageId) === userId;
  }

  getOwner(messageId: string): string | undefined {
    return this.find(messageId)?.ownerId;
  }

  /** False when the session no longer exists. */
  setOwner(messageId: string, ownerId: string): boolean {
    const session = this.find(messageId);
    if (!session) return false;

    session.ownerId = ownerId;
    return true;
  }

  /**
   * Re-keys a session to another public message (when the balancer is posted
   * again), keeping everything it holds and every linked message.
   * False when the session no longer exists.
   */
  moveSession(messageId: string, newSessionId: string): boolean {
    const sessionId = this.resolve(messageId);
    const session = this.sessions.get(sessionId);
    if (!session) return false;

    this.sessions.delete(sessionId);
    this.sessions.set(newSessionId, session);

    for (const [linkedMessageId, linkedId] of this.linkedMessages) {
      if (linkedId === sessionId) {
        this.linkedMessages.set(linkedMessageId, newSessionId);
      }
    }
    return true;
  }

  /** Replaces the whole list; undefined when the session no longer exists. */
  replacePlayers(
    messageId: string,
    players: BalancerPlayerInput[],
  ): BalancerPlayerInput[] | undefined {
    const session = this.find(messageId);
    if (!session) return undefined;

    session.players = players;
    for (const discordId of session.priorities.keys()) {
      if (this.indexOf(players, discordId) === -1) {
        session.priorities.delete(discordId);
      }
    }
    return players;
  }

  /** Ends the session: forgets everything about it. */
  remove(messageId: string): BalancerPlayerInput[] | undefined {
    const sessionId = this.resolve(messageId);
    const session = this.sessions.get(sessionId);
    if (!session) return undefined;

    this.sessions.delete(sessionId);
    for (const [linkedMessageId, linkedId] of this.linkedMessages) {
      if (linkedId === sessionId) this.linkedMessages.delete(linkedMessageId);
    }
    return session.players;
  }

  getPlayer(
    messageId: string,
    discordId: string,
  ): BalancerPlayerInput | undefined {
    return this.get(messageId)?.find(
      (player) => player.discordId === discordId,
    );
  }

  addPlayer(
    messageId: string,
    player: BalancerPlayerInput,
  ): BalancerPlayerInput[] | undefined {
    const players = this.get(messageId);
    if (!players) return undefined;

    players.push(player);
    return players;
  }

  /** Replaces the player with the same Discord id, keeping their position. */
  updatePlayer(
    messageId: string,
    player: BalancerPlayerInput,
  ): BalancerPlayerInput[] | undefined {
    const players = this.get(messageId);
    const index = this.indexOf(players, player.discordId);
    if (!players || index === -1) return undefined;

    players[index] = player;
    return players;
  }

  /** Also drops the player's priority. */
  removePlayer(
    messageId: string,
    discordId: string,
  ): BalancerPlayerInput[] | undefined {
    const session = this.find(messageId);
    const index = this.indexOf(session?.players, discordId);
    if (!session || index === -1) return undefined;

    session.players.splice(index, 1);
    session.priorities.delete(discordId);
    return session.players;
  }

  /** By Discord id, only players with a priority above 0. */
  getPriorities(messageId: string): Record<string, number> {
    return Object.fromEntries(this.find(messageId)?.priorities ?? []);
  }

  /** Remembers the result shown in a panel, replacing its previous one. */
  setProposal(panelMessageId: string, result: BalancedTeams): void {
    this.find(panelMessageId)?.proposals.set(panelMessageId, result);
  }

  /** Undefined when the panel shows nothing that can still be confirmed. */
  getProposal(panelMessageId: string): BalancedTeams | undefined {
    return this.find(panelMessageId)?.proposals.get(panelMessageId);
  }

  /**
   * Counts the teams as a played game: players on the bench gain one priority
   * point, the ones who play start from 0 again. A benched player without any
   * role of the composition could not have played and gains nothing. Every
   * unconfirmed result of the session becomes outdated.
   */
  recordGame(game: ConfirmedGame): void {
    const session = this.find(game.panelMessageId);
    if (!session) return;

    const { players, priorities, settings } = session;
    session.lastGame = { ...game, prioritiesBefore: new Map(priorities) };

    const { teams, bench } = game.result;
    for (const { player } of teams.flatMap((team) => team.slots)) {
      priorities.delete(player.discordId);
    }
    for (const { discordId } of bench) {
      const player = players.find((other) => other.discordId === discordId);
      const canPlay = ROLES.some(
        (role) =>
          settings.composition[role] > 0 && player?.[role] !== undefined,
      );
      if (canPlay) {
        priorities.set(discordId, (priorities.get(discordId) ?? 0) + 1);
      }
    }
    session.proposals.clear();
  }

  getLastGame(messageId: string): ConfirmedGame | undefined {
    return this.find(messageId)?.lastGame;
  }

  /**
   * Forgets the last confirmed game and brings back the priorities from before
   * it. Only one game can be undone. Undefined when there is none.
   */
  undoLastGame(messageId: string): ConfirmedGame | undefined {
    const session = this.find(messageId);
    const game = session?.lastGame;
    if (!session || !game) return undefined;

    session.priorities = new Map(
      [...game.prioritiesBefore].filter(
        ([discordId]) => this.indexOf(session.players, discordId) !== -1,
      ),
    );
    session.lastGame = undefined;
    session.proposals.clear();
    return game;
  }

  private find(messageId: string): Session | undefined {
    return this.sessions.get(this.resolve(messageId));
  }

  private indexOf(
    players: BalancerPlayerInput[] | undefined,
    discordId: string,
  ): number {
    return players?.findIndex((player) => player.discordId === discordId) ?? -1;
  }
}
