import { Inject, Injectable, OnModuleDestroy, Optional } from '@nestjs/common';
import { readFileSync } from 'fs';
import { join } from 'path';
import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';
import {
  ACTIVE_STATUSES,
  CategoryRecord,
  FeedbackRecord,
  Priority,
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

const DEFAULT_DATABASE_URL =
  'postgresql://fixflow_user:fixflow_password@localhost:5432/fixflow';

/** Serializes all write transactions so check-and-update stays indivisible. */
const WRITE_LOCK_KEY = 741852963;

interface UserRow extends QueryResultRow {
  id: number;
  full_name: string;
  email: string;
  password_hash: string;
  role: Role;
  supported_category_ids: number[] | null;
  created_at: Date;
}

interface CategoryRow extends QueryResultRow {
  id: number;
  name: string;
  description: string;
  active: boolean;
  created_at: Date;
  updated_at: Date;
}

interface RequestRow extends QueryResultRow {
  id: number;
  requester_id: number;
  title: string;
  description: string;
  category_id: number;
  building: string;
  room: string;
  priority: Priority;
  status: RequestStatus;
  assigned_technician_id: number | null;
  resolution_note: string | null;
  created_at: Date;
  updated_at: Date;
}

interface HistoryRow extends QueryResultRow {
  id: number;
  request_id: number;
  from_status: RequestStatus | null;
  to_status: RequestStatus;
  actor_id: number;
  note: string | null;
  created_at: Date;
}

interface FeedbackRow extends QueryResultRow {
  id: number;
  request_id: number;
  requester_id: number;
  technician_id: number | null;
  rating: number;
  comment: string | null;
  created_at: Date;
}

const USER_SELECT = `
  SELECT u.id, u.full_name, u.email, u.password_hash, u.role, u.created_at,
         COALESCE((
           SELECT array_agg(usc.category_id ORDER BY usc.category_id)
           FROM user_supported_categories usc
           WHERE usc.user_id = u.id
         ), '{}') AS supported_category_ids
  FROM users u
`;

function iso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function mapUser(row: UserRow): UserRecord {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    supportedCategoryIds: row.supported_category_ids ?? [],
    createdAt: iso(row.created_at),
  };
}

