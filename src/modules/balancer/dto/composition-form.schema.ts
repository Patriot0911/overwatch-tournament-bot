import { z } from 'zod';
import { MAX_PLAYERS_PER_ROLE, MAX_TEAM_COUNT } from '../balancer.constants';
import { MIN_TEAM_COUNT } from '../core/problem';

const wholeNumber = (min: number, max: number) => {
  const message = `must be a whole number from ${min} to ${max}`;
  return z
    .string()
    .trim()
    .regex(/^\d+$/, message)
    .transform(Number)
    .pipe(z.number().min(min, message).max(max, message));
};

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
  .refine(({ tank, damage, support }) => tank + damage + support > 0, {
    message: 'A team needs at least one player',
  })
  .transform(({ teamCount, ...composition }) => ({ composition, teamCount }));
