import { z } from 'zod';
import { t } from '../../../i18n';
import { MAX_PLAYERS_PER_ROLE, MAX_TEAM_COUNT } from '../balancer.constants';
import { MIN_TEAM_COUNT } from '../core/problem';

const wholeNumber = (min: number, max: number) =>
  z
    .string()
    .trim()
    .transform((text, ctx) => {
      const value = Number(text);
      if (!/^\d+$/.test(text) || value < min || value > max) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: t().validation.wholeNumber(min, max),
          // Otherwise the check of the whole team would complain as well.
          fatal: true,
        });
        return z.NEVER;
      }
      return value;
    });

const playersPerRole = wholeNumber(0, MAX_PLAYERS_PER_ROLE);

export const compositionFormSchema = z
  .object({
    tank: playersPerRole,
    damage: playersPerRole,
    support: playersPerRole,
    /** Empty means as many teams as possible. */
    teamCount: z.preprocess(
      (value) =>
        typeof value === 'string' && value.trim() === '' ? undefined : value,
      wholeNumber(MIN_TEAM_COUNT, MAX_TEAM_COUNT).optional(),
    ),
  })
  .refine(
    ({ tank, damage, support }) => tank + damage + support > 0,
    () => ({
      message: t().validation.emptyTeam,
    }),
  )
  .transform(({ teamCount, ...composition }) => ({ composition, teamCount }));
