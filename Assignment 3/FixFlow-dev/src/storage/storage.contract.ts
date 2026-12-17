import {
  CategoryRecord,
  FeedbackRecord,
  Priority,
  RequestRecord,
  RequestStatus,
  Role,
  StatusHistoryRecord,
  UserRecord,
} from './entities';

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

/**
 * Typed storage contract registered under the FIXFLOW_STORE token.
 * Every method returns a Promise so the same contract works for the
 * PostgreSQL store (default) and the in-memory store used by unit tests.
 *
 * Mutating services wrap their read-check-write sequence in
 * withTransaction() so concurrent HTTP requests cannot interleave inside
 * a critical section (PostgreSQL: one serialized transaction; in-memory:
 * direct execution).
 */
export interface FixFlowStore {
  // Users
  createUser(input: CreateUserInput): Promise<UserRecord>;
  findUserById(id: number): Promise<UserRecord | undefined>;
  findUserByEmail(normalizedEmail: string): Promise<UserRecord | undefined>;
  listUsers(): Promise<UserRecord[]>;
  listTechnicians(): Promise<UserRecord[]>;

  // Categories
  createCategory(input: CreateCategoryInput): Promise<CategoryRecord>;
  findCategoryById(id: number): Promise<CategoryRecord | undefined>;
  findCategoryByName(name: string): Promise<CategoryRecord | undefined>;
  listCategories(activeOnly?: boolean): Promise<CategoryRecord[]>;
  updateCategory(
    id: number,
    patch: Partial<Pick<CategoryRecord, 'name' | 'description' | 'active'>>,
  ): Promise<CategoryRecord>;

  // Requests
  createRequest(input: CreateRequestInput): Promise<RequestRecord>;
  findRequestById(id: number): Promise<RequestRecord | undefined>;
  listRequests(filter?: ListRequestsFilter): Promise<RequestRecord[]>;
  updateRequest(
    id: number,
    patch: Partial<
      Pick<
        RequestRecord,
        | 'title'
        | 'description'
        | 'categoryId'
        | 'building'
        | 'room'
        | 'priority'
        | 'status'
        | 'assignedTechnicianId'
        | 'resolutionNote'
        | 'updatedAt'
      >
    >,
  ): Promise<RequestRecord>;
  countActiveRequestsByRequester(requesterId: number): Promise<number>;
  countActiveAssignmentsByTechnician(technicianId: number): Promise<number>;

  // History
  addHistory(input: CreateHistoryInput): Promise<StatusHistoryRecord>;
  listHistoryByRequestId(requestId: number): Promise<StatusHistoryRecord[]>;

  // Feedback
  createFeedback(input: CreateFeedbackInput): Promise<FeedbackRecord>;
  findFeedbackByRequestId(requestId: number): Promise<FeedbackRecord | undefined>;
  listFeedback(): Promise<FeedbackRecord[]>;

  /** Runs `work` inside an atomic, serialized transaction. */
  withTransaction<T>(work: (store: FixFlowStore) => Promise<T>): Promise<T>;

  /** Clears all tables and resets IDs (used by tests and reproducible seeds). */
  reset(): Promise<void>;
}
