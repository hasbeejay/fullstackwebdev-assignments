import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthUser } from '../auth/auth-user.interface';
import {
  ACTIVE_STATUSES,
  FeedbackRecord,
  RequestRecord,
  RequestStatus,
  Role,
  toPublicUser,
} from '../storage/entities';
import { FixFlowStore } from '../storage/storage.contract';
import { FIXFLOW_STORE } from '../storage/storage.tokens';
import { AssignTechnicianDto } from './dto/assign-technician.dto';
import { CreateRequestDto } from './dto/create-request.dto';
import { FeedbackDto } from './dto/feedback.dto';
import { ListRequestsQueryDto } from './dto/list-requests-query.dto';
import { ReopenRequestDto } from './dto/reopen-request.dto';
import { ResolveRequestDto } from './dto/resolve-request.dto';
import { UpdateRequestDto } from './dto/update-request.dto';

const MAX_ACTIVE_REQUESTS = 5;
const MAX_ACTIVE_JOBS_PER_TECHNICIAN = 3;

@Injectable()
export class RequestsService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}

  // -------------------------------------------------------------------------
  // Reads (scoping is applied in storage before totals and pagination)
  // -------------------------------------------------------------------------

  async list(query: ListRequestsQueryDto, user: AuthUser) {
    const scope =
      user.role === Role.REQUESTER
        ? { requesterId: user.userId }
        : user.role === Role.TECHNICIAN
          ? { technicianId: user.userId }
          : {};

    const filtered = await this.store.listRequests({
      search: query.search || undefined,
      categoryId: query.categoryId,
      status: query.status,
      priority: query.priority,
      ...scope,
    });

    filtered.sort(
      (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id,
    );

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const total = filtered.length;
    const start = (page - 1) * limit;
    const items = filtered.slice(start, start + limit);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async details(id: number, user: AuthUser) {
    const request = await this.findOrThrow(id);
    this.assertCanView(request, user);
    return this.buildDetails(request);
  }

  // -------------------------------------------------------------------------
  // Requester operations
  // -------------------------------------------------------------------------

  async create(dto: CreateRequestDto, user: AuthUser) {
    return this.store.withTransaction(async (tx) => {
      const category = await tx.findCategoryById(dto.categoryId);
      if (!category) throw new NotFoundException('Category not found');
      if (!category.active) {
        throw new ConflictException(
          'This category is inactive and cannot accept new requests',
        );
      }
      if (
        (await tx.countActiveRequestsByRequester(user.userId)) >=
        MAX_ACTIVE_REQUESTS
      ) {
        throw new ConflictException(
          `Requester already has ${MAX_ACTIVE_REQUESTS} active requests`,
        );
      }

      const request = await tx.createRequest({
        requesterId: user.userId,
        title: dto.title,
        description: dto.description,
        categoryId: dto.categoryId,
        building: dto.building,
        room: dto.room,
        priority: dto.priority,
        status: RequestStatus.OPEN,
      });
      await this.recordHistory(
        tx,
        request.id,
        null,
        RequestStatus.OPEN,
        user.userId,
        'Request created',
      );
      return this.buildDetails(await this.findOrThrow(request.id, tx), tx);
    });
  }

  async update(id: number, dto: UpdateRequestDto, user: AuthUser) {
    return this.store.withTransaction(async (tx) => {
      const request = await this.findOrThrow(id, tx);
      this.assertOwner(request, user);
      if (Object.keys(dto ?? {}).length === 0) {
        throw new BadRequestException('Update body must contain at least one field');
      }
      if (request.status !== RequestStatus.OPEN) {
        throw new ConflictException('Only an OPEN request can be edited');
      }
      if (dto.categoryId !== undefined) {
        const category = await tx.findCategoryById(dto.categoryId);
        if (!category) throw new NotFoundException('Category not found');
        if (!category.active) {
          throw new ConflictException('This category is inactive');
        }
      }

      const updated = await tx.updateRequest(id, {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
        ...(dto.building !== undefined ? { building: dto.building } : {}),
        ...(dto.room !== undefined ? { room: dto.room } : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
        updatedAt: new Date().toISOString(),
      });
      return this.buildDetails(updated, tx);
    });
  }

  async cancel(id: number, user: AuthUser) {
    return this.store.withTransaction(async (tx) => {
      const request = await this.findOrThrow(id, tx);
      this.assertOwner(request, user);
      if (request.status !== RequestStatus.OPEN) {
        throw new ConflictException('Only an OPEN request can be cancelled');
      }
      await tx.updateRequest(id, {
        status: RequestStatus.CANCELLED,
        updatedAt: new Date().toISOString(),
      });
      await this.recordHistory(
        tx,
        id,
        RequestStatus.OPEN,
        RequestStatus.CANCELLED,
        user.userId,
        'Cancelled by requester',
      );
      return this.buildDetails(await this.findOrThrow(id, tx), tx);
    });
  }

  async close(id: number, user: AuthUser) {
    return this.store.withTransaction(async (tx) => {
      const request = await this.findOrThrow(id, tx);
      this.assertOwner(request, user);
      if (request.status !== RequestStatus.RESOLVED) {
        throw new ConflictException('Only a RESOLVED request can be closed');
      }
      await tx.updateRequest(id, {
        status: RequestStatus.CLOSED,
        updatedAt: new Date().toISOString(),
      });
      await this.recordHistory(
        tx,
        id,
        RequestStatus.RESOLVED,
        RequestStatus.CLOSED,
        user.userId,
        'Completion confirmed by requester',
      );
      return this.buildDetails(await this.findOrThrow(id, tx), tx);
    });
  }

  async reopen(id: number, dto: ReopenRequestDto, user: AuthUser) {
    return this.store.withTransaction(async (tx) => {
      const request = await this.findOrThrow(id, tx);
      this.assertOwner(request, user);
      if (request.status !== RequestStatus.RESOLVED) {
        throw new ConflictException('Only a RESOLVED request can be reopened');
      }
      if (
        (await tx.countActiveRequestsByRequester(user.userId)) >=
        MAX_ACTIVE_REQUESTS
      ) {
        throw new ConflictException(
          `Cannot reopen: requester already has ${MAX_ACTIVE_REQUESTS} active requests`,
        );
      }

      // Reopening clears the assignment and makes the request OPEN again.
      await tx.updateRequest(id, {
        status: RequestStatus.OPEN,
        assignedTechnicianId: null,
        resolutionNote: null,
        updatedAt: new Date().toISOString(),
      });
      await this.recordHistory(
        tx,
        id,
        RequestStatus.RESOLVED,
        RequestStatus.OPEN,
        user.userId,
        dto.reason,
      );
      return this.buildDetails(await this.findOrThrow(id, tx), tx);
    });
  }

  async submitFeedback(id: number, dto: FeedbackDto, user: AuthUser) {
    return this.store.withTransaction(async (tx) => {
      const request = await this.findOrThrow(id, tx);
      this.assertOwner(request, user);
      if (request.status !== RequestStatus.CLOSED) {
        throw new ConflictException('Feedback can only be submitted for a CLOSED request');
      }
      if (await tx.findFeedbackByRequestId(id)) {
        throw new ConflictException('Feedback has already been submitted for this request');
      }
      const feedback: FeedbackRecord = await tx.createFeedback({
        requestId: id,
        requesterId: user.userId,
        technicianId: request.assignedTechnicianId,
        rating: dto.rating,
        comment: dto.comment?.length ? dto.comment : null,
      });
      return feedback;
    });
  }

  // -------------------------------------------------------------------------
  // Dispatcher operations
  // -------------------------------------------------------------------------

  async assign(id: number, dto: AssignTechnicianDto, user: AuthUser) {
    return this.store.withTransaction(async (tx) => {
      const request = await this.findOrThrow(id, tx);
      if (request.status !== RequestStatus.OPEN) {
        throw new ConflictException('Only an OPEN request can be assigned');
      }

      const technician = await tx.findUserById(dto.technicianId);
      if (!technician) throw new NotFoundException('Technician not found');
      if (technician.role !== Role.TECHNICIAN) {
        throw new BadRequestException('The selected user is not a technician');
      }
      if (!technician.supportedCategoryIds.includes(request.categoryId)) {
        throw new ConflictException(
          'The technician does not support this request category',
        );
      }
      if (
        (await tx.countActiveAssignmentsByTechnician(technician.id)) >=
        MAX_ACTIVE_JOBS_PER_TECHNICIAN
      ) {
        throw new ConflictException(
          `Technician already has ${MAX_ACTIVE_JOBS_PER_TECHNICIAN} active jobs`,
        );
      }

      await tx.updateRequest(id, {
        status: RequestStatus.ASSIGNED,
        assignedTechnicianId: technician.id,
        updatedAt: new Date().toISOString(),
      });
      await this.recordHistory(
        tx,
        id,
        RequestStatus.OPEN,
        RequestStatus.ASSIGNED,
        user.userId,
        `Assigned to ${technician.fullName}`,
      );
      return this.buildDetails(await this.findOrThrow(id, tx), tx);
    });
  }

  // -------------------------------------------------------------------------
  // Technician operations
  // -------------------------------------------------------------------------

  async start(id: number, user: AuthUser) {
    return this.store.withTransaction(async (tx) => {
      const request = await this.findOrThrow(id, tx);
      this.assertAssignedTechnician(request, user);
      if (request.status !== RequestStatus.ASSIGNED) {
        throw new ConflictException('Only an ASSIGNED request can be started');
      }
      await tx.updateRequest(id, {
        status: RequestStatus.IN_PROGRESS,
        updatedAt: new Date().toISOString(),
      });
      await this.recordHistory(
        tx,
        id,
        RequestStatus.ASSIGNED,
        RequestStatus.IN_PROGRESS,
        user.userId,
        null,
      );
      return this.buildDetails(await this.findOrThrow(id, tx), tx);
    });
  }

  async resolve(id: number, dto: ResolveRequestDto, user: AuthUser) {
    return this.store.withTransaction(async (tx) => {
      const request = await this.findOrThrow(id, tx);
      this.assertAssignedTechnician(request, user);
      if (request.status !== RequestStatus.IN_PROGRESS) {
        throw new ConflictException(
          'Only an IN_PROGRESS request can be resolved; start the job first',
        );
      }
      await tx.updateRequest(id, {
        status: RequestStatus.RESOLVED,
        resolutionNote: dto.resolutionNote,
        updatedAt: new Date().toISOString(),
      });
      await this.recordHistory(
        tx,
        id,
        RequestStatus.IN_PROGRESS,
        RequestStatus.RESOLVED,
        user.userId,
        dto.resolutionNote,
      );
      return this.buildDetails(await this.findOrThrow(id, tx), tx);
    });
  }

  // -------------------------------------------------------------------------
  // Internals
  // -------------------------------------------------------------------------

  private async findOrThrow(
    id: number,
    store: FixFlowStore = this.store,
  ): Promise<RequestRecord> {
    const request = await store.findRequestById(id);
    if (!request) throw new NotFoundException('Service request not found');
    return request;
  }

  private assertCanView(request: RequestRecord, user: AuthUser): void {
    if (user.role === Role.DISPATCHER) return;
    if (user.role === Role.REQUESTER && request.requesterId === user.userId) return;
    if (
      user.role === Role.TECHNICIAN &&
      request.assignedTechnicianId === user.userId
    ) {
      return;
    }
    // Existing but unauthorized: always 403, never 404.
    throw new ForbiddenException('You are not allowed to access this request');
  }

  private assertOwner(request: RequestRecord, user: AuthUser): void {
    if (request.requesterId !== user.userId) {
      throw new ForbiddenException('Only the request owner can perform this action');
    }
  }

  private assertAssignedTechnician(request: RequestRecord, user: AuthUser): void {
    if (request.assignedTechnicianId !== user.userId) {
      throw new ForbiddenException('Only the assigned technician can perform this action');
    }
  }

  private async recordHistory(
    store: FixFlowStore,
    requestId: number,
    fromStatus: RequestStatus | null,
    toStatus: RequestStatus,
    actorId: number,
    note: string | null,
  ): Promise<void> {
    await store.addHistory({
      requestId,
      fromStatus,
      toStatus,
      actorId,
      note,
    });
  }

  private async buildDetails(
    request: RequestRecord,
    store: FixFlowStore = this.store,
  ) {
    const category = await store.findCategoryById(request.categoryId);
    const requester = await store.findUserById(request.requesterId);
    const technician = request.assignedTechnicianId
      ? await store.findUserById(request.assignedTechnicianId)
      : undefined;
    const feedback = await store.findFeedbackByRequestId(request.id);
    const history = await store.listHistoryByRequestId(request.id);

    return {
      ...request,
      category: category
        ? {
            id: category.id,
            name: category.name,
            description: category.description,
            active: category.active,
          }
        : null,
      requester: requester ? toPublicUser(requester) : null,
      assignment: technician
        ? {
            technicianId: technician.id,
            fullName: technician.fullName,
            email: technician.email,
          }
        : null,
      feedback: feedback ?? null,
      history,
      isActive: ACTIVE_STATUSES.includes(request.status),
    };
  }
}
