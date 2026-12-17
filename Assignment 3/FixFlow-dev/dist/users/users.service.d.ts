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
    findRecordByEmail(email: string): Promise<UserRecord | undefined>;
    getRecordById(id: number): Promise<UserRecord>;
    getPublicById(id: number): Promise<PublicUser>;
    listTechnicians(): Promise<Array<PublicUser & {
        activeAssignmentCount: number;
        supportedCategories: string[];
    }>>;
}
