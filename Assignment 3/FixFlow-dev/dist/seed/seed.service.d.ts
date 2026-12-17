import { OnApplicationBootstrap } from '@nestjs/common';
import { FixFlowStore } from '../storage/storage.contract';
export declare class SeedService implements OnApplicationBootstrap {
    private readonly store;
    private readonly logger;
    constructor(store: FixFlowStore);
    onApplicationBootstrap(): Promise<void>;
}
