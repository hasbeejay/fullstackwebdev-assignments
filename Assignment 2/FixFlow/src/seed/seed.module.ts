import { Module } from '@nestjs/common';
import { StorageModule } from '../storage/storage.module';
import { SeedService } from './seed.service';

@Module({
  imports: [StorageModule],
  providers: [SeedService],
})
export class SeedModule {}
