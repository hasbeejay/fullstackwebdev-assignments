import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { DEMO_ACCOUNTS, seedStore } from './seed/seed-data';
import { FIXFLOW_STORE } from './storage/storage.tokens';
import { FixFlowStore } from './storage/storage.contract';

/**
 * `npm run seed` boots the in-memory store, seeds it and prints the demo data.
 * Because the store is in-memory, the API also seeds automatically on startup
 * when SEED_ON_START is not "false". Running this command is a reproducible
 * check that the seed is valid; the running server will seed itself.
 */
async function main() {
  process.env.SEED_ON_START = 'false';
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['log', 'error', 'warn'],
  });
  const store = app.get<FixFlowStore>(FIXFLOW_STORE);
  if (store.listUsers().length === 0) {
    seedStore(store);
  }
  const counts = {
    users: store.listUsers().length,
    technicians: store.listTechnicians().length,
    categories: store.listCategories().length,
    requests: store.listRequests().length,
    history: store
      .listRequests()
      .reduce((sum, request) => sum + store.listHistoryByRequestId(request.id).length, 0),
    feedback: store.listFeedback().length,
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
