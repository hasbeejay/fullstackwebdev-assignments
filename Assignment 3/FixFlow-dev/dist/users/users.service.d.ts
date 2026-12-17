import { PublicUser, UserRecord } from '../storage/entities';
import { FixFlowStore } from '../storage/storage.contract';
export declare function normalizeEmail(email: string): string;
export declare class UsersService {
    private readonly store;
    constructor(store: FixFlowStore);
    createRequester(input: {
        fullName: string;
        email: string;
        password: string;
    }): Promise<PublicUser>;
    findRecordByEmail(email: string): UserRecord | undefined;
    getRecordById(id: number): UserRecord;
    getPublicById(id: number): PublicUser;
    listTechnicians(): Array<PublicUser & {
        activeAssignmentCount: number;
        supportedCategories: string[];
    }>;
}
