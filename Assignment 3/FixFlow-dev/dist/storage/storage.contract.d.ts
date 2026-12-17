import { CategoryRecord, FeedbackRecord, Priority, RequestRecord, RequestStatus, Role, StatusHistoryRecord, UserRecord } from './entities';
export interface ListRequestsFilter {
    search?: string;
    categoryId?: number;
    status?: RequestStatus;
    priority?: Priority;
    requesterId?: number;
    technicianId?: number;
}
export interface CreateUserInput {
    fullName: string;
    email: string;
    passwordHash: string;
    role: Role;
    supportedCategoryIds?: number[];
}
export interface CreateCategoryInput {
    name: string;
    description: string;
    active: boolean;
}
export interface CreateRequestInput {
    requesterId: number;
    title: string;
    description: string;
    categoryId: number;
    building: string;
    room: string;
    priority: Priority;
    status: RequestStatus;
}
export interface CreateHistoryInput {
    requestId: number;
    fromStatus: RequestStatus | null;
    toStatus: RequestStatus;
    actorId: number;
    note: string | null;
}
export interface CreateFeedbackInput {
    requestId: number;
    requesterId: number;
    technicianId: number | null;
    rating: number;
    comment: string | null;
}
export interface FixFlowStore {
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
    withTransaction<T>(work: (store: FixFlowStore) => Promise<T>): Promise<T>;
    reset(): Promise<void>;
}
