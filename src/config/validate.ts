import type { z } from 'zod';
import { configSchema, databaseConfigSchema } from './config.schema';

function parseConfig<Schema extends z.ZodTypeAny>(
  schema: Schema,
  config: Record<string, unknown>,
): z.output<Schema> {
  const result = schema.safeParse(config);
  if (!result.success) {
    const formatted = result.error.format();
    throw new Error(
      `Config validation failed:\n${JSON.stringify(formatted, null, 2)}`,
    );
  }
  return result.data as z.output<Schema>;
}

export function validate(config: Record<string, unknown>) {
  return parseConfig(configSchema, config);
}

export function validateDatabaseConfig(config: Record<string, unknown>) {
  return parseConfig(databaseConfigSchema, config);
}
