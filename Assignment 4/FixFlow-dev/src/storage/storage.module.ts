import { makeDataSource } from './data-source';
import { Module } from '@nestjs/common';
import { PostgresStorage } from './postgres.storage';
import { FIXFLOW_STORE } from './storage.tokens';

@Module({
  providers: [
    {
      provide: FIXFLOW_STORE,
      useFactory: async () => {
        const source = await makeDataSource().initialize();
        try {
          await source.runMigrations();
          return new PostgresStorage(source.manager);
        } catch (error) {
          await source.destroy();
          throw error;
        }
      },
    },
  ],
  exports: [FIXFLOW_STORE],
})
export class StorageModule {}
