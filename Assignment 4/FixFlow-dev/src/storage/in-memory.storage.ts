import { Injectable } from '@nestjs/common';
import {
  ACTIVE_STATUSES,
  CategoryRecord,
  FeedbackRecord,
  RequestRecord,
  RequestStatus,
  Role,
  StatusHistoryRecord,
  UserRecord,
} from './entities';
import {
  CreateCategoryInput,
  CreateFeedbackInput,
  CreateHistoryInput,
  CreateRequestInput,
  CreateUserInput,
  FixFlowStore,
  ListRequestsFilter,
} from './storage.contract';

function clone<T>(value: T): T {
  return value === undefined ? value : structuredClone(value);
}

/**
 * Single-process in-memory implementation of the storage contract.
 * Kept for unit tests, the FIXFLOW_STORE replacement demo and as a
 * dependency-free reference implementation. The running application uses
 * PostgresStorage by default.
 */
@Injectable()
export class InMemoryStorage implements FixFlowStore {
  private users = new Map<number, UserRecord>();
  private categories = new Map<number, CategoryRecord>();
  private requests = new Map<number, RequestRecord>();
  private history = new Map<number, StatusHistoryRecord>();
  private feedback = new Map<number, FeedbackRecord>();

  private nextUserId = 1;
  private nextCategoryId = 1;
  private nextRequestId = 1;
  private nextHistoryId = 1;
  private nextFeedbackId = 1;

  private txQueue: Promise<unknown> = Promise.resolve();

