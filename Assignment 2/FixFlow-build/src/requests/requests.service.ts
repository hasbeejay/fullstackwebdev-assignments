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

  list(query: ListRequestsQueryDto, user: AuthUser) {
    const scope =
      user.role === Role.REQUESTER
        ? { requesterId: user.userId }
        : user.role === Role.TECHNICIAN
          ? { technicianId: user.userId }
          : {};

    const filtered = this.store.listRequests({
      search: query.search || undefined,
      categoryId: query.categoryId,
      status: query.status,
      priority: query.priority,
      ...scope,
    });

    filtered.sort(
      (a, b) =>
        b.createdAt.localeCompare(a.createdAt) || b.id - a.id,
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

  details(id: number, user: AuthUser) {
    const request = this.findOrThrow(id);
    this.assertCanView(request, user);
    return this.buildDetails(request);
  }

  // -------------------------------------------------------------------------
  // Requester operations
  // -------------------------------------------------------------------------

  create(dto: CreateRequestDto, user: AuthUser) {
    const category = this.store.findCategoryById(dto.categoryId);
    if (!category) throw new NotFoundException('Category not found');
    if (!category.active) {
      throw new ConflictException('This category is inactive and cannot accept new requests');
    }
    if (
      this.store.countActiveRequestsByRequester(user.userId) >=
      MAX_ACTIVE_REQUESTS
    ) {
      throw new ConflictException(
        `Requester already has ${MAX_ACTIVE_REQUESTS} active requests`,
      );
    }

    const request = this.store.createRequest({
      requesterId: user.userId,
      title: dto.title,
      description: dto.description,
      categoryId: dto.categoryId,
      building: dto.building,
      room: dto.room,
      priority: dto.priority,
      status: RequestStatus.OPEN,
    });
    this.recordHistory(request.id, null, RequestStatus.OPEN, user.userId, 'Request created');
    return this.buildDetails(this.findOrThrow(request.id));
  }

  update(id: number, dto: UpdateRequestDto, user: AuthUser) {
    const request = this.findOrThrow(id);
    this.assertOwner(request, user);
    if (Object.keys(dto ?? {}).length === 0) {
      throw new BadRequestException('Update body must contain at least one field');
    }
    if (request.status !== RequestStatus.OPEN) {
      throw new ConflictException('Only an OPEN request can be edited');
    }
    if (dto.categoryId !== undefined) {
      const category = this.store.findCategoryById(dto.categoryId);
      if (!category) throw new NotFoundException('Category not found');
      if (!category.active) {
        throw new ConflictException('This category is inactive');
      }
    }

    const updated = this.store.updateRequest(id, {
      ...(dto.title !== undefined ? { title: dto.title } : {}),
      ...(dto.description !== undefined ? { description: dto.description } : {}),
      ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
      ...(dto.building !== undefined ? { building: dto.building } : {}),
      ...(dto.room !== undefined ? { room: dto.room } : {}),
      ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
      updatedAt: new Date().toISOString(),
    });
    return this.buildDetails(updated);
  }

  cancel(id: number, user: AuthUser) {
    const request = this.findOrThrow(id);
    this.assertOwner(request, user);
    if (request.status !== RequestStatus.OPEN) {
      throw new ConflictException('Only an OPEN request can be cancelled');
    }
    this.store.updateRequest(id, {
      status: RequestStatus.CANCELLED,
      updatedAt: new Date().toISOString(),
    });
    this.recordHistory(
      id,
      RequestStatus.OPEN,
      RequestStatus.CANCELLED,
      user.userId,
      'Cancelled by requester',
    );
    return this.buildDetails(this.findOrThrow(id));
  }

  close(id: number, user: AuthUser) {
    const request = this.findOrThrow(id);
    this.assertOwner(request, user);
    if (request.status !== RequestStatus.RESOLVED) {
      throw new ConflictException('Only a RESOLVED request can be closed');
    }
    this.store.updateRequest(id, {
      status: RequestStatus.CLOSED,
      updatedAt: new Date().toISOString(),
    });
    this.recordHistory(
      id,
      RequestStatus.RESOLVED,
      RequestStatus.CLOSED,
      user.userId,
      'Completion confirmed by requester',
    );
    return this.buildDetails(this.findOrThrow(id));
  }

  reopen(id: number, dto: ReopenRequestDto, user: AuthUser) {
    const request = this.findOrThrow(id);
    this.assertOwner(request, user);
    if (request.status !== RequestStatus.RESOLVED) {
      throw new ConflictException('Only a RESOLVED request can be reopened');
    }
    if (
      this.store.countActiveRequestsByRequester(user.userId) >=
      MAX_ACTIVE_REQUESTS
    ) {
      throw new ConflictException(
        `Cannot reopen: requester already has ${MAX_ACTIVE_REQUESTS} active requests`,
      );
    }

    // Reopening clears the assignment and makes the request OPEN again.
    this.store.updateRequest(id, {
      status: RequestStatus.OPEN,
      assignedTechnicianId: null,
      resolutionNote: null,
      updatedAt: new Date().toISOString(),
    });
    this.recordHistory(
      id,
      RequestStatus.RESOLVED,
      RequestStatus.OPEN,
      user.userId,
      dto.reason,
    );
    return this.buildDetails(this.findOrThrow(id));
  }

  submitFeedback(id: number, dto: FeedbackDto, user: AuthUser) {
    const request = this.findOrThrow(id);
    this.assertOwner(request, user);
    if (request.status !== RequestStatus.CLOSED) {
      throw new ConflictException('Feedback can only be submitted for a CLOSED request');
    }
    if (this.store.findFeedbackByRequestId(id)) {
      throw new ConflictException('Feedback has already been submitted for this request');
    }
    const feedback: FeedbackRecord = this.store.createFeedback({
      requestId: id,
      requesterId: user.userId,
      technicianId: request.assignedTechnicianId,
      rating: dto.rating,
      comment: dto.comment?.length ? dto.comment : null,
    });
    return feedback;
  }

  // -------------------------------------------------------------------------
  // Dispatcher operations
  // -------------------------------------------------------------------------

  assign(id: number, dto: AssignTechnicianDto, user: AuthUser) {
    const request = this.findOrThrow(id);
    if (request.status !== RequestStatus.OPEN) {
      throw new ConflictException('Only an OPEN request can be assigned');
    }

    const technician = this.store.findUserById(dto.technicianId);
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
      this.store.countActiveAssignmentsByTechnician(technician.id) >=
      MAX_ACTIVE_JOBS_PER_TECHNICIAN
    ) {
      throw new ConflictException(
        `Technician already has ${MAX_ACTIVE_JOBS_PER_TECHNICIAN} active jobs`,
      );
    }

    this.store.updateRequest(id, {
      status: RequestStatus.ASSIGNED,
      assignedTechnicianId: technician.id,
      updatedAt: new Date().toISOString(),
    });
    this.recordHistory(
      id,
      RequestStatus.OPEN,
      RequestStatus.ASSIGNED,
      user.userId,
      `Assigned to ${technician.fullName}`,
    );
    return this.buildDetails(this.findOrThrow(id));
  }

  // -------------------------------------------------------------------------
  // Technician operations
  // -------------------------------------------------------------------------

  start(id: number, user: AuthUser) {
    const request = this.findOrThrow(id);
    this.assertAssignedTechnician(request, user);
    if (request.status !== RequestStatus.ASSIGNED) {
      throw new ConflictException('Only an ASSIGNED request can be started');
    }
    this.store.updateRequest(id, {
      status: RequestStatus.IN_PROGRESS,
      updatedAt: new Date().toISOString(),
    });
    this.recordHistory(
      id,
      RequestStatus.ASSIGNED,
      RequestStatus.IN_PROGRESS,
      user.userId,
      null,
    );
    return this.buildDetails(this.findOrThrow(id));
  }

  resolve(id: number, dto: ResolveRequestDto, user: AuthUser) {
    const request = this.findOrThrow(id);
    this.assertAssignedTechnician(request, user);
    if (request.status !== RequestStatus.IN_PROGRESS) {
      throw new ConflictException(
        'Only an IN_PROGRESS request can be resolved; start the job first',
      );
    }
    this.store.updateRequest(id, {
      status: RequestStatus.RESOLVED,
      resolutionNote: dto.resolutionNote,
      updatedAt: new Date().toISOString(),
    });
    this.recordHistory(
      id,
      RequestStatus.IN_PROGRESS,
      RequestStatus.RESOLVED,
      user.userId,
      dto.resolutionNote,
    );
    return this.buildDetails(this.findOrThrow(id));
  }

  // -------------------------------------------------------------------------
  // Internals
  // -------------------------------------------------------------------------

  private findOrThrow(id: number): RequestRecord {
    const request = this.store.findRequestById(id);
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

  private recordHistory(
    requestId: number,
    fromStatus: RequestStatus | null,
    toStatus: RequestStatus,
    actorId: number,
    note: string | null,
  ): void {
    this.store.addHistory({
      requestId,
      fromStatus,
      toStatus,
      actorId,
      note,
    });
  }

  private buildDetails(request: RequestRecord) {
    const category = this.store.findCategoryById(request.categoryId);
    const requester = this.store.findUserById(request.requesterId);
    const technician = request.assignedTechnicianId
      ? this.store.findUserById(request.assignedTechnicianId)
      : undefined;
    const feedback = this.store.findFeedbackByRequestId(request.id);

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
      history: this.store.listHistoryByRequestId(request.id),
      isActive: ACTIVE_STATUSES.includes(request.status),
    };
  }
}
