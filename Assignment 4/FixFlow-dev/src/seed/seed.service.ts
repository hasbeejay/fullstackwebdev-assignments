import { Inject, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { FIXFLOW_STORE } from '../storage/storage.tokens';
import { FixFlowStore } from '../storage/storage.contract';
import { DEMO_ACCOUNTS, seedStore } from './seed-data';

@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}

  async onApplicationBootstrap(): Promise<void> {
    if (process.env.SEED_ON_START === 'false') {
      this.logger.log('Seeding disabled by SEED_ON_START=false');
      return;
    }
    if ((await this.store.listUsers()).length > 0) {
      this.logger.log('Database already contains data - seed skipped');
      return;
    }
    await seedStore(this.store);
    this.logger.log('Demo data seeded successfully');
    for (const account of DEMO_ACCOUNTS) {
      this.logger.log(`DEMO ${account.role.padEnd(10)} ${account.email}`);
    }
  }
}
