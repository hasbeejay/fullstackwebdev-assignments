import { Injectable, OnModuleInit } from '@nestjs/common';
import { RequestStatus } from '../common/enums/request-status.enum';
import {
  hashSeedPassword,
  SEED_CATEGORIES,
  SEED_DEMO_ACCOUNTS,
  SEED_REQUESTS,
} from './seed-data';
import {
  AssignmentRecord,
  CategoryRecord,
  FeedbackRecord,
  FixFlowStore,
  ServiceRequestRecord,
  StatusHistoryRecord,
  UserRecord,
} from './storage.types';

@Injectable()
export class InMemoryFixFlowStore implements FixFlowStore, OnModuleInit {
  private users = new Map<number, UserRecord>();
  private categories = new Map<number, CategoryRecord>();
  private requests = new Map<number, ServiceRequestRecord>();
  private assignments = new Map<number, AssignmentRecord>(); // keyed by requestId
  private history: StatusHistoryRecord[] = [];
  private feedback = new Map<number, FeedbackRecord>(); // keyed by requestId

  private nextUserId = 1;
  private nextCategoryId = 1;
  private nextRequestId = 1;
  private nextAssignmentId = 1;
  private nextHistoryId = 1;
  private nextFeedbackId = 1;

  private lockChain: Promise<void> = Promise.resolve();
  private seeded = false;

  async onModuleInit(): Promise<void> {
    if (!this.seeded) {
      await this.resetAndSeed();
    }
  }

  async runExclusive<T>(operation: () => Promise<T> | T): Promise<T> {
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    const prev = this.lockChain;
    this.lockChain = prev.then(() => next);
    await prev;
    try {
      return await operation();
    } finally {
      release();
    }
  }

  findUserById(id: number): UserRecord | undefined {
    const user = this.users.get(id);
    return user ? { ...user, supportedCategoryIds: [...user.supportedCategoryIds] } : undefined;
  }

  findUserByEmail(normalizedEmail: string): UserRecord | undefined {
    for (const user of this.users.values()) {
      if (user.email === normalizedEmail) {
        return { ...user, supportedCategoryIds: [...user.supportedCategoryIds] };
      }
    }
    return undefined;
  }

  listUsers(): UserRecord[] {
    return Array.from(this.users.values()).map((u) => ({
      ...u,
      supportedCategoryIds: [...u.supportedCategoryIds],
    }));
  }

  createUser(input: Omit<UserRecord, 'id' | 'createdAt'>): UserRecord {
    const record: UserRecord = {
      id: this.nextUserId++,
      fullName: input.fullName,
      email: input.email,
      passwordHash: input.passwordHash,
      role: input.role,
      supportedCategoryIds: [...input.supportedCategoryIds],
      createdAt: new Date(),
    };
    this.users.set(record.id, record);
    return { ...record, supportedCategoryIds: [...record.supportedCategoryIds] };
  }

  findCategoryById(id: number): CategoryRecord | undefined {
    const category = this.categories.get(id);
    return category ? { ...category } : undefined;
  }

  findCategoryByName(name: string): CategoryRecord | undefined {
    const target = name.trim().toLowerCase();
    for (const category of this.categories.values()) {
      if (category.name.trim().toLowerCase() === target) {
        return { ...category };
      }
    }
    return undefined;
  }

  listCategories(activeOnly = false): CategoryRecord[] {
    const all = Array.from(this.categories.values()).map((c) => ({ ...c }));
    return activeOnly ? all.filter((c) => c.active) : all;
  }

  createCategory(input: Omit<CategoryRecord, 'id' | 'createdAt' | 'updatedAt'>): CategoryRecord {
    const now = new Date();
    const record: CategoryRecord = {
      id: this.nextCategoryId++,
      name: input.name,
      description: input.description,
      active: input.active,
      createdAt: now,
      updatedAt: now,
    };
    this.categories.set(record.id, record);
    return { ...record };
  }

