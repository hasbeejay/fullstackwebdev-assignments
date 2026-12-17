import { Module } from '@nestjs/common';
import { PostgresStorage } from './postgres.storage';
import { FIXFLOW_STORE } from './storage.tokens';

@Module({
  providers: [
    {
      provide: FIXFLOW_STORE,
      useClass: PostgresStorage,
    },
  ],
  exports: [FIXFLOW_STORE],
})
export class StorageModule {}
