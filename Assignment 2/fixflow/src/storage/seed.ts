import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { SEED_DEMO_ACCOUNTS } from './seed-data';
import { FIXFLOW_STORE } from './storage.constants';
import { FixFlowStore } from './storage.types';

async function runSeed(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  try {
    const store = app.get<FixFlowStore>(FIXFLOW_STORE);
    await store.resetAndSeed();

    const users = store.listUsers();
    const categories = store.listCategories();
    const requests = store.listRequests();

    console.log('FixFlow seed completed successfully.');
    console.log(
      `Seeded: ${users.length} users, ${categories.length} categories, ${requests.length} requests.`,
    );
    console.log('\nDemonstration Accounts:');
    for (const acc of SEED_DEMO_ACCOUNTS) {
      const cats =
        acc.supportedCategoryIds.length > 0
          ? ` | categories=[${acc.supportedCategoryIds.join(', ')}]`
          : '';
      console.log(`- [${acc.role}] ${acc.email} / ${acc.password}${cats}`);
    }
  } finally {
    await app.close();
  }
}

void runSeed();
