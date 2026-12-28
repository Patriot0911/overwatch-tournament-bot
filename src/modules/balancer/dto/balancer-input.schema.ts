import { z, type ZodError } from 'zod';
import { t } from '../../../i18n';
import { encodePlayerRef } from '../player-ref';
import { parseRankValue } from '../rank-parser';

const rankValueSchema = z
  .union([z.number(), z.string()])
  .transform((value, ctx) => {
    const parsed = parseRankValue(value);
    if (parsed === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: t().validation.invalidRank,
      });
      return z.NEVER;
    }
    return parsed;
  });

// A Discord custom id holds 100 characters, including the handler prefix.
const MAX_PLAYER_REF_LENGTH = 64;

/** Omitted or null means the player does not play that role at all. */
const roleRatingSchema = rankValueSchema
  .nullish()
  .transform((rating) => rating ?? undefined);

export const balancerPlayerInputSchema = z
  .object({
    discordId: z
      .string()
      .min(1)
      .refine(
        (id) => encodePlayerRef(id).length <= MAX_PLAYER_REF_LENGTH,
        () => ({
          message: t().validation.discordIdTooLong,
        }),
      ),
    username: z.string().min(1),
    tank: roleRatingSchema,
    damage: roleRatingSchema,
    support: roleRatingSchema,
  })
  .refine(
    (player) =>
      player.tank !== undefined ||
      player.damage !== undefined ||
      player.support !== undefined,
    () => ({ message: t().validation.noRoles }),
  );

const hasUniqueDiscordIds = (players: { discordId: string }[]): boolean =>
  new Set(players.map((player) => player.discordId)).size === players.length;

// Messages are functions, so that they use the language of the current reader.
const uniqueIdsIssue = () => ({ message: t().validation.duplicateIds });

/** A list of any size, including empty. */
export const balancerListSchema = z
  .array(balancerPlayerInputSchema)
  .refine(hasUniqueDiscordIds, uniqueIdsIssue);

/** A list that is large enough to be balanced. */
export const balancerInputSchema = z
  .array(balancerPlayerInputSchema)
  .min(2)
  .refine(hasUniqueDiscordIds, uniqueIdsIssue);

export type BalancerPlayerInput = z.infer<typeof balancerPlayerInputSchema>;
export type BalancerInput = z.infer<typeof balancerInputSchema>;

const MAX_ISSUE_LENGTH = 200;

export function zodIssueLines(error: ZodError): string[] {
  return error.issues.map((issue) => {
    const text = t().validation.issue(issue);
    const { path } = issue;
    return (path.length > 0 ? `${path.join('.')}: ${text}` : text).slice(
      0,
      MAX_ISSUE_LENGTH,
    );
  });
}

export function emptyToUndefined(text: string): string | undefined {
  const trimmed = text.trim();
  return trimmed.length === 0 ? undefined : trimmed;
}

export function tryParseJson(raw: string): { value: unknown } | undefined {
  try {
    return { value: JSON.parse(raw) };
  } catch {
    return undefined;
  }
}

/** One player per line; ratings are exported as numbers so it round-trips. */
export function stringifyPlayers(players: BalancerPlayerInput[]): string {
  if (players.length === 0) return '[]';

  const lines = players.map((player) => '  ' + JSON.stringify(player));
  return ['[', lines.join(',\n'), ']'].join('\n');
}
