"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PostgresStorage = void 0;
const typeorm_1 = require("typeorm");
const entities_1 = require("./entities");
const orm_entities_1 = require("./orm.entities");
const WRITE_LOCK_KEY = 741852963;
class PostgresStorage {
    constructor(manager) {
        this.manager = manager;
    }
    async onModuleDestroy() {
        if (!this.manager.queryRunner && this.manager.connection.isInitialized) {
            await this.manager.connection.destroy();
        }
    }
    async withTransaction(work) {
        if (this.manager.queryRunner?.isTransactionActive)
            return work(this);
        return this.manager.transaction(async (manager) => {
            await manager.query('SELECT pg_advisory_xact_lock($1)', [WRITE_LOCK_KEY]);
            return work(new PostgresStorage(manager));
        });
    }
    async reset() {
        await this.manager.query(`TRUNCATE TABLE feedback, status_history, service_requests,
       user_supported_categories, users, categories RESTART IDENTITY CASCADE`);
    }
    get users() {
        return this.manager.getRepository(orm_entities_1.UserEntity);
    }
    get categories() {
        return this.manager.getRepository(orm_entities_1.CategoryEntity);
    }
    get requests() {
        return this.manager.getRepository(orm_entities_1.ServiceRequestEntity);
    }
    get history() {
        return this.manager.getRepository(orm_entities_1.StatusHistoryEntity);
    }
    get feedback() {
        return this.manager.getRepository(orm_entities_1.FeedbackEntity);
    }
    async createUser(input) {
        const { supportedCategoryIds = [], ...fields } = input;
        const { id } = await this.users.save(fields);
        if (supportedCategoryIds.length) {
            await this.manager.insert(orm_entities_1.UserCategoryEntity, [...new Set(supportedCategoryIds)].map((categoryId) => ({
                userId: id,
                categoryId,
            })));
        }
        return this.findUserById(id);
    }
    async loadUsers(where) {
        const users = await this.users.find({ where, order: { id: 'ASC' } });
        if (!users.length)
            return [];
        const links = await this.manager.find(orm_entities_1.UserCategoryEntity, {
            where: { userId: (0, typeorm_1.In)(users.map((user) => user.id)) },
            order: { categoryId: 'ASC' },
        });
        const categories = new Map();
        for (const { userId, categoryId } of links) {
            if (!categories.has(userId))
                categories.set(userId, []);
            categories.get(userId).push(categoryId);
        }
        return users.map((user) => ({
            ...user,
            supportedCategoryIds: categories.get(user.id) ?? [],
        }));
    }
    async findUserById(id) {
        return (await this.loadUsers({ id }))[0];
    }
    async findUserByEmail(email) {
        return (await this.loadUsers({ email }))[0];
    }
    listUsers() {
        return this.loadUsers({});
    }
    listTechnicians() {
        return this.loadUsers({ role: entities_1.Role.TECHNICIAN });
    }
    async createCategory(input) {
        const { id } = await this.categories.save({ ...input });
        return this.categories.findOneByOrFail({ id });
    }
    async findCategoryById(id) {
        return (await this.categories.findOneBy({ id })) ?? undefined;
    }
    async findCategoryByName(name) {
        return ((await this.categories.findOneBy({
            name: (0, typeorm_1.Raw)((column) => `LOWER(${column}) = LOWER(:name)`, { name }),
        })) ?? undefined);
    }
    listCategories(activeOnly = false) {
        return this.categories.find({
            where: activeOnly ? { active: true } : {},
            order: { id: 'ASC' },
        });
    }
    async updateCategory(id, patch) {
        await this.categories.update(id, { ...patch, updatedAt: () => 'NOW()' });
        return this.categories.findOneByOrFail({ id });
    }
    async createRequest(input) {
        const { id } = await this.requests.save({ ...input });
        return this.requests.findOneByOrFail({ id });
    }
    async findRequestById(id) {
        return (await this.requests.findOneBy({ id })) ?? undefined;
    }
    listRequests(filter = {}) {
        const { search, technicianId, categoryId, status, priority, requesterId } = filter;
        return this.requests.find({
            where: {
                ...(categoryId !== undefined && { categoryId }),
                ...(status !== undefined && { status }),
                ...(priority !== undefined && { priority }),
                ...(requesterId !== undefined && { requesterId }),
                ...(technicianId !== undefined && {
                    assignedTechnicianId: technicianId,
                }),
                ...(search && {
                    title: (0, typeorm_1.ILike)('%' + search.replace(/[\\%_]/g, '\\$&') + '%'),
                }),
            },
            order: { createdAt: 'DESC', id: 'DESC' },
        });
    }
    async updateRequest(id, patch) {
        await this.requests.update(id, {
            ...patch,
            updatedAt: patch.updatedAt ?? (() => 'NOW()'),
        });
        return this.requests.findOneByOrFail({ id });
    }
    countActiveRequestsByRequester(requesterId) {
        return this.requests.countBy({ requesterId, status: (0, typeorm_1.In)(entities_1.ACTIVE_STATUSES) });
    }
    countActiveAssignmentsByTechnician(assignedTechnicianId) {
        return this.requests.countBy({
            assignedTechnicianId,
            status: (0, typeorm_1.In)([entities_1.RequestStatus.ASSIGNED, entities_1.RequestStatus.IN_PROGRESS]),
        });
    }
    async addHistory(input) {
        const { id } = await this.history.save({ ...input });
        return this.history.findOneByOrFail({ id });
    }
    listHistoryByRequestId(requestId) {
        return this.history.find({ where: { requestId }, order: { id: 'ASC' } });
    }
    async createFeedback(input) {
        const { id } = await this.feedback.save({ ...input });
        return this.feedback.findOneByOrFail({ id });
    }
    async findFeedbackByRequestId(requestId) {
        return (await this.feedback.findOneBy({ requestId })) ?? undefined;
    }
    listFeedback() {
        return this.feedback.find({ order: { id: 'ASC' } });
    }
}
exports.PostgresStorage = PostgresStorage;
//# sourceMappingURL=postgres.storage.js.map