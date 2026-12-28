import { Injectable } from '@nestjs/common';
import { DEFAULT_RANK_DISPLAY, type RankDisplay } from './balancer.constants';
import type { BalancerPlayerInput } from './dto/balancer-input.schema';

/**
 * Lists are keyed by the id of the public balancer message. Ephemeral messages
 * opened from it are linked to it, so every method accepts either message id.
 */
@Injectable()
export class BalanceListSessionStore {
  private readonly sessions = new Map<string, BalancerPlayerInput[]>();
  private readonly owners = new Map<string, string>();
  private readonly rankDisplays = new Map<string, RankDisplay>();
  private readonly linkedMessages = new Map<string, string>();

  resolve(messageId: string): string {
    return this.linkedMessages.get(messageId) ?? messageId;
  }

  /** `messageId` may itself be a linked message. */
  linkMessage(linkedMessageId: string, messageId: string): void {
    this.linkedMessages.set(linkedMessageId, this.resolve(messageId));
  }

  getRankDisplay(messageId: string): RankDisplay {
    return (
      this.rankDisplays.get(this.resolve(messageId)) ?? DEFAULT_RANK_DISPLAY
    );
  }

  setRankDisplay(messageId: string, display: RankDisplay): void {
    this.rankDisplays.set(this.resolve(messageId), display);
  }

  get(messageId: string): BalancerPlayerInput[] | undefined {
    return this.sessions.get(this.resolve(messageId));
  }

  /** `ownerId` is the Discord id of the user who set the balancer up. */
  set(
    sessionId: string,
    players: BalancerPlayerInput[],
    ownerId: string,
  ): void {
    this.sessions.set(sessionId, players);
    this.owners.set(sessionId, ownerId);
  }

  isOwner(messageId: string, userId: string): boolean {
    return this.owners.get(this.resolve(messageId)) === userId;
  }

  getOwner(messageId: string): string | undefined {
    return this.owners.get(this.resolve(messageId));
  }

  /** False when the session no longer exists. */
  setOwner(messageId: string, ownerId: string): boolean {
    const sessionId = this.resolve(messageId);
    if (!this.sessions.has(sessionId)) return false;

    this.owners.set(sessionId, ownerId);
    return true;
  }

  /**
   * Re-keys a session to another public message (when the balancer is posted
   * again), keeping its list, settings and every linked message.
   * False when the session no longer exists.
   */
  moveSession(messageId: string, newSessionId: string): boolean {
    const sessionId = this.resolve(messageId);
    const players = this.sessions.get(sessionId);
    const ownerId = this.owners.get(sessionId);
    if (!players || ownerId === undefined) return false;

    const rankDisplay = this.getRankDisplay(sessionId);

    this.sessions.delete(sessionId);
    this.owners.delete(sessionId);
    this.rankDisplays.delete(sessionId);
    this.set(newSessionId, players, ownerId);
    this.setRankDisplay(newSessionId, rankDisplay);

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
    const sessionId = this.resolve(messageId);
    if (!this.sessions.has(sessionId)) return undefined;

    this.sessions.set(sessionId, players);
    return players;
  }

  /** Ends the session: forgets its list, settings and linked messages. */
  remove(messageId: string): BalancerPlayerInput[] | undefined {
    const sessionId = this.resolve(messageId);
    const players = this.sessions.get(sessionId);
    if (!players) return undefined;

    this.sessions.delete(sessionId);
    this.owners.delete(sessionId);
    this.rankDisplays.delete(sessionId);
    for (const [linkedMessageId, linkedId] of this.linkedMessages) {
      if (linkedId === sessionId) this.linkedMessages.delete(linkedMessageId);
    }
    return players;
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

  removePlayer(
    messageId: string,
    discordId: string,
  ): BalancerPlayerInput[] | undefined {
    const players = this.get(messageId);
    const index = this.indexOf(players, discordId);
    if (!players || index === -1) return undefined;

    players.splice(index, 1);
    return players;
  }

  private indexOf(
    players: BalancerPlayerInput[] | undefined,
    discordId: string,
  ): number {
    return players?.findIndex((player) => player.discordId === discordId) ?? -1;
  }
}
