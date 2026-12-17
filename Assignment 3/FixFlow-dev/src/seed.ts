import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { DEMO_ACCOUNTS, seedStore } from './seed/seed-data';
import { FIXFLOW_STORE } from './storage/storage.tokens';
import { FixFlowStore } from './storage/storage.contract';

/**
 * `npm run seed` seeds the PostgreSQL database if it is empty and prints
 * the demo data. Pass `-- --reset` to truncate all tables and reseed.
 */
async function main() {
  process.env.SEED_ON_START = 'false';
  const reset = process.argv.includes('--reset');
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['log', 'error', 'warn'],
  });
  const store = app.get<FixFlowStore>(FIXFLOW_STORE);
  if (reset) {
    await store.reset();
  }
  if ((await store.listUsers()).length === 0) {
    await seedStore(store);
  }
  const requests = await store.listRequests();
  const historyCounts = await Promise.all(
    requests.map((request) => store.listHistoryByRequestId(request.id)),
  );
  const counts = {
    users: (await store.listUsers()).length,
    technicians: (await store.listTechnicians()).length,
    categories: (await store.listCategories()).length,
    requests: requests.length,
    history: historyCounts.reduce((sum, rows) => sum + rows.length, 0),
    feedback: (await store.listFeedback()).length,
  };
  Logger.log('Seed completed', 'Seed');
  Logger.log(JSON.stringify(counts, null, 2), 'Seed');
  Logger.log('Demo accounts (password is documented in README.md):', 'Seed');
  for (const account of DEMO_ACCOUNTS) {
    Logger.log(`${account.role.padEnd(10)} ${account.email}`, 'Seed');
  }
  await app.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
