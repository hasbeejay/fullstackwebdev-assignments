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
 * All operations are synchronous. Services perform "read-check-write"
 * inside one synchronous function, so two HTTP requests cannot interleave
 * inside a critical section (see README - concurrency strategy).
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

  createUser(input: CreateUserInput): UserRecord {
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

  findUserById(id: number): UserRecord | undefined {
    return clone(this.users.get(id));
  }

  findUserByEmail(normalizedEmail: string): UserRecord | undefined {
    for (const user of this.users.values()) {
      if (user.email === normalizedEmail) return clone(user);
    }
    return undefined;
  }

  listUsers(): UserRecord[] {
    return clone([...this.users.values()]);
  }

  listTechnicians(): UserRecord[] {
    return clone(
      [...this.users.values()].filter((u) => u.role === Role.TECHNICIAN),
    );
  }

  createCategory(input: CreateCategoryInput): CategoryRecord {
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

  findCategoryById(id: number): CategoryRecord | undefined {
    return clone(this.categories.get(id));
  }

  findCategoryByName(name: string): CategoryRecord | undefined {
    const target = name.toLowerCase();
    for (const category of this.categories.values()) {
      if (category.name.toLowerCase() === target) return clone(category);
    }
    return undefined;
  }

  listCategories(activeOnly = false): CategoryRecord[] {
    const all = [...this.categories.values()];
    return clone(activeOnly ? all.filter((c) => c.active) : all);
  }

  updateCategory(
    id: number,
    patch: Partial<Pick<CategoryRecord, 'name' | 'description' | 'active'>>,
  ): CategoryRecord {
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

  createRequest(input: CreateRequestInput): RequestRecord {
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

  findRequestById(id: number): RequestRecord | undefined {
    return clone(this.requests.get(id));
  }

  listRequests(filter: ListRequestsFilter = {}): RequestRecord[] {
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
  ): RequestRecord {
    const current = this.requests.get(id);
    if (!current) throw new Error(`Request ${id} not found`);
    const updated: RequestRecord = { ...current, ...patch };
    this.requests.set(id, updated);
    return clone(updated);
  }

  countActiveRequestsByRequester(requesterId: number): number {
    return [...this.requests.values()].filter(
      (request) =>
        request.requesterId === requesterId &&
        ACTIVE_STATUSES.includes(request.status),
    ).length;
  }

  countActiveAssignmentsByTechnician(technicianId: number): number {
    return [...this.requests.values()].filter(
      (request) =>
        request.assignedTechnicianId === technicianId &&
        (request.status === RequestStatus.ASSIGNED ||
          request.status === RequestStatus.IN_PROGRESS),
    ).length;
  }

  addHistory(input: CreateHistoryInput): StatusHistoryRecord {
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

  listHistoryByRequestId(requestId: number): StatusHistoryRecord[] {
    return clone(
      [...this.history.values()]
        .filter((entry) => entry.requestId === requestId)
        .sort((a, b) => a.id - b.id),
    );
  }

  createFeedback(input: CreateFeedbackInput): FeedbackRecord {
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

  findFeedbackByRequestId(requestId: number): FeedbackRecord | undefined {
    for (const entry of this.feedback.values()) {
      if (entry.requestId === requestId) return clone(entry);
    }
    return undefined;
  }

  listFeedback(): FeedbackRecord[] {
    return clone([...this.feedback.values()]);
  }
}
