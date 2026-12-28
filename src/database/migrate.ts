import { AppDataSource } from './data-source';

async function migrate(): Promise<void> {
  await AppDataSource.initialize();
  try {
    const applied = await AppDataSource.runMigrations();
    for (const { name } of applied) console.log(`Applied ${name}`);
    console.log(`Migrations applied: ${applied.length}.`);
  } finally {
    await AppDataSource.destroy();
  }
}

migrate().catch((error: unknown) => {
  console.error('Migration failed:', error);
  process.exitCode = 1;
});
