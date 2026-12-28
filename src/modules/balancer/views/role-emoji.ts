import { findGuildEmoji } from '../../discord/guild-context';
import {
  ROLE_EMOJI,
  ROLE_GUILD_EMOJI_NAMES,
  type Role,
} from '../balancer.constants';

/**
 * The server's own emoji for the role, or a standard one. Only for embed and
 * message text: menus and forms show the code of a custom emoji instead.
 */
export function roleEmoji(role: Role): string {
  return findGuildEmoji(ROLE_GUILD_EMOJI_NAMES[role]) ?? ROLE_EMOJI[role];
}
