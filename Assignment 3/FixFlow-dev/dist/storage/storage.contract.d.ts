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
    createUser(input: CreateUserInput): UserRecord;
    findUserById(id: number): UserRecord | undefined;
    findUserByEmail(normalizedEmail: string): UserRecord | undefined;
    listUsers(): UserRecord[];
    listTechnicians(): UserRecord[];
    createCategory(input: CreateCategoryInput): CategoryRecord;
    findCategoryById(id: number): CategoryRecord | undefined;
    findCategoryByName(name: string): CategoryRecord | undefined;
    listCategories(activeOnly?: boolean): CategoryRecord[];
    updateCategory(id: number, patch: Partial<Pick<CategoryRecord, 'name' | 'description' | 'active'>>): CategoryRecord;
    createRequest(input: CreateRequestInput): RequestRecord;
    findRequestById(id: number): RequestRecord | undefined;
    listRequests(filter?: ListRequestsFilter): RequestRecord[];
    updateRequest(id: number, patch: Partial<Pick<RequestRecord, 'title' | 'description' | 'categoryId' | 'building' | 'room' | 'priority' | 'status' | 'assignedTechnicianId' | 'resolutionNote' | 'updatedAt'>>): RequestRecord;
    countActiveRequestsByRequester(requesterId: number): number;
    countActiveAssignmentsByTechnician(technicianId: number): number;
    addHistory(input: CreateHistoryInput): StatusHistoryRecord;
    listHistoryByRequestId(requestId: number): StatusHistoryRecord[];
    createFeedback(input: CreateFeedbackInput): FeedbackRecord;
    findFeedbackByRequestId(requestId: number): FeedbackRecord | undefined;
    listFeedback(): FeedbackRecord[];
}
