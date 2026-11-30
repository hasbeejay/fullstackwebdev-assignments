import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { RequestStatus, ACTIVE_REQUEST_STATUSES, TECHNICIAN_WORKLOAD_STATUSES } from '../common/enums/request-status.enum';
import { Role } from '../common/enums/role.enum';
import { FIXFLOW_STORE } from '../storage/storage.constants';
import type {
  AssignmentRecord,
  FeedbackRecord,
  FixFlowStore,
  ServiceRequestRecord,
  StatusHistoryRecord,
} from '../storage/storage.types';
import { AssignTechnicianDto } from './dto/assign-technician.dto';
import { CreateRequestDto } from './dto/create-request.dto';
import { ListRequestsQueryDto } from './dto/list-requests-query.dto';
import { ReopenRequestDto } from './dto/reopen-request.dto';
import { ResolveRequestDto } from './dto/resolve-request.dto';
import { SubmitFeedbackDto } from './dto/submit-feedback.dto';
import { UpdateRequestDto } from './dto/update-request.dto';

export interface RequestDetails {
  request: ServiceRequestRecord;
  assignment: AssignmentRecord | null;
  history: StatusHistoryRecord[];
}

export interface PaginatedRequests {
  items: ServiceRequestRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const MAX_ACTIVE_REQUESTS_PER_REQUESTER = 5;
const MAX_ACTIVE_JOBS_PER_TECHNICIAN = 3;

@Injectable()
export class RequestsService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}

  async create(dto: CreateRequestDto, user: AuthenticatedUser): Promise<ServiceRequestRecord> {
    return this.store.runExclusive(() => {
      const category = this.store.findCategoryById(dto.categoryId);
      if (!category) {
        throw new NotFoundException(`Category ${dto.categoryId} not found`);
      }
      if (!category.active) {
        throw new BadRequestException('Category is inactive and cannot accept new requests');
      }

      if (this.countActiveForRequester(user.id) >= MAX_ACTIVE_REQUESTS_PER_REQUESTER) {
        throw new ConflictException(
          `Requester already has the maximum of ${MAX_ACTIVE_REQUESTS_PER_REQUESTER} active requests`,
        );
      }

      const request = this.store.createRequest({
        title: dto.title,
        description: dto.description,
        categoryId: dto.categoryId,
        building: dto.building,
        room: dto.room,
        priority: dto.priority,
        requesterId: user.id,
      });

      this.store.addStatusHistory({
        requestId: request.id,
        oldStatus: null,
        newStatus: RequestStatus.OPEN,
        actorId: user.id,
        note: 'Request created',
      });

      return request;
    });
  }

  list(query: ListRequestsQueryDto, user: AuthenticatedUser): PaginatedRequests {
    // Scope first: totals and pagination are calculated only over records the
    // caller is allowed to see.
    const scoped = this.store.listRequests().filter((request) => {
      switch (user.role) {
        case Role.DISPATCHER:
          return true;
        case Role.REQUESTER:
          return request.requesterId === user.id;
        case Role.TECHNICIAN:
          return request.assignedTechnicianId === user.id;
        default:
          return false;
      }
    });

    const search = query.search ? query.search.trim().toLowerCase() : undefined;
    const filtered = scoped.filter((request) => {
      if (search && !request.title.toLowerCase().includes(search)) {
        return false;
      }
      if (query.categoryId !== undefined && request.categoryId !== query.categoryId) {
        return false;
      }
      if (query.status !== undefined && request.status !== query.status) {
        return false;
      }
      if (query.priority !== undefined && request.priority !== query.priority) {
        return false;
      }
      return true;
    });

    // Newest first, ID descending as the tie-breaker for stable ordering.
    filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id);

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const total = filtered.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
    const start = (page - 1) * limit;

    return {
      items: filtered.slice(start, start + limit),
      pagination: { page, limit, total, totalPages },
    };
  }

  getDetails(id: number, user: AuthenticatedUser): RequestDetails {
    const request = this.getRequestOrThrow(id);
    this.assertCanView(request, user);

    const history = this.store
      .listStatusHistoryByRequestId(id)
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime() || a.id - b.id);

    return {
      request,
      assignment: this.store.findAssignmentByRequestId(id) ?? null,
      history,
    };
  }

  async update(id: number, dto: UpdateRequestDto, user: AuthenticatedUser): Promise<ServiceRequestRecord> {
    const hasField =
      dto.title !== undefined ||
      dto.description !== undefined ||
      dto.categoryId !== undefined ||
      dto.building !== undefined ||
      dto.room !== undefined ||
      dto.priority !== undefined;

    if (!hasField) {
      throw new BadRequestException('Update body must contain at least one editable field');
    }

    return this.store.runExclusive(() => {
      const request = this.getRequestOrThrow(id);
      this.assertOwner(request, user);

      if (request.status !== RequestStatus.OPEN) {
        throw new ConflictException('Only OPEN requests can be edited');
      }

      if (dto.categoryId !== undefined) {
        const category = this.store.findCategoryById(dto.categoryId);
        if (!category) {
          throw new NotFoundException(`Category ${dto.categoryId} not found`);
        }
        if (!category.active) {
          throw new BadRequestException('Category is inactive and cannot be selected');
        }
      }

      const patch: Partial<
        Pick<ServiceRequestRecord, 'title' | 'description' | 'categoryId' | 'building' | 'room' | 'priority'>
      > = {};
      if (dto.title !== undefined) patch.title = dto.title;
      if (dto.description !== undefined) patch.description = dto.description;
      if (dto.categoryId !== undefined) patch.categoryId = dto.categoryId;
      if (dto.building !== undefined) patch.building = dto.building;
      if (dto.room !== undefined) patch.room = dto.room;
      if (dto.priority !== undefined) patch.priority = dto.priority;

      const updated = this.store.updateRequest(id, patch);
      if (!updated) {
        throw new NotFoundException(`Request ${id} not found`);
      }
      return updated;
    });
  }

  async cancel(id: number, user: AuthenticatedUser): Promise<ServiceRequestRecord> {
    return this.store.runExclusive(() => {
      const request = this.getRequestOrThrow(id);
      this.assertOwner(request, user);

      if (request.status !== RequestStatus.OPEN) {
        throw new ConflictException('Only OPEN requests can be cancelled');
      }

      const updated = this.transition(request, RequestStatus.CANCELLED, user.id, 'Cancelled by requester');
      return updated;
    });
  }

  async assign(id: number, dto: AssignTechnicianDto, user: AuthenticatedUser): Promise<ServiceRequestRecord> {
    return this.store.runExclusive(() => {
      const request = this.getRequestOrThrow(id);

      if (request.status !== RequestStatus.OPEN) {
        throw new ConflictException(`Request in status ${request.status} cannot be assigned`);
      }

      const technician = this.store.findUserById(dto.technicianId);
      if (!technician) {
        throw new NotFoundException(`Technician ${dto.technicianId} not found`);
      }
      if (technician.role !== Role.TECHNICIAN) {
        throw new BadRequestException('The selected user is not a technician');
      }
      if (!technician.supportedCategoryIds.includes(request.categoryId)) {
        throw new BadRequestException('Technician does not support the request category');
      }
      if (this.countTechnicianWorkload(technician.id) >= MAX_ACTIVE_JOBS_PER_TECHNICIAN) {
        throw new ConflictException(
          `Technician already has the maximum of ${MAX_ACTIVE_JOBS_PER_TECHNICIAN} assigned or in-progress jobs`,
        );
      }

      const assignment = this.store.createAssignment({
        requestId: request.id,
        technicianId: technician.id,
        assignedById: user.id,
      });

      const updated = this.transition(
        request,
        RequestStatus.ASSIGNED,
        user.id,
        `Assigned to ${technician.fullName} (assignment ${assignment.id})`,
        { assignedTechnicianId: technician.id },
      );

      return updated;
    });
  }

  async start(id: number, user: AuthenticatedUser): Promise<ServiceRequestRecord> {
    return this.store.runExclusive(() => {
      const request = this.getRequestOrThrow(id);
      this.assertAssignedTechnician(request, user);

      if (request.status !== RequestStatus.ASSIGNED) {
        throw new ConflictException(`Request in status ${request.status} cannot be started`);
      }

      return this.transition(request, RequestStatus.IN_PROGRESS, user.id, 'Work started');
    });
  }

  async resolve(id: number, dto: ResolveRequestDto, user: AuthenticatedUser): Promise<ServiceRequestRecord> {
    return this.store.runExclusive(() => {
      const request = this.getRequestOrThrow(id);
      this.assertAssignedTechnician(request, user);

      if (request.status !== RequestStatus.IN_PROGRESS) {
        throw new ConflictException('Work must be IN_PROGRESS before it can be resolved');
      }

      return this.transition(request, RequestStatus.RESOLVED, user.id, dto.resolutionNote, {
        finalResolvedByTechnicianId: user.id,
      });
    });
  }

  async close(id: number, user: AuthenticatedUser): Promise<ServiceRequestRecord> {
    return this.store.runExclusive(() => {
      const request = this.getRequestOrThrow(id);
      this.assertOwner(request, user);

      if (request.status !== RequestStatus.RESOLVED) {
        throw new ConflictException('Only RESOLVED requests can be closed');
      }

      return this.transition(request, RequestStatus.CLOSED, user.id, 'Completion confirmed by requester');
    });
  }

  async reopen(id: number, dto: ReopenRequestDto, user: AuthenticatedUser): Promise<ServiceRequestRecord> {
    return this.store.runExclusive(() => {
      const request = this.getRequestOrThrow(id);
      this.assertOwner(request, user);

      if (request.status !== RequestStatus.RESOLVED) {
        throw new ConflictException('Only RESOLVED requests can be reopened');
      }

      // RESOLVED is an active status, so a requester already at the five-active
      // ceiling must close/cancel something before reopening (per assignment rule).
      if (this.countActiveForRequester(request.requesterId) >= MAX_ACTIVE_REQUESTS_PER_REQUESTER) {
        throw new ConflictException(
          `Requester already has the maximum of ${MAX_ACTIVE_REQUESTS_PER_REQUESTER} active requests; reopen would exceed the limit`,
        );
      }

      this.store.clearAssignmentByRequestId(request.id);

      return this.transition(request, RequestStatus.OPEN, user.id, dto.reason, {
        assignedTechnicianId: null,
        finalResolvedByTechnicianId: null,
      });
    });
  }

  async submitFeedback(id: number, dto: SubmitFeedbackDto, user: AuthenticatedUser): Promise<FeedbackRecord> {
    return this.store.runExclusive(() => {
      const request = this.getRequestOrThrow(id);
      this.assertOwner(request, user);

      if (request.status !== RequestStatus.CLOSED) {
        throw new ConflictException('Feedback can only be submitted for a CLOSED request');
      }
      if (this.store.findFeedbackByRequestId(id)) {
        throw new ConflictException('Feedback has already been submitted for this request');
      }
      if (request.finalResolvedByTechnicianId === null) {
        throw new ConflictException('Request has no technician to attribute feedback to');
      }

      const comment = dto.comment && dto.comment.length > 0 ? dto.comment : null;
      return this.store.createFeedback({
        requestId: request.id,
        requesterId: request.requesterId,
        technicianId: request.finalResolvedByTechnicianId,
        rating: dto.rating,
        comment,
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  private getRequestOrThrow(id: number): ServiceRequestRecord {
    const request = this.store.findRequestById(id);
    if (!request) {
      throw new NotFoundException(`Request ${id} not found`);
    }
    return request;
  }

  private assertCanView(request: ServiceRequestRecord, user: AuthenticatedUser): void {
    if (user.role === Role.DISPATCHER) {
      return;
    }
    if (user.role === Role.REQUESTER && request.requesterId === user.id) {
      return;
    }
    if (user.role === Role.TECHNICIAN && request.assignedTechnicianId === user.id) {
      return;
    }
    throw new ForbiddenException('You do not have access to this request');
  }

  private assertOwner(request: ServiceRequestRecord, user: AuthenticatedUser): void {
    if (request.requesterId !== user.id) {
      throw new ForbiddenException('Only the owning requester can perform this action');
    }
  }

  private assertAssignedTechnician(request: ServiceRequestRecord, user: AuthenticatedUser): void {
    if (request.assignedTechnicianId !== user.id) {
      throw new ForbiddenException('Only the assigned technician can perform this action');
    }
  }

  private countActiveForRequester(requesterId: number): number {
    return this.store
      .listRequests()
      .filter((request) => request.requesterId === requesterId && ACTIVE_REQUEST_STATUSES.has(request.status))
      .length;
  }

  private countTechnicianWorkload(technicianId: number): number {
    return this.store
      .listRequests()
      .filter(
        (request) =>
          request.assignedTechnicianId === technicianId &&
          TECHNICIAN_WORKLOAD_STATUSES.has(request.status),
      )
      .length;
  }

  private transition(
    request: ServiceRequestRecord,
    newStatus: RequestStatus,
    actorId: number,
    note: string | null,
    extra: Partial<
      Pick<ServiceRequestRecord, 'assignedTechnicianId' | 'finalResolvedByTechnicianId'>
    > = {},
  ): ServiceRequestRecord {
    const updated = this.store.updateRequest(request.id, {
      ...extra,
      status: newStatus,
    });
    if (!updated) {
      throw new NotFoundException(`Request ${request.id} not found`);
    }

    this.store.addStatusHistory({
      requestId: request.id,
      oldStatus: request.status,
      newStatus,
      actorId,
      note,
    });

    return updated;
  }
}
