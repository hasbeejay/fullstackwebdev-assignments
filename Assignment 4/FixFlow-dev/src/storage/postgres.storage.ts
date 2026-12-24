import { OnModuleDestroy } from '@nestjs/common';
import { EntityManager, ILike, In, Raw } from 'typeorm';
import {
  ACTIVE_STATUSES,
  CategoryRecord,
  RequestRecord,
  RequestStatus,
  Role,
  UserRecord,
} from './entities';
import {
  CategoryEntity,
  FeedbackEntity,
  ServiceRequestEntity,
  StatusHistoryEntity,
  UserCategoryEntity,
  UserEntity,
} from './orm.entities';
import {
  CreateCategoryInput,
  CreateFeedbackInput,
  CreateHistoryInput,
  CreateRequestInput,
  CreateUserInput,
  FixFlowStore,
  ListRequestsFilter,
} from './storage.contract';

const WRITE_LOCK_KEY = 741852963;

export class PostgresStorage implements FixFlowStore, OnModuleDestroy {
  constructor(private readonly manager: EntityManager) {}

  async onModuleDestroy() {
    if (!this.manager.queryRunner && this.manager.connection.isInitialized) {
      await this.manager.connection.destroy();
    }
  }

  async withTransaction<T>(
    work: (store: FixFlowStore) => Promise<T>,
  ): Promise<T> {
    if (this.manager.queryRunner?.isTransactionActive) return work(this);
    return this.manager.transaction(async (manager) => {
      // Serialize business-rule checks and writes on the same connection.
      await manager.query('SELECT pg_advisory_xact_lock($1)', [WRITE_LOCK_KEY]);
      return work(new PostgresStorage(manager));
    });
  }

  async reset(): Promise<void> {
    await this.manager.query(
      `TRUNCATE TABLE feedback, status_history, service_requests,
       user_supported_categories, users, categories RESTART IDENTITY CASCADE`,
    );
  }

  private get users() {
    return this.manager.getRepository(UserEntity);
  }
  private get categories() {
    return this.manager.getRepository(CategoryEntity);
  }
  private get requests() {
    return this.manager.getRepository(ServiceRequestEntity);
  }
  private get history() {
    return this.manager.getRepository(StatusHistoryEntity);
  }
  private get feedback() {
    return this.manager.getRepository(FeedbackEntity);
  }

  async createUser(input: CreateUserInput): Promise<UserRecord> {
    const { supportedCategoryIds = [], ...fields } = input;
    const { id } = await this.users.save(fields);
    if (supportedCategoryIds.length) {
      await this.manager.insert(
        UserCategoryEntity,
        [...new Set(supportedCategoryIds)].map((categoryId) => ({
          userId: id,
          categoryId,
        })),
      );
    }
    return this.findUserById(id);
  }

  private async loadUsers(where: Partial<UserEntity>): Promise<UserRecord[]> {
    const users = await this.users.find({ where, order: { id: 'ASC' } });
    if (!users.length) return [];
    const links = await this.manager.find(UserCategoryEntity, {
      where: { userId: In(users.map((user) => user.id)) },
      order: { categoryId: 'ASC' },
    });
    const categories = new Map<number, number[]>();
    for (const { userId, categoryId } of links) {
      if (!categories.has(userId)) categories.set(userId, []);
      categories.get(userId).push(categoryId);
    }
    return users.map((user) => ({
      ...user,
      supportedCategoryIds: categories.get(user.id) ?? [],
    }));
  }

  async findUserById(id: number) {
    return (await this.loadUsers({ id }))[0];
  }
  async findUserByEmail(email: string) {
    return (await this.loadUsers({ email }))[0];
  }
  listUsers() {
    return this.loadUsers({});
  }
  listTechnicians() {
    return this.loadUsers({ role: Role.TECHNICIAN });
  }

  async createCategory(input: CreateCategoryInput) {
    const { id } = await this.categories.save({ ...input });
    return this.categories.findOneByOrFail({ id });
  }

  async findCategoryById(id: number) {
    return (await this.categories.findOneBy({ id })) ?? undefined;
  }

  async findCategoryByName(name: string) {
    return (
      (await this.categories.findOneBy({
        name: Raw((column) => `LOWER(${column}) = LOWER(:name)`, { name }),
      })) ?? undefined
    );
  }

  listCategories(activeOnly = false) {
    return this.categories.find({
      where: activeOnly ? { active: true } : {},
      order: { id: 'ASC' },
    });
  }

  async updateCategory(
    id: number,
    patch: Partial<Pick<CategoryRecord, 'name' | 'description' | 'active'>>,
  ) {
    await this.categories.update(id, { ...patch, updatedAt: () => 'NOW()' });
    return this.categories.findOneByOrFail({ id });
  }

  async createRequest(input: CreateRequestInput) {
    const { id } = await this.requests.save({ ...input });
    return this.requests.findOneByOrFail({ id });
  }

  async findRequestById(id: number) {
    return (await this.requests.findOneBy({ id })) ?? undefined;
  }

  listRequests(filter: ListRequestsFilter = {}) {
    const { search, technicianId, categoryId, status, priority, requesterId } =
      filter;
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
          title: ILike('%' + search.replace(/[\\%_]/g, '\\$&') + '%'),
        }),
      },
      order: { createdAt: 'DESC', id: 'DESC' },
    });
  }

  async updateRequest(
    id: number,
    patch: Parameters<FixFlowStore['updateRequest']>[1],
  ): Promise<RequestRecord> {
    await this.requests.update(id, {
      ...patch,
      updatedAt: patch.updatedAt ?? (() => 'NOW()'),
    });
    return this.requests.findOneByOrFail({ id });
  }

  countActiveRequestsByRequester(requesterId: number) {
    return this.requests.countBy({ requesterId, status: In(ACTIVE_STATUSES) });
  }

  countActiveAssignmentsByTechnician(assignedTechnicianId: number) {
    return this.requests.countBy({
      assignedTechnicianId,
      status: In([RequestStatus.ASSIGNED, RequestStatus.IN_PROGRESS]),
    });
  }

  async addHistory(input: CreateHistoryInput) {
    const { id } = await this.history.save({ ...input });
    return this.history.findOneByOrFail({ id });
  }

  listHistoryByRequestId(requestId: number) {
    return this.history.find({ where: { requestId }, order: { id: 'ASC' } });
  }

  async createFeedback(input: CreateFeedbackInput) {
    const { id } = await this.feedback.save({ ...input });
    return this.feedback.findOneByOrFail({ id });
  }

  async findFeedbackByRequestId(requestId: number) {
    return (await this.feedback.findOneBy({ requestId })) ?? undefined;
  }

  listFeedback() {
    return this.feedback.find({ order: { id: 'ASC' } });
  }
}