  updateCategory(
    id: number,
    patch: Partial<Pick<CategoryRecord, 'name' | 'description' | 'active'>>,
  ): CategoryRecord | undefined {
    const existing = this.categories.get(id);
    if (!existing) {
      return undefined;
    }
    const updated: CategoryRecord = {
      ...existing,
      ...patch,
      updatedAt: new Date(),
    };
    this.categories.set(id, updated);
    return { ...updated };
  }

  findRequestById(id: number): ServiceRequestRecord | undefined {
    const req = this.requests.get(id);
    return req ? { ...req } : undefined;
  }

  listRequests(): ServiceRequestRecord[] {
    return Array.from(this.requests.values()).map((r) => ({ ...r }));
  }

  createRequest(
    input: Omit<
      ServiceRequestRecord,
      'id' | 'status' | 'assignedTechnicianId' | 'finalResolvedByTechnicianId' | 'createdAt' | 'updatedAt'
    >,
  ): ServiceRequestRecord {
    const now = new Date();
    const record: ServiceRequestRecord = {
      id: this.nextRequestId++,
      title: input.title,
      description: input.description,
      categoryId: input.categoryId,
      building: input.building,
      room: input.room,
      priority: input.priority,
      status: RequestStatus.OPEN,
      requesterId: input.requesterId,
      assignedTechnicianId: null,
      finalResolvedByTechnicianId: null,
      createdAt: now,
      updatedAt: now,
    };
    this.requests.set(record.id, record);
    return { ...record };
  }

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
  ): ServiceRequestRecord | undefined {
    const existing = this.requests.get(id);
    if (!existing) {
      return undefined;
    }
    const updated: ServiceRequestRecord = {
      ...existing,
      ...patch,
      updatedAt: new Date(),
    };
    this.requests.set(id, updated);
    return { ...updated };
  }

  findAssignmentByRequestId(requestId: number): AssignmentRecord | undefined {
    const assignment = this.assignments.get(requestId);
    return assignment ? { ...assignment } : undefined;
  }

  listAssignments(): AssignmentRecord[] {
    return Array.from(this.assignments.values()).map((a) => ({ ...a }));
  }

  createAssignment(input: Omit<AssignmentRecord, 'id' | 'assignedAt'>): AssignmentRecord {
    const record: AssignmentRecord = {
      id: this.nextAssignmentId++,
      requestId: input.requestId,
      technicianId: input.technicianId,
      assignedById: input.assignedById,
      assignedAt: new Date(),
    };
    this.assignments.set(input.requestId, record);
    return { ...record };
  }

  clearAssignmentByRequestId(requestId: number): void {
    this.assignments.delete(requestId);
  }

  listStatusHistoryByRequestId(requestId: number): StatusHistoryRecord[] {
    return this.history
      .filter((h) => h.requestId === requestId)
      .map((h) => ({ ...h }));
  }

  addStatusHistory(input: Omit<StatusHistoryRecord, 'id' | 'timestamp'>): StatusHistoryRecord {
    const record: StatusHistoryRecord = {
      id: this.nextHistoryId++,
      requestId: input.requestId,
      oldStatus: input.oldStatus,
      newStatus: input.newStatus,
      actorId: input.actorId,
      timestamp: new Date(),
      note: input.note,
    };
    this.history.push(record);
    return { ...record };
  }

  findFeedbackByRequestId(requestId: number): FeedbackRecord | undefined {
    const fb = this.feedback.get(requestId);
    return fb ? { ...fb } : undefined;
  }

  listFeedback(): FeedbackRecord[] {
    return Array.from(this.feedback.values()).map((f) => ({ ...f }));
  }

  createFeedback(input: Omit<FeedbackRecord, 'id' | 'createdAt'>): FeedbackRecord {
    const record: FeedbackRecord = {
      id: this.nextFeedbackId++,
      requestId: input.requestId,
      requesterId: input.requesterId,
      technicianId: input.technicianId,
      rating: input.rating,
      comment: input.comment,
      createdAt: new Date(),
    };
    this.feedback.set(input.requestId, record);
    return { ...record };
  }

  async resetAndSeed(): Promise<void> {
    await this.runExclusive(async () => {
      this.users.clear();
      this.categories.clear();
      this.requests.clear();
      this.assignments.clear();
      this.history = [];
      this.feedback.clear();

      this.nextUserId = 1;
      this.nextCategoryId = 1;
      this.nextRequestId = 1;
      this.nextAssignmentId = 1;
      this.nextHistoryId = 1;
      this.nextFeedbackId = 1;

      const usersByEmail = new Map<string, UserRecord>();
      for (const account of SEED_DEMO_ACCOUNTS) {
        const passwordHash = await hashSeedPassword(account.password);
        const created = this.createUser({
          fullName: account.fullName,
          email: account.email.toLowerCase(),
          passwordHash,
          role: account.role,
          supportedCategoryIds: account.supportedCategoryIds,
        });
        usersByEmail.set(created.email, created);
      }

      for (const cat of SEED_CATEGORIES) {
        this.createCategory(cat);
      }

      const dispatcher = usersByEmail.get('frank.dispatcher@university.edu')!;

      for (const bp of SEED_REQUESTS) {
        const requester = usersByEmail.get(bp.requesterEmail.toLowerCase())!;
        const req = this.createRequest({
          title: bp.title,
          description: bp.description,
          categoryId: bp.categoryId,
          building: bp.building,
          room: bp.room,
          priority: bp.priority,
          requesterId: requester.id,
        });

        this.addStatusHistory({
          requestId: req.id,
          oldStatus: null,
          newStatus: RequestStatus.OPEN,
          actorId: requester.id,
          note: 'Request created',
        });

        if (bp.status !== RequestStatus.OPEN && bp.technicianEmail) {
          const tech = usersByEmail.get(bp.technicianEmail.toLowerCase())!;
          this.createAssignment({
            requestId: req.id,
            technicianId: tech.id,
            assignedById: dispatcher.id,
          });
          this.updateRequest(req.id, {
            status: RequestStatus.ASSIGNED,
            assignedTechnicianId: tech.id,
          });
          this.addStatusHistory({
            requestId: req.id,
            oldStatus: RequestStatus.OPEN,
            newStatus: RequestStatus.ASSIGNED,
            actorId: dispatcher.id,
            note: `Assigned to ${tech.fullName}`,
          });

          if (
            bp.status === RequestStatus.IN_PROGRESS ||
            bp.status === RequestStatus.RESOLVED ||
            bp.status === RequestStatus.CLOSED
          ) {
            this.updateRequest(req.id, { status: RequestStatus.IN_PROGRESS });
            this.addStatusHistory({
              requestId: req.id,
              oldStatus: RequestStatus.ASSIGNED,
              newStatus: RequestStatus.IN_PROGRESS,
              actorId: tech.id,
              note: 'Work started',
            });
          }

          if (bp.status === RequestStatus.RESOLVED || bp.status === RequestStatus.CLOSED) {
            this.updateRequest(req.id, {
              status: RequestStatus.RESOLVED,
              finalResolvedByTechnicianId: tech.id,
            });
            this.addStatusHistory({
              requestId: req.id,
              oldStatus: RequestStatus.IN_PROGRESS,
              newStatus: RequestStatus.RESOLVED,
              actorId: tech.id,
              note: bp.resolutionNote ?? 'Issue resolved',
            });
          }

          if (bp.status === RequestStatus.CLOSED) {
            this.updateRequest(req.id, { status: RequestStatus.CLOSED });
            this.addStatusHistory({
              requestId: req.id,
              oldStatus: RequestStatus.RESOLVED,
              newStatus: RequestStatus.CLOSED,
              actorId: requester.id,
              note: 'Completion confirmed by requester',
            });

            if (bp.feedback) {
              this.createFeedback({
                requestId: req.id,
                requesterId: requester.id,
                technicianId: tech.id,
                rating: bp.feedback.rating,
                comment: bp.feedback.comment,
              });
            }
          }
        }
      }

      this.seeded = true;
    });
  }
}
