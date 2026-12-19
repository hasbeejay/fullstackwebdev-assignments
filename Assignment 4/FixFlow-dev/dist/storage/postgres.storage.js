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
var PostgresStorage_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.PostgresStorage = void 0;
const common_1 = require("@nestjs/common");
const fs_1 = require("fs");
const path_1 = require("path");
const pg_1 = require("pg");
const entities_1 = require("./entities");
const DEFAULT_DATABASE_URL = 'postgresql://fixflow_user:fixflow_password@localhost:5432/fixflow';
const WRITE_LOCK_KEY = 741852963;
const USER_SELECT = `
  SELECT u.id, u.full_name, u.email, u.password_hash, u.role, u.created_at,
         COALESCE((
           SELECT array_agg(usc.category_id ORDER BY usc.category_id)
           FROM user_supported_categories usc
           WHERE usc.user_id = u.id
         ), '{}') AS supported_category_ids
  FROM users u
`;
function iso(value) {
    return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}
function mapUser(row) {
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
function mapCategory(row) {
    return {
        id: row.id,
        name: row.name,
        description: row.description,
        active: row.active,
        createdAt: iso(row.created_at),
        updatedAt: iso(row.updated_at),
    };
}
function mapRequest(row) {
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
function mapHistory(row) {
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
function mapFeedback(row) {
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
const POSTGRES_STORAGE_OPTIONS = 'POSTGRES_STORAGE_OPTIONS';
let PostgresStorage = PostgresStorage_1 = class PostgresStorage {
    constructor(options) {
        if (options) {
            this.pool = options.pool;
            this.client = options.client;
            this.ready = options.ready;
            this.ownsPool = false;
            return;
        }
        const connectionString = process.env.DATABASE_URL || DEFAULT_DATABASE_URL;
        this.pool = new pg_1.Pool({
            connectionString,
            max: Number(process.env.PG_POOL_MAX) || 10,
        });
        this.client = null;
        this.ownsPool = true;
        this.ready = this.ensureSchema();
    }
    async onModuleDestroy() {
        if (this.ownsPool) {
            await this.pool.end();
        }
    }
    async ensureSchema() {
        const schemaPath = (0, path_1.join)(__dirname, '..', '..', 'db', 'schema.sql');
        const schema = (0, fs_1.readFileSync)(schemaPath, 'utf8');
        await this.pool.query(schema);
    }
    async query(text, params = []) {
        await this.ready;
        return (this.client ?? this.pool).query(text, params);
    }
    async withTransaction(work) {
        if (this.client) {
            return work(this);
        }
        await this.ready;
        const client = await this.pool.connect();
        try {
            await client.query('BEGIN');
            await client.query('SELECT pg_advisory_xact_lock($1)', [WRITE_LOCK_KEY]);
            const txStore = new PostgresStorage_1({
                pool: this.pool,
                client,
                ready: Promise.resolve(),
            });
            const result = await work(txStore);
            await client.query('COMMIT');
            return result;
        }
        catch (error) {
            await client.query('ROLLBACK');
            throw error;
        }
        finally {
            client.release();
        }
    }
    async reset() {
        await this.ready;
        const runner = this.client ?? this.pool;
        await runner.query(`TRUNCATE TABLE feedback, status_history, service_requests,
       user_supported_categories, users, categories RESTART IDENTITY CASCADE`);
    }
    async createUser(input) {
        const inserted = await this.query(`INSERT INTO users (full_name, email, password_hash, role)
       VALUES ($1, $2, $3, $4) RETURNING id`, [input.fullName, input.email, input.passwordHash, input.role]);
        const id = inserted.rows[0].id;
        for (const categoryId of input.supportedCategoryIds ?? []) {
            await this.query(`INSERT INTO user_supported_categories (user_id, category_id)
         VALUES ($1, $2) ON CONFLICT DO NOTHING`, [id, categoryId]);
        }
        const user = await this.findUserById(id);
        if (!user)
            throw new Error(`User ${id} not found after insert`);
        return user;
    }
    async findUserById(id) {
        const result = await this.query(`${USER_SELECT} WHERE u.id = $1`, [id]);
        return result.rows[0] ? mapUser(result.rows[0]) : undefined;
    }
    async findUserByEmail(normalizedEmail) {
        const result = await this.query(`${USER_SELECT} WHERE u.email = $1`, [normalizedEmail]);
        return result.rows[0] ? mapUser(result.rows[0]) : undefined;
    }
    async listUsers() {
        const result = await this.query(`${USER_SELECT} ORDER BY u.id`);
        return result.rows.map(mapUser);
    }
    async listTechnicians() {
        const result = await this.query(`${USER_SELECT} WHERE u.role = $1 ORDER BY u.id`, [entities_1.Role.TECHNICIAN]);
        return result.rows.map(mapUser);
    }
    async createCategory(input) {
        const result = await this.query(`INSERT INTO categories (name, description, active)
       VALUES ($1, $2, $3) RETURNING *`, [input.name, input.description, input.active]);
        return mapCategory(result.rows[0]);
    }
    async findCategoryById(id) {
        const result = await this.query(`SELECT * FROM categories WHERE id = $1`, [id]);
        return result.rows[0] ? mapCategory(result.rows[0]) : undefined;
    }
    async findCategoryByName(name) {
        const result = await this.query(`SELECT * FROM categories WHERE LOWER(name) = LOWER($1) ORDER BY id LIMIT 1`, [name]);
        return result.rows[0] ? mapCategory(result.rows[0]) : undefined;
    }
    async listCategories(activeOnly = false) {
        const result = await this.query(activeOnly
            ? `SELECT * FROM categories WHERE active = TRUE ORDER BY id`
            : `SELECT * FROM categories ORDER BY id`);
        return result.rows.map(mapCategory);
    }
    async updateCategory(id, patch) {
        const current = await this.findCategoryById(id);
        if (!current)
            throw new Error(`Category ${id} not found`);
        const result = await this.query(`UPDATE categories
       SET name = $2, description = $3, active = $4, updated_at = NOW()
       WHERE id = $1 RETURNING *`, [
            id,
            patch.name ?? current.name,
            patch.description ?? current.description,
            patch.active ?? current.active,
        ]);
        return mapCategory(result.rows[0]);
    }
    async createRequest(input) {
        const result = await this.query(`INSERT INTO service_requests
         (requester_id, title, description, category_id, building, room,
          priority, status, assigned_technician_id, resolution_note)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NULL, NULL)
       RETURNING *`, [
            input.requesterId,
            input.title,
            input.description,
            input.categoryId,
            input.building,
            input.room,
            input.priority,
            input.status,
        ]);
        return mapRequest(result.rows[0]);
    }
    async findRequestById(id) {
        const result = await this.query(`SELECT * FROM service_requests WHERE id = $1`, [id]);
        return result.rows[0] ? mapRequest(result.rows[0]) : undefined;
    }
    async listRequests(filter = {}) {
        const conditions = [];
        const params = [];
        const add = (sql, value) => {
            params.push(value);
            conditions.push(sql.replace('$?', `$${params.length}`));
        };
        if (filter.search) {
            const escaped = filter.search
                .toLowerCase()
                .replace(/[\\%_]/g, (match) => `\\${match}`);
            add(`title ILIKE $? ESCAPE '\\'`, `%${escaped}%`);
        }
        if (filter.categoryId !== undefined)
            add('category_id = $?', filter.categoryId);
        if (filter.status !== undefined)
            add('status = $?', filter.status);
        if (filter.priority !== undefined)
            add('priority = $?', filter.priority);
        if (filter.requesterId !== undefined)
            add('requester_id = $?', filter.requesterId);
        if (filter.technicianId !== undefined) {
            add('assigned_technician_id = $?', filter.technicianId);
        }
        const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
        const result = await this.query(`SELECT * FROM service_requests ${where} ORDER BY created_at DESC, id DESC`, params);
        return result.rows.map(mapRequest);
    }
    async updateRequest(id, patch) {
        const columns = {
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
        const sets = [];
        const params = [];
        for (const [key, column] of Object.entries(columns)) {
            if (key in patch) {
                params.push(patch[key]);
                sets.push(`${column} = $${params.length}`);
            }
        }
        if (sets.length === 0)
            sets.push('updated_at = NOW()');
        params.push(id);
        const result = await this.query(`UPDATE service_requests SET ${sets.join(', ')}
       WHERE id = $${params.length} RETURNING *`, params);
        if (!result.rows[0])
            throw new Error(`Request ${id} not found`);
        return mapRequest(result.rows[0]);
    }
    async countActiveRequestsByRequester(requesterId) {
        const result = await this.query(`SELECT COUNT(*)::int AS count FROM service_requests
       WHERE requester_id = $1 AND status = ANY($2::text[])`, [requesterId, entities_1.ACTIVE_STATUSES]);
        return result.rows[0].count;
    }
    async countActiveAssignmentsByTechnician(technicianId) {
        const result = await this.query(`SELECT COUNT(*)::int AS count FROM service_requests
       WHERE assigned_technician_id = $1
         AND status IN ('ASSIGNED', 'IN_PROGRESS')`, [technicianId]);
        return result.rows[0].count;
    }
    async addHistory(input) {
        const result = await this.query(`INSERT INTO status_history (request_id, from_status, to_status, actor_id, note)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`, [
            input.requestId,
            input.fromStatus,
            input.toStatus,
            input.actorId,
            input.note,
        ]);
        return mapHistory(result.rows[0]);
    }
    async listHistoryByRequestId(requestId) {
        const result = await this.query(`SELECT * FROM status_history WHERE request_id = $1 ORDER BY id ASC`, [requestId]);
        return result.rows.map(mapHistory);
    }
    async createFeedback(input) {
        const result = await this.query(`INSERT INTO feedback (request_id, requester_id, technician_id, rating, comment)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`, [
            input.requestId,
            input.requesterId,
            input.technicianId,
            input.rating,
            input.comment,
        ]);
        return mapFeedback(result.rows[0]);
    }
    async findFeedbackByRequestId(requestId) {
        const result = await this.query(`SELECT * FROM feedback WHERE request_id = $1 LIMIT 1`, [requestId]);
        return result.rows[0] ? mapFeedback(result.rows[0]) : undefined;
    }
    async listFeedback() {
        const result = await this.query(`SELECT * FROM feedback ORDER BY id ASC`);
        return result.rows.map(mapFeedback);
    }
};
exports.PostgresStorage = PostgresStorage;
exports.PostgresStorage = PostgresStorage = PostgresStorage_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, common_1.Optional)()),
    __param(0, (0, common_1.Inject)(POSTGRES_STORAGE_OPTIONS)),
    __metadata("design:paramtypes", [Object])
], PostgresStorage);
//# sourceMappingURL=postgres.storage.js.map