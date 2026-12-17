"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.InMemoryStorage = void 0;
const common_1 = require("@nestjs/common");
const entities_1 = require("./entities");
function clone(value) {
    return value === undefined ? value : structuredClone(value);
}
let InMemoryStorage = class InMemoryStorage {
    constructor() {
        this.users = new Map();
        this.categories = new Map();
        this.requests = new Map();
        this.history = new Map();
        this.feedback = new Map();
        this.nextUserId = 1;
        this.nextCategoryId = 1;
        this.nextRequestId = 1;
        this.nextHistoryId = 1;
        this.nextFeedbackId = 1;
        this.txQueue = Promise.resolve();
    }
    withTransaction(work) {
        const run = this.txQueue.then(() => work(this));
        this.txQueue = run.then(() => undefined, () => undefined);
        return run;
    }
    async reset() {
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
    async createUser(input) {
        const user = {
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
    async findUserById(id) {
        return clone(this.users.get(id));
    }
    async findUserByEmail(normalizedEmail) {
        for (const user of this.users.values()) {
            if (user.email === normalizedEmail)
                return clone(user);
        }
        return undefined;
    }
    async listUsers() {
        return clone([...this.users.values()]);
    }
    async listTechnicians() {
        return clone([...this.users.values()].filter((u) => u.role === entities_1.Role.TECHNICIAN));
    }
    async createCategory(input) {
        const now = new Date().toISOString();
        const category = {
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
    async findCategoryById(id) {
        return clone(this.categories.get(id));
    }
    async findCategoryByName(name) {
        const target = name.toLowerCase();
        for (const category of this.categories.values()) {
            if (category.name.toLowerCase() === target)
                return clone(category);
        }
        return undefined;
    }
    async listCategories(activeOnly = false) {
        const all = [...this.categories.values()];
        return clone(activeOnly ? all.filter((c) => c.active) : all);
    }
    async updateCategory(id, patch) {
        const current = this.categories.get(id);
        if (!current)
            throw new Error(`Category ${id} not found`);
        const updated = {
            ...current,
            ...patch,
            updatedAt: new Date().toISOString(),
        };
        this.categories.set(id, updated);
        return clone(updated);
    }
    async createRequest(input) {
        const now = new Date().toISOString();
        const request = {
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
    async findRequestById(id) {
        return clone(this.requests.get(id));
    }
    async listRequests(filter = {}) {
        const search = filter.search?.toLowerCase();
        return clone([...this.requests.values()].filter((request) => {
            if (search && !request.title.toLowerCase().includes(search))
                return false;
            if (filter.categoryId && request.categoryId !== filter.categoryId)
                return false;
            if (filter.status && request.status !== filter.status)
                return false;
            if (filter.priority && request.priority !== filter.priority)
                return false;
            if (filter.requesterId && request.requesterId !== filter.requesterId)
                return false;
            if (filter.technicianId &&
                request.assignedTechnicianId !== filter.technicianId) {
                return false;
            }
            return true;
        }));
    }
    async updateRequest(id, patch) {
        const current = this.requests.get(id);
        if (!current)
            throw new Error(`Request ${id} not found`);
        const updated = { ...current, ...patch };
        this.requests.set(id, updated);
        return clone(updated);
    }
    async countActiveRequestsByRequester(requesterId) {
        return [...this.requests.values()].filter((request) => request.requesterId === requesterId &&
            entities_1.ACTIVE_STATUSES.includes(request.status)).length;
    }
    async countActiveAssignmentsByTechnician(technicianId) {
        return [...this.requests.values()].filter((request) => request.assignedTechnicianId === technicianId &&
            (request.status === entities_1.RequestStatus.ASSIGNED ||
                request.status === entities_1.RequestStatus.IN_PROGRESS)).length;
    }
    async addHistory(input) {
        const entry = {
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
    async listHistoryByRequestId(requestId) {
        return clone([...this.history.values()]
            .filter((entry) => entry.requestId === requestId)
            .sort((a, b) => a.id - b.id));
    }
    async createFeedback(input) {
        const entry = {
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
    async findFeedbackByRequestId(requestId) {
        for (const entry of this.feedback.values()) {
            if (entry.requestId === requestId)
                return clone(entry);
        }
        return undefined;
    }
    async listFeedback() {
        return clone([...this.feedback.values()]);
    }
};
exports.InMemoryStorage = InMemoryStorage;
exports.InMemoryStorage = InMemoryStorage = __decorate([
    (0, common_1.Injectable)()
], InMemoryStorage);
//# sourceMappingURL=in-memory.storage.js.map