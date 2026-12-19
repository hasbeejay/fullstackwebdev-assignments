"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RequestsService = void 0;
const common_1 = require("@nestjs/common");
const entities_1 = require("../storage/entities");
const storage_tokens_1 = require("../storage/storage.tokens");
const MAX_ACTIVE_REQUESTS = 5;
const MAX_ACTIVE_JOBS_PER_TECHNICIAN = 3;
let RequestsService = class RequestsService {
    constructor(store) {
        this.store = store;
    }
    async list(query, user) {
        const scope = user.role === entities_1.Role.REQUESTER
            ? { requesterId: user.userId }
            : user.role === entities_1.Role.TECHNICIAN
                ? { technicianId: user.userId }
                : {};
        const filtered = await this.store.listRequests({
            search: query.search || undefined,
            categoryId: query.categoryId,
            status: query.status,
            priority: query.priority,
            ...scope,
        });
        filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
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
    async details(id, user) {
        const request = await this.findOrThrow(id);
        this.assertCanView(request, user);
        return this.buildDetails(request);
    }
    async create(dto, user) {
        return this.store.withTransaction(async (tx) => {
            const category = await tx.findCategoryById(dto.categoryId);
            if (!category)
                throw new common_1.NotFoundException('Category not found');
            if (!category.active) {
                throw new common_1.ConflictException('This category is inactive and cannot accept new requests');
            }
            if ((await tx.countActiveRequestsByRequester(user.userId)) >=
                MAX_ACTIVE_REQUESTS) {
                throw new common_1.ConflictException(`Requester already has ${MAX_ACTIVE_REQUESTS} active requests`);
            }
            const request = await tx.createRequest({
                requesterId: user.userId,
                title: dto.title,
                description: dto.description,
                categoryId: dto.categoryId,
                building: dto.building,
                room: dto.room,
                priority: dto.priority,
                status: entities_1.RequestStatus.OPEN,
            });
            await this.recordHistory(tx, request.id, null, entities_1.RequestStatus.OPEN, user.userId, 'Request created');
            return this.buildDetails(await this.findOrThrow(request.id, tx), tx);
        });
    }
    async update(id, dto, user) {
        return this.store.withTransaction(async (tx) => {
            const request = await this.findOrThrow(id, tx);
            this.assertOwner(request, user);
            if (Object.keys(dto ?? {}).length === 0) {
                throw new common_1.BadRequestException('Update body must contain at least one field');
            }
            if (request.status !== entities_1.RequestStatus.OPEN) {
                throw new common_1.ConflictException('Only an OPEN request can be edited');
            }
            if (dto.categoryId !== undefined) {
                const category = await tx.findCategoryById(dto.categoryId);
                if (!category)
                    throw new common_1.NotFoundException('Category not found');
                if (!category.active) {
                    throw new common_1.ConflictException('This category is inactive');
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
    async cancel(id, user) {
        return this.store.withTransaction(async (tx) => {
            const request = await this.findOrThrow(id, tx);
            this.assertOwner(request, user);
            if (request.status !== entities_1.RequestStatus.OPEN) {
                throw new common_1.ConflictException('Only an OPEN request can be cancelled');
            }
            await tx.updateRequest(id, {
                status: entities_1.RequestStatus.CANCELLED,
                updatedAt: new Date().toISOString(),
            });
            await this.recordHistory(tx, id, entities_1.RequestStatus.OPEN, entities_1.RequestStatus.CANCELLED, user.userId, 'Cancelled by requester');
            return this.buildDetails(await this.findOrThrow(id, tx), tx);
        });
    }
    async close(id, user) {
        return this.store.withTransaction(async (tx) => {
            const request = await this.findOrThrow(id, tx);
            this.assertOwner(request, user);
            if (request.status !== entities_1.RequestStatus.RESOLVED) {
                throw new common_1.ConflictException('Only a RESOLVED request can be closed');
            }
            await tx.updateRequest(id, {
                status: entities_1.RequestStatus.CLOSED,
                updatedAt: new Date().toISOString(),
            });
            await this.recordHistory(tx, id, entities_1.RequestStatus.RESOLVED, entities_1.RequestStatus.CLOSED, user.userId, 'Completion confirmed by requester');
            return this.buildDetails(await this.findOrThrow(id, tx), tx);
        });
    }
    async reopen(id, dto, user) {
        return this.store.withTransaction(async (tx) => {
            const request = await this.findOrThrow(id, tx);
            this.assertOwner(request, user);
            if (request.status !== entities_1.RequestStatus.RESOLVED) {
                throw new common_1.ConflictException('Only a RESOLVED request can be reopened');
            }
            if ((await tx.countActiveRequestsByRequester(user.userId)) >=
                MAX_ACTIVE_REQUESTS) {
                throw new common_1.ConflictException(`Cannot reopen: requester already has ${MAX_ACTIVE_REQUESTS} active requests`);
            }
            await tx.updateRequest(id, {
                status: entities_1.RequestStatus.OPEN,
                assignedTechnicianId: null,
                resolutionNote: null,
                updatedAt: new Date().toISOString(),
            });
            await this.recordHistory(tx, id, entities_1.RequestStatus.RESOLVED, entities_1.RequestStatus.OPEN, user.userId, dto.reason);
            return this.buildDetails(await this.findOrThrow(id, tx), tx);
        });
    }
    async submitFeedback(id, dto, user) {
        return this.store.withTransaction(async (tx) => {
            const request = await this.findOrThrow(id, tx);
            this.assertOwner(request, user);
            if (request.status !== entities_1.RequestStatus.CLOSED) {
                throw new common_1.ConflictException('Feedback can only be submitted for a CLOSED request');
            }
            if (await tx.findFeedbackByRequestId(id)) {
                throw new common_1.ConflictException('Feedback has already been submitted for this request');
            }
            const feedback = await tx.createFeedback({
                requestId: id,
                requesterId: user.userId,
                technicianId: request.assignedTechnicianId,
                rating: dto.rating,
                comment: dto.comment?.length ? dto.comment : null,
            });
            return feedback;
        });
    }
    async assign(id, dto, user) {
        return this.store.withTransaction(async (tx) => {
            const request = await this.findOrThrow(id, tx);
            if (request.status !== entities_1.RequestStatus.OPEN) {
                throw new common_1.ConflictException('Only an OPEN request can be assigned');
            }
            const technician = await tx.findUserById(dto.technicianId);
            if (!technician)
                throw new common_1.NotFoundException('Technician not found');
            if (technician.role !== entities_1.Role.TECHNICIAN) {
                throw new common_1.BadRequestException('The selected user is not a technician');
            }
            if (!technician.supportedCategoryIds.includes(request.categoryId)) {
                throw new common_1.ConflictException('The technician does not support this request category');
            }
            if ((await tx.countActiveAssignmentsByTechnician(technician.id)) >=
                MAX_ACTIVE_JOBS_PER_TECHNICIAN) {
                throw new common_1.ConflictException(`Technician already has ${MAX_ACTIVE_JOBS_PER_TECHNICIAN} active jobs`);
            }
            await tx.updateRequest(id, {
                status: entities_1.RequestStatus.ASSIGNED,
                assignedTechnicianId: technician.id,
                updatedAt: new Date().toISOString(),
            });
            await this.recordHistory(tx, id, entities_1.RequestStatus.OPEN, entities_1.RequestStatus.ASSIGNED, user.userId, `Assigned to ${technician.fullName}`);
            return this.buildDetails(await this.findOrThrow(id, tx), tx);
        });
    }
    async start(id, user) {
        return this.store.withTransaction(async (tx) => {
            const request = await this.findOrThrow(id, tx);
            this.assertAssignedTechnician(request, user);
            if (request.status !== entities_1.RequestStatus.ASSIGNED) {
                throw new common_1.ConflictException('Only an ASSIGNED request can be started');
            }
            await tx.updateRequest(id, {
                status: entities_1.RequestStatus.IN_PROGRESS,
                updatedAt: new Date().toISOString(),
            });
            await this.recordHistory(tx, id, entities_1.RequestStatus.ASSIGNED, entities_1.RequestStatus.IN_PROGRESS, user.userId, null);
            return this.buildDetails(await this.findOrThrow(id, tx), tx);
        });
    }
    async resolve(id, dto, user) {
        return this.store.withTransaction(async (tx) => {
            const request = await this.findOrThrow(id, tx);
            this.assertAssignedTechnician(request, user);
            if (request.status !== entities_1.RequestStatus.IN_PROGRESS) {
                throw new common_1.ConflictException('Only an IN_PROGRESS request can be resolved; start the job first');
            }
            await tx.updateRequest(id, {
                status: entities_1.RequestStatus.RESOLVED,
                resolutionNote: dto.resolutionNote,
                updatedAt: new Date().toISOString(),
            });
            await this.recordHistory(tx, id, entities_1.RequestStatus.IN_PROGRESS, entities_1.RequestStatus.RESOLVED, user.userId, dto.resolutionNote);
            return this.buildDetails(await this.findOrThrow(id, tx), tx);
        });
    }
    async findOrThrow(id, store = this.store) {
        const request = await store.findRequestById(id);
        if (!request)
            throw new common_1.NotFoundException('Service request not found');
        return request;
    }
    assertCanView(request, user) {
        if (user.role === entities_1.Role.DISPATCHER)
            return;
        if (user.role === entities_1.Role.REQUESTER && request.requesterId === user.userId)
            return;
        if (user.role === entities_1.Role.TECHNICIAN &&
            request.assignedTechnicianId === user.userId) {
            return;
        }
        throw new common_1.ForbiddenException('You are not allowed to access this request');
    }
    assertOwner(request, user) {
        if (request.requesterId !== user.userId) {
            throw new common_1.ForbiddenException('Only the request owner can perform this action');
        }
    }
    assertAssignedTechnician(request, user) {
        if (request.assignedTechnicianId !== user.userId) {
            throw new common_1.ForbiddenException('Only the assigned technician can perform this action');
        }
    }
    async recordHistory(store, requestId, fromStatus, toStatus, actorId, note) {
        await store.addHistory({
            requestId,
            fromStatus,
            toStatus,
            actorId,
            note,
        });
    }
    async buildDetails(request, store = this.store) {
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
            requester: requester ? (0, entities_1.toPublicUser)(requester) : null,
            assignment: technician
                ? {
                    technicianId: technician.id,
                    fullName: technician.fullName,
                    email: technician.email,
                }
                : null,
            feedback: feedback ?? null,
            history,
            isActive: entities_1.ACTIVE_STATUSES.includes(request.status),
        };
    }
};
exports.RequestsService = RequestsService;
exports.RequestsService = RequestsService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, common_1.Inject)(storage_tokens_1.FIXFLOW_STORE)),
    __metadata("design:paramtypes", [Object])
], RequestsService);
//# sourceMappingURL=requests.service.js.map