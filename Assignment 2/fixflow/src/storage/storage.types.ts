import { RequestPriority } from '../common/enums/request-priority.enum';
import { RequestStatus } from '../common/enums/request-status.enum';
import { Role } from '../common/enums/role.enum';

export interface UserRecord {
  id: number;
  fullName: string;
  email: string;
  passwordHash: string;
  role: Role;
  supportedCategoryIds: number[];
  createdAt: Date;
}

export interface CategoryRecord {
  id: number;
  name: string;
  description: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ServiceRequestRecord {
  id: number;
  title: string;
  description: string;
  categoryId: number;
  building: string;
  room: string;
  priority: RequestPriority;
  status: RequestStatus;
  requesterId: number;
  assignedTechnicianId: number | null;
  finalResolvedByTechnicianId: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AssignmentRecord {
  id: number;
  requestId: number;
  technicianId: number;
  assignedById: number;
  assignedAt: Date;
}

export interface StatusHistoryRecord {
  id: number;
  requestId: number;
  oldStatus: RequestStatus | null;
  newStatus: RequestStatus;
  actorId: number;
  timestamp: Date;
  note: string | null;
}

export interface FeedbackRecord {
  id: number;
  requestId: number;
  requesterId: number;
  technicianId: number;
  rating: number;
  comment: string | null;
  createdAt: Date;
}

export interface FixFlowStore {
  /**
   * Executes a check-and-update operation indivisibly to prevent race conditions
   * on capacity limits and status transitions.
   */
  runExclusive<T>(operation: () => Promise<T> | T): Promise<T>;

  // Users
  findUserById(id: number): UserRecord | undefined;
  findUserByEmail(normalizedEmail: string): UserRecord | undefined;
  listUsers(): UserRecord[];
  createUser(input: Omit<UserRecord, 'id' | 'createdAt'>): UserRecord;

  // Categories
  findCategoryById(id: number): CategoryRecord | undefined;
  findCategoryByName(name: string): CategoryRecord | undefined;
  listCategories(activeOnly?: boolean): CategoryRecord[];
  createCategory(input: Omit<CategoryRecord, 'id' | 'createdAt' | 'updatedAt'>): CategoryRecord;
  updateCategory(
    id: number,
    patch: Partial<Pick<CategoryRecord, 'name' | 'description' | 'active'>>,
  ): CategoryRecord | undefined;

  // Service Requests
  findRequestById(id: number): ServiceRequestRecord | undefined;
  listRequests(): ServiceRequestRecord[];
  createRequest(
    input: Omit<
      ServiceRequestRecord,
      'id' | 'status' | 'assignedTechnicianId' | 'finalResolvedByTechnicianId' | 'createdAt' | 'updatedAt'
    >,
  ): ServiceRequestRecord;
  updateRequest(
    id: number,
    patch: Partial<
      Pick<
        ServiceRequestRecord,
        | 'title'
        | 'description'
        | 'categoryId'
        | 'building'
        | 'room'
        | 'priority'
        | 'status'
        | 'assignedTechnicianId'
        | 'finalResolvedByTechnicianId'
      >
    >,
  ): ServiceRequestRecord | undefined;

  // Assignments
  findAssignmentByRequestId(requestId: number): AssignmentRecord | undefined;
  listAssignments(): AssignmentRecord[];
  createAssignment(input: Omit<AssignmentRecord, 'id' | 'assignedAt'>): AssignmentRecord;
  clearAssignmentByRequestId(requestId: number): void;

  // Status History
  listStatusHistoryByRequestId(requestId: number): StatusHistoryRecord[];
  addStatusHistory(input: Omit<StatusHistoryRecord, 'id' | 'timestamp'>): StatusHistoryRecord;

  // Feedback
  findFeedbackByRequestId(requestId: number): FeedbackRecord | undefined;
  listFeedback(): FeedbackRecord[];
  createFeedback(input: Omit<FeedbackRecord, 'id' | 'createdAt'>): FeedbackRecord;

  // Lifecycle / Seed
  resetAndSeed(): Promise<void>;
}