function mapCategory(row: CategoryRow): CategoryRecord {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    active: row.active,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

function mapRequest(row: RequestRow): RequestRecord {
  return {
    id: row.id,
    requesterId: row.requester_id,
    title: row.title,
    description: row.description,
    categoryId: row.category_id,
    building: row.building,
    room: row.room,
    priority: row.priority,
    status: row.status,
    assignedTechnicianId: row.assigned_technician_id,
    resolutionNote: row.resolution_note,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

function mapHistory(row: HistoryRow): StatusHistoryRecord {
  return {
    id: row.id,
    requestId: row.request_id,
    fromStatus: row.from_status,
    toStatus: row.to_status,
    actorId: row.actor_id,
    note: row.note,
    createdAt: iso(row.created_at),
  };
}

function mapFeedback(row: FeedbackRow): FeedbackRecord {
  return {
    id: row.id,
    requestId: row.request_id,
    requesterId: row.requester_id,
    technicianId: row.technician_id,
    rating: row.rating,
    comment: row.comment,
    createdAt: iso(row.created_at),
  };
}

interface PostgresStorageOptions {
  pool: Pool;
  client: PoolClient;
  ready: Promise<void>;
}

const POSTGRES_STORAGE_OPTIONS = 'POSTGRES_STORAGE_OPTIONS';

/**
 * PostgreSQL implementation of FixFlowStore using the `pg` driver.
 * The schema in db/schema.sql is applied idempotently on first use.
 */
@Injectable()
export class PostgresStorage implements FixFlowStore, OnModuleDestroy {
  private readonly pool: Pool;
  private readonly client: PoolClient | null;
  private readonly ready: Promise<void>;
  private readonly ownsPool: boolean;

  constructor(
    @Optional()
    @Inject(POSTGRES_STORAGE_OPTIONS)
    options?: PostgresStorageOptions,
  ) {
    if (options) {
      this.pool = options.pool;
      this.client = options.client;
      this.ready = options.ready;
      this.ownsPool = false;
      return;
    }
    const connectionString = process.env.DATABASE_URL || DEFAULT_DATABASE_URL;
    this.pool = new Pool({
      connectionString,
      max: Number(process.env.PG_POOL_MAX) || 10,
    });
    this.client = null;
    this.ownsPool = true;
    this.ready = this.ensureSchema();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.ownsPool) {
      await this.pool.end();
    }
  }

  private async ensureSchema(): Promise<void> {
    const schemaPath = join(__dirname, '..', '..', 'db', 'schema.sql');
    const schema = readFileSync(schemaPath, 'utf8');
    await this.pool.query(schema);
  }

  private async query<R extends QueryResultRow>(
    text: string,
    params: unknown[] = [],
  ): Promise<QueryResult<R>> {
    await this.ready;
    return (this.client ?? this.pool).query<R>(text, params);
  }

  async withTransaction<T>(work: (store: FixFlowStore) => Promise<T>): Promise<T> {
    if (this.client) {
      return work(this);
    }
    await this.ready;
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock($1)', [WRITE_LOCK_KEY]);
      const txStore = new PostgresStorage({
        pool: this.pool,
        client,
        ready: Promise.resolve(),
      });
      const result = await work(txStore);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async reset(): Promise<void> {
    await this.ready;
    const runner = this.client ?? this.pool;
    await runner.query(
      `TRUNCATE TABLE feedback, status_history, service_requests,
       user_supported_categories, users, categories RESTART IDENTITY CASCADE`,
    );
  }

  // -------------------------------------------------------------------------
  // Users
  // -------------------------------------------------------------------------

  async createUser(input: CreateUserInput): Promise<UserRecord> {
    const inserted = await this.query<{ id: number }>(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [input.fullName, input.email, input.passwordHash, input.role],
    );
    const id = inserted.rows[0].id;
    for (const categoryId of input.supportedCategoryIds ?? []) {
      await this.query(
        `INSERT INTO user_supported_categories (user_id, category_id)
         VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [id, categoryId],
      );
    }
    const user = await this.findUserById(id);
    if (!user) throw new Error(`User ${id} not found after insert`);
    return user;
  }

  async findUserById(id: number): Promise<UserRecord | undefined> {
    const result = await this.query<UserRow>(
      `${USER_SELECT} WHERE u.id = $1`,
      [id],
    );
    return result.rows[0] ? mapUser(result.rows[0]) : undefined;
  }

  async findUserByEmail(normalizedEmail: string): Promise<UserRecord | undefined> {
    const result = await this.query<UserRow>(
      `${USER_SELECT} WHERE u.email = $1`,
      [normalizedEmail],
    );
    return result.rows[0] ? mapUser(result.rows[0]) : undefined;
  }

  async listUsers(): Promise<UserRecord[]> {
    const result = await this.query<UserRow>(`${USER_SELECT} ORDER BY u.id`);
    return result.rows.map(mapUser);
  }

  async listTechnicians(): Promise<UserRecord[]> {
    const result = await this.query<UserRow>(
      `${USER_SELECT} WHERE u.role = $1 ORDER BY u.id`,
      [Role.TECHNICIAN],
    );
    return result.rows.map(mapUser);
  }

  // -------------------------------------------------------------------------
  // Categories
  // -------------------------------------------------------------------------

  async createCategory(input: CreateCategoryInput): Promise<CategoryRecord> {
    const result = await this.query<CategoryRow>(
      `INSERT INTO categories (name, description, active)
       VALUES ($1, $2, $3) RETURNING *`,
      [input.name, input.description, input.active],
    );
    return mapCategory(result.rows[0]);
  }

  async findCategoryById(id: number): Promise<CategoryRecord | undefined> {
    const result = await this.query<CategoryRow>(
      `SELECT * FROM categories WHERE id = $1`,
      [id],
    );
    return result.rows[0] ? mapCategory(result.rows[0]) : undefined;
  }

  async findCategoryByName(name: string): Promise<CategoryRecord | undefined> {
    const result = await this.query<CategoryRow>(
      `SELECT * FROM categories WHERE LOWER(name) = LOWER($1) ORDER BY id LIMIT 1`,
      [name],
    );
    return result.rows[0] ? mapCategory(result.rows[0]) : undefined;
  }

  async listCategories(activeOnly = false): Promise<CategoryRecord[]> {
    const result = await this.query<CategoryRow>(
      activeOnly
        ? `SELECT * FROM categories WHERE active = TRUE ORDER BY id`
        : `SELECT * FROM categories ORDER BY id`,
    );
    return result.rows.map(mapCategory);
  }

  async updateCategory(
    id: number,
    patch: Partial<Pick<CategoryRecord, 'name' | 'description' | 'active'>>,
  ): Promise<CategoryRecord> {
    const current = await this.findCategoryById(id);
    if (!current) throw new Error(`Category ${id} not found`);
    const result = await this.query<CategoryRow>(
      `UPDATE categories
       SET name = $2, description = $3, active = $4, updated_at = NOW()
       WHERE id = $1 RETURNING *`,
      [
        id,
        patch.name ?? current.name,
        patch.description ?? current.description,
        patch.active ?? current.active,
      ],
    );
    return mapCategory(result.rows[0]);
  }

  // -------------------------------------------------------------------------
  // Requests
  // -------------------------------------------------------------------------

  async createRequest(input: CreateRequestInput): Promise<RequestRecord> {
    const result = await this.query<RequestRow>(
      `INSERT INTO service_requests
         (requester_id, title, description, category_id, building, room,
          priority, status, assigned_technician_id, resolution_note)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NULL, NULL)
       RETURNING *`,
      [
        input.requesterId,
        input.title,
        input.description,
        input.categoryId,
        input.building,
        input.room,
        input.priority,
        input.status,
      ],
    );
    return mapRequest(result.rows[0]);
  }

  async findRequestById(id: number): Promise<RequestRecord | undefined> {
    const result = await this.query<RequestRow>(
      `SELECT * FROM service_requests WHERE id = $1`,
      [id],
    );
    return result.rows[0] ? mapRequest(result.rows[0]) : undefined;
  }

  async listRequests(filter: ListRequestsFilter = {}): Promise<RequestRecord[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    const add = (sql: string, value: unknown) => {
      params.push(value);
      conditions.push(sql.replace('$?', `$${params.length}`));
    };

    if (filter.search) {
      const escaped = filter.search
        .toLowerCase()
        .replace(/[\\%_]/g, (match) => `\\${match}`);
      add(`title ILIKE $? ESCAPE '\\'`, `%${escaped}%`);
    }
    if (filter.categoryId !== undefined) add('category_id = $?', filter.categoryId);
    if (filter.status !== undefined) add('status = $?', filter.status);
    if (filter.priority !== undefined) add('priority = $?', filter.priority);
    if (filter.requesterId !== undefined) add('requester_id = $?', filter.requesterId);
    if (filter.technicianId !== undefined) {
      add('assigned_technician_id = $?', filter.technicianId);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await this.query<RequestRow>(
      `SELECT * FROM service_requests ${where} ORDER BY created_at DESC, id DESC`,
      params,
    );
    return result.rows.map(mapRequest);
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
    const columns: Record<string, string> = {
      title: 'title',
      description: 'description',
      categoryId: 'category_id',
      building: 'building',
      room: 'room',
      priority: 'priority',
      status: 'status',
      assignedTechnicianId: 'assigned_technician_id',
      resolutionNote: 'resolution_note',
      updatedAt: 'updated_at',
    };
    const sets: string[] = [];
    const params: unknown[] = [];
    for (const [key, column] of Object.entries(columns)) {
      if (key in patch) {
        params.push((patch as Record<string, unknown>)[key]);
        sets.push(`${column} = $${params.length}`);
      }
    }
    if (sets.length === 0) sets.push('updated_at = NOW()');
    params.push(id);
    const result = await this.query<RequestRow>(
      `UPDATE service_requests SET ${sets.join(', ')}
       WHERE id = $${params.length} RETURNING *`,
      params,
    );
    if (!result.rows[0]) throw new Error(`Request ${id} not found`);
    return mapRequest(result.rows[0]);
  }

  async countActiveRequestsByRequester(requesterId: number): Promise<number> {
    const result = await this.query<{ count: number }>(
      `SELECT COUNT(*)::int AS count FROM service_requests
       WHERE requester_id = $1 AND status = ANY($2::text[])`,
      [requesterId, ACTIVE_STATUSES],
    );
    return result.rows[0].count;
  }

  async countActiveAssignmentsByTechnician(technicianId: number): Promise<number> {
    const result = await this.query<{ count: number }>(
      `SELECT COUNT(*)::int AS count FROM service_requests
       WHERE assigned_technician_id = $1
         AND status IN ('ASSIGNED', 'IN_PROGRESS')`,
      [technicianId],
    );
    return result.rows[0].count;
  }

  // -------------------------------------------------------------------------
  // History
  // -------------------------------------------------------------------------

  async addHistory(input: CreateHistoryInput): Promise<StatusHistoryRecord> {
    const result = await this.query<HistoryRow>(
      `INSERT INTO status_history (request_id, from_status, to_status, actor_id, note)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [
        input.requestId,
        input.fromStatus,
        input.toStatus,
        input.actorId,
        input.note,
      ],
    );
    return mapHistory(result.rows[0]);
  }

  async listHistoryByRequestId(requestId: number): Promise<StatusHistoryRecord[]> {
    const result = await this.query<HistoryRow>(
      `SELECT * FROM status_history WHERE request_id = $1 ORDER BY id ASC`,
      [requestId],
    );
    return result.rows.map(mapHistory);
  }

  // -------------------------------------------------------------------------
  // Feedback
  // -------------------------------------------------------------------------

  async createFeedback(input: CreateFeedbackInput): Promise<FeedbackRecord> {
    const result = await this.query<FeedbackRow>(
      `INSERT INTO feedback (request_id, requester_id, technician_id, rating, comment)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [
        input.requestId,
        input.requesterId,
        input.technicianId,
        input.rating,
        input.comment,
      ],
    );
    return mapFeedback(result.rows[0]);
  }

  async findFeedbackByRequestId(requestId: number): Promise<FeedbackRecord | undefined> {
    const result = await this.query<FeedbackRow>(
      `SELECT * FROM feedback WHERE request_id = $1 LIMIT 1`,
      [requestId],
    );
    return result.rows[0] ? mapFeedback(result.rows[0]) : undefined;
  }

  async listFeedback(): Promise<FeedbackRecord[]> {
    const result = await this.query<FeedbackRow>(
      `SELECT * FROM feedback ORDER BY id ASC`,
    );
    return result.rows.map(mapFeedback);
  }
}
