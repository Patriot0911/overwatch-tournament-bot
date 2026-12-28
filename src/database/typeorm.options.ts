import type { DataSourceOptions } from 'typeorm';
import type { AppConfig } from '../config/config.schema';
import { ENTITIES } from './entities';

export type DatabaseConfig = Pick<
  AppConfig,
  'DB_HOST' | 'DB_PORT' | 'DB_USER' | 'DB_PASSWORD' | 'DB_NAME'
>;

export function buildTypeOrmOptions(config: DatabaseConfig): DataSourceOptions {
  return {
    type: 'postgres',
    host: config.DB_HOST,
    port: config.DB_PORT,
    username: config.DB_USER,
    password: config.DB_PASSWORD,
    database: config.DB_NAME,
    entities: ENTITIES,
    migrations: [__dirname + '/migrations/*{.ts,.js}'],
    migrationsRun: false,
    synchronize: false,
  };
}
