import { z } from 'zod';
import { LOCALES } from '../i18n';

export const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'production']).default('development'),

  /** Language of public messages; private ones follow the user's client. */
  BOT_LOCALE: z.enum(LOCALES).default('uk'),

  // Discord
  DISCORD_TOKEN: z.string(),
  DISCORD_CLIENT_ID: z.string(),

  // PostgreSQL
  DB_HOST: z.string(),
  DB_PORT: z.coerce.number().default(5432),
  DB_USER: z.string(),
  DB_PASSWORD: z.string(),
  DB_NAME: z.string(),
});

export type AppConfig = z.infer<typeof configSchema>;

export const databaseConfigSchema = configSchema.pick({
  DB_HOST: true,
  DB_PORT: true,
  DB_USER: true,
  DB_PASSWORD: true,
  DB_NAME: true,
});
