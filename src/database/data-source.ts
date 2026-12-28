import 'dotenv/config';
import { DataSource } from 'typeorm';
import { validateDatabaseConfig } from '../config/validate';
import { buildTypeOrmOptions } from './typeorm.options';

export const AppDataSource = new DataSource(
  buildTypeOrmOptions(validateDatabaseConfig(process.env)),
);
