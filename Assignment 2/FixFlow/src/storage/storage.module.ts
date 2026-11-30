import { Module } from '@nestjs/common';
import { InMemoryStorage } from './in-memory.storage';
import { FIXFLOW_STORE } from './storage.tokens';

@Module({
  providers: [
    {
      provide: FIXFLOW_STORE,
      useClass: InMemoryStorage,
    },
  ],
  exports: [FIXFLOW_STORE],
})
export class StorageModule {}
