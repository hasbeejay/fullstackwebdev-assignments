import { OnModuleDestroy } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import { CategoryRecord, FeedbackRecord, RequestRecord, StatusHistoryRecord, UserRecord } from './entities';
import { CreateCategoryInput, CreateFeedbackInput, CreateHistoryInput, CreateRequestInput, CreateUserInput, FixFlowStore, ListRequestsFilter } from './storage.contract';
interface PostgresStorageOptions {
    pool: Pool;
    client: PoolClient;
    ready: Promise<void>;
}
export declare class PostgresStorage implements FixFlowStore, OnModuleDestroy {
    private readonly pool;
    private readonly client;
    private readonly ready;
    private readonly ownsPool;
    constructor(options?: PostgresStorageOptions);
    onModuleDestroy(): Promise<void>;
    private ensureSchema;
    private query;
    withTransaction<T>(work: (store: FixFlowStore) => Promise<T>): Promise<T>;
    reset(): Promise<void>;
    createUser(input: CreateUserInput): Promise<UserRecord>;
    findUserById(id: number): Promise<UserRecord | undefined>;
    findUserByEmail(normalizedEmail: string): Promise<UserRecord | undefined>;
    listUsers(): Promise<UserRecord[]>;
    listTechnicians(): Promise<UserRecord[]>;
    createCategory(input: CreateCategoryInput): Promise<CategoryRecord>;
    findCategoryById(id: number): Promise<CategoryRecord | undefined>;
    findCategoryByName(name: string): Promise<CategoryRecord | undefined>;
    listCategories(activeOnly?: boolean): Promise<CategoryRecord[]>;
    updateCategory(id: number, patch: Partial<Pick<CategoryRecord, 'name' | 'description' | 'active'>>): Promise<CategoryRecord>;
    createRequest(input: CreateRequestInput): Promise<RequestRecord>;
    findRequestById(id: number): Promise<RequestRecord | undefined>;
    listRequests(filter?: ListRequestsFilter): Promise<RequestRecord[]>;
    updateRequest(id: number, patch: Partial<Pick<RequestRecord, 'title' | 'description' | 'categoryId' | 'building' | 'room' | 'priority' | 'status' | 'assignedTechnicianId' | 'resolutionNote' | 'updatedAt'>>): Promise<RequestRecord>;
    countActiveRequestsByRequester(requesterId: number): Promise<number>;
    countActiveAssignmentsByTechnician(technicianId: number): Promise<number>;
    addHistory(input: CreateHistoryInput): Promise<StatusHistoryRecord>;
    listHistoryByRequestId(requestId: number): Promise<StatusHistoryRecord[]>;
    createFeedback(input: CreateFeedbackInput): Promise<FeedbackRecord>;
    findFeedbackByRequestId(requestId: number): Promise<FeedbackRecord | undefined>;
    listFeedback(): Promise<FeedbackRecord[]>;
}
export {};