  withTransaction<T>(work: (store: FixFlowStore) => Promise<T>): Promise<T> {
    const run = this.txQueue.then(() => work(this));
    this.txQueue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  async reset(): Promise<void> {
    this.users.clear();
    this.categories.clear();
    this.requests.clear();
    this.history.clear();
    this.feedback.clear();
    this.nextUserId = 1;
    this.nextCategoryId = 1;
    this.nextRequestId = 1;
    this.nextHistoryId = 1;
    this.nextFeedbackId = 1;
  }

  async createUser(input: CreateUserInput): Promise<UserRecord> {
    const user: UserRecord = {
      id: this.nextUserId++,
      fullName: input.fullName,
      email: input.email,
      passwordHash: input.passwordHash,
      role: input.role,
      supportedCategoryIds: [...(input.supportedCategoryIds ?? [])],
      createdAt: new Date().toISOString(),
    };
    this.users.set(user.id, user);
    return clone(user);
  }

  async findUserById(id: number): Promise<UserRecord | undefined> {
    return clone(this.users.get(id));
  }

  async findUserByEmail(normalizedEmail: string): Promise<UserRecord | undefined> {
    for (const user of this.users.values()) {
      if (user.email === normalizedEmail) return clone(user);
    }
    return undefined;
  }

  async listUsers(): Promise<UserRecord[]> {
    return clone([...this.users.values()]);
  }

  async listTechnicians(): Promise<UserRecord[]> {
    return clone(
      [...this.users.values()].filter((u) => u.role === Role.TECHNICIAN),
    );
  }

  async createCategory(input: CreateCategoryInput): Promise<CategoryRecord> {
    const now = new Date().toISOString();
    const category: CategoryRecord = {
      id: this.nextCategoryId++,
      name: input.name,
      description: input.description,
      active: input.active,
      createdAt: now,
      updatedAt: now,
    };
    this.categories.set(category.id, category);
    return clone(category);
  }

  async findCategoryById(id: number): Promise<CategoryRecord | undefined> {
    return clone(this.categories.get(id));
  }

  async findCategoryByName(name: string): Promise<CategoryRecord | undefined> {
    const target = name.toLowerCase();
    for (const category of this.categories.values()) {
      if (category.name.toLowerCase() === target) return clone(category);
    }
    return undefined;
  }

  async listCategories(activeOnly = false): Promise<CategoryRecord[]> {
    const all = [...this.categories.values()];
    return clone(activeOnly ? all.filter((c) => c.active) : all);
  }

  async updateCategory(
    id: number,
    patch: Partial<Pick<CategoryRecord, 'name' | 'description' | 'active'>>,
  ): Promise<CategoryRecord> {
    const current = this.categories.get(id);
    if (!current) throw new Error(`Category ${id} not found`);
    const updated: CategoryRecord = {
      ...current,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.categories.set(id, updated);
    return clone(updated);
  }

  async createRequest(input: CreateRequestInput): Promise<RequestRecord> {
    const now = new Date().toISOString();
    const request: RequestRecord = {
      id: this.nextRequestId++,
      requesterId: input.requesterId,
      title: input.title,
      description: input.description,
      categoryId: input.categoryId,
      building: input.building,
      room: input.room,
      priority: input.priority,
      status: input.status,
      assignedTechnicianId: null,
      resolutionNote: null,
      createdAt: now,
      updatedAt: now,
    };
    this.requests.set(request.id, request);
    return clone(request);
  }

  async findRequestById(id: number): Promise<RequestRecord | undefined> {
    return clone(this.requests.get(id));
  }

  async listRequests(filter: ListRequestsFilter = {}): Promise<RequestRecord[]> {
    const search = filter.search?.toLowerCase();
    return clone(
      [...this.requests.values()].filter((request) => {
        if (search && !request.title.toLowerCase().includes(search)) return false;
        if (filter.categoryId && request.categoryId !== filter.categoryId) return false;
        if (filter.status && request.status !== filter.status) return false;
        if (filter.priority && request.priority !== filter.priority) return false;
        if (filter.requesterId && request.requesterId !== filter.requesterId) return false;
        if (
          filter.technicianId &&
          request.assignedTechnicianId !== filter.technicianId
        ) {
          return false;
        }
        return true;
      }),
    );
  }

  async updateRequest(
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
  ): Promise<RequestRecord> {
    const current = this.requests.get(id);
    if (!current) throw new Error(`Request ${id} not found`);
    const updated: RequestRecord = { ...current, ...patch };
    this.requests.set(id, updated);
    return clone(updated);
  }

  async countActiveRequestsByRequester(requesterId: number): Promise<number> {
    return [...this.requests.values()].filter(
      (request) =>
        request.requesterId === requesterId &&
        ACTIVE_STATUSES.includes(request.status),
    ).length;
  }

  async countActiveAssignmentsByTechnician(technicianId: number): Promise<number> {
    return [...this.requests.values()].filter(
      (request) =>
        request.assignedTechnicianId === technicianId &&
        (request.status === RequestStatus.ASSIGNED ||
          request.status === RequestStatus.IN_PROGRESS),
    ).length;
  }

  async addHistory(input: CreateHistoryInput): Promise<StatusHistoryRecord> {
    const entry: StatusHistoryRecord = {
      id: this.nextHistoryId++,
      requestId: input.requestId,
      fromStatus: input.fromStatus,
      toStatus: input.toStatus,
      actorId: input.actorId,
      note: input.note,
      createdAt: new Date().toISOString(),
    };
    this.history.set(entry.id, entry);
    return clone(entry);
  }

  async listHistoryByRequestId(requestId: number): Promise<StatusHistoryRecord[]> {
    return clone(
      [...this.history.values()]
        .filter((entry) => entry.requestId === requestId)
        .sort((a, b) => a.id - b.id),
    );
  }

  async createFeedback(input: CreateFeedbackInput): Promise<FeedbackRecord> {
    const entry: FeedbackRecord = {
      id: this.nextFeedbackId++,
      requestId: input.requestId,
      requesterId: input.requesterId,
      technicianId: input.technicianId,
      rating: input.rating,
      comment: input.comment,
      createdAt: new Date().toISOString(),
    };
    this.feedback.set(entry.id, entry);
    return clone(entry);
  }

  async findFeedbackByRequestId(requestId: number): Promise<FeedbackRecord | undefined> {
    for (const entry of this.feedback.values()) {
      if (entry.requestId === requestId) return clone(entry);
    }
    return undefined;
  }

  async listFeedback(): Promise<FeedbackRecord[]> {
    return clone([...this.feedback.values()]);
  }
}
