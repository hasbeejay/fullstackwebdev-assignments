# FixFlow - Campus Maintenance and Service Dispatch System

**Student:** Haseeb Jalil  
**Class:** BSCS VA  
**Registration No.:** 241908  
**Course assignment:** Assignment 4 - FixFlow backend with TypeORM and PostgreSQL

FixFlow is a NestJS + TypeScript REST API for campus maintenance requests. Campus members
register as requesters, dispatchers assign eligible technicians, technicians do the work, and
the requester confirms completion and leaves feedback. Role permissions, ownership and the
allowed status transitions are enforced on the server.

Assignment 4 uses **TypeORM** repositories with PostgreSQL (`pg` driver). All application data
(users, categories, requests, status history and feedback) is stored in PostgreSQL, and the
deterministic Assignment 2 demo data is migrated/seeded into the database.

---

## 1. Tested versions

| Tool | Version used |
|---|---|
| Node.js | v24.22.0 |
| npm | 11.19.1 |
| NestJS | 10.4.22 (`@nestjs/*` 10.4.x) |
| TypeScript | 5.9.3 |
| Jest | 29.7.0 |
| PostgreSQL | 16 (`pg` 8.x driver) |

The application persists everything in PostgreSQL. The in-memory store is kept only for unit
tests and the `FIXFLOW_STORE` replacement demo.

---

## 2. Database setup and quick start

The local PostgreSQL server is available on `localhost:5432`. The FixFlow database and role
are already provisioned:

```sql
CREATE ROLE fixflow_user LOGIN PASSWORD 'fixflow_password';
CREATE DATABASE fixflow OWNER fixflow_user;
CREATE DATABASE fixflow_test OWNER fixflow_user;  -- used by e2e tests
```

TypeORM runs pending migrations before seeding or serving requests. Automatic schema synchronization is disabled.
The tables are `users`, `categories`, `user_supported_categories`, `service_requests`,
`status_history` and `feedback` with foreign keys, check constraints and indexes.

```bash
# 1. Install dependencies
npm install

# 2. Create local environment configuration
cp .env.example .env
# DATABASE_URL defaults to:
# postgresql://fixflow_user:fixflow_password@localhost:5432/fixflow

# 3. Apply migrations and seed only if empty
npm run migration:run
npm run migration:show
npm run seed

# 4. Start the API (also seeds automatically if the database is empty)
npm run start:dev
# or: npm run start
```

API base URL: `http://localhost:3000/api`  
Health check: `GET http://localhost:3000/api/health`

### Build and production run

```bash
npm run build
npm run start:prod
```

### Tests

```bash
npm test              # all tests (e2e + storage replacement)
npm run test:e2e      # 33 acceptance/e2e tests
npm run test:unit     # 2 FIXFLOW_STORE replacement tests
```

### Storage-provider replacement demonstration

```bash
npm run demo:store
```

This injects a `FakeStorage` class via the `FIXFLOW_STORE` token while reusing the real
`UsersService` unchanged. The same swap is covered by `test/storage-replacement.spec.ts`.

### Postman

1. Start the API.
2. Import `postman/FixFlow.postman_collection.json` and
   `postman/FixFlow.postman_environment.json`.
3. Select the **FixFlow Local** environment.
4. Run the collection/folders in order. Login requests save JWTs into environment variables;
   no real tokens are stored in the files.
5. Restart the API before re-running the whole collection so the in-memory workflow starts from
   the clean seed again (the reopen request expects request 4 to be RESOLVED).

---

## 3. Demo accounts and seed data

All demo accounts use password **`Passw0rd1`**.

| Role | Name | Email | Supported categories |
|---|---|---|---|
| REQUESTER | Amina Khan | `amina.requester@fixflow.test` | - |
| REQUESTER | Bilal Ahmed | `bilal.requester@fixflow.test` | - |
| TECHNICIAN | Usman Tariq (id 3) | `usman.tech@fixflow.test` | Electrical, IT Support |
| TECHNICIAN | Sana Iqbal (id 4) | `sana.tech@fixflow.test` | Plumbing, Furniture |
| TECHNICIAN | Hamza Ali (id 5) | `hamza.tech@fixflow.test` | All four categories |
| DISPATCHER | Nadia Malik (id 6) | `nadia.dispatcher@fixflow.test` | - |

Seed contents:

- 4 categories: Electrical (1), Plumbing (2), IT Support (3), Furniture (4)
- 6 users: 2 requesters, 3 technicians, 1 dispatcher
- 5 representative requests: OPEN, ASSIGNED, RESOLVED and CLOSED (with one feedback record)
- 13 status-history rows

> IDs above are deterministic for a fresh process because the store assigns sequential IDs.
> The Postman collection uses technician 3, category 1 and seeded request 4.

### Seed command and persistence behaviour

- The API seeds itself automatically on startup when `SEED_ON_START` is not `false` and the
  database has no users.
- `npm run seed` seeds the PostgreSQL database if it is empty and prints counts and demo
  accounts.
- `npm run seed:reset` truncates all tables (`RESTART IDENTITY`) and inserts the deterministic
  demo data, restoring IDs 1-6 for users, 1-4 for categories and 1-5 for requests.
- Data persists across API restarts. Set `SEED_ON_START=false` to disable auto-seeding.
- The e2e suite uses the separate `fixflow_test` database (override with `TEST_DATABASE_URL`)
  and resets it before each run.
- `InMemoryStorage` remains available for unit tests and the storage replacement demo.

---

## 4. API endpoints

All routes use the `/api` prefix. `Auth` means any valid JWT. "Owner" means the requester who
created the record; a valid role alone is never enough.

| Method | Route | Access | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | Register requester (always REQUESTER) |
| POST | `/auth/login` | Public | Login, returns JWT access token |
| GET | `/auth/me` | Auth | Current user profile |
| GET | `/categories` | Auth | List active categories |
| POST | `/categories` | Dispatcher | Create category |
| PATCH | `/categories/:id` | Dispatcher | Update or deactivate category |
| GET | `/users/technicians` | Dispatcher | Technicians with supported categories and workload |
| POST | `/requests` | Requester | Create request |
| GET | `/requests` | Auth, scoped | Filter/search/paginate requests |
| GET | `/requests/:id` | Auth, scoped | Details + assignment + chronological history |
| PATCH | `/requests/:id` | Requester, owner | Edit own OPEN request (descriptive fields only) |
| POST | `/requests/:id/cancel` | Requester, owner | Cancel own OPEN request |
| POST | `/requests/:id/assign` | Dispatcher | Assign eligible technician |
| POST | `/requests/:id/start` | Assigned technician | ASSIGNED -> IN_PROGRESS |
| POST | `/requests/:id/resolve` | Assigned technician | IN_PROGRESS -> RESOLVED |
| POST | `/requests/:id/close` | Requester, owner | RESOLVED -> CLOSED |
| POST | `/requests/:id/reopen` | Requester, owner | RESOLVED -> OPEN, clears assignment |
| POST | `/requests/:id/feedback` | Requester, owner | Rating 1-5 for CLOSED request |
| GET | `/dashboard` | Auth | Role-specific summary |
| GET | `/reports/technicians` | Dispatcher | Workload, feedback count and average rating |
| GET | `/health` | Public | Liveness check |

### Status machine

| From | To | Actor | Extra rule |
|---|---|---|---|
| - | OPEN | Owner (creation) | Max 5 active requests per requester |
| OPEN | ASSIGNED | Dispatcher | Technician exists, supports category, < 3 active jobs |
| OPEN | CANCELLED | Owner | - |
| ASSIGNED | IN_PROGRESS | Assigned technician | - |
| IN_PROGRESS | RESOLVED | Assigned technician | Resolution note 20-1000 chars |
| RESOLVED | CLOSED | Owner | Terminal |
| RESOLVED | OPEN | Owner | Reason 10-500 chars; active limit; assignment cleared |

`CLOSED` and `CANCELLED` are terminal. Every other transition is rejected with **409**.
Dedicated action endpoints are the only way to change status.

Active request = any status except `CLOSED` and `CANCELLED`. Technician active job =
`ASSIGNED` or `IN_PROGRESS`.

---

## 5. Sample payloads

### Register

```http
POST /api/auth/register
Content-Type: application/json

{
  "fullName": "Haseeb Jalil",
  "email": "Haseeb@Students.Example",
  "password": "Secret123"
}
```

201 response (email normalized, no hash):

```json
{
  "success": true,
  "data": {
    "user": {
      "id": 7,
      "fullName": "Haseeb Jalil",
      "email": "haseeb@students.example",
      "role": "REQUESTER",
      "supportedCategoryIds": [],
      "createdAt": "2026-11-30T15:00:00.000Z"
    }
  },
  "requestId": "2f5c..."
}
```

### Login

```http
POST /api/auth/login
Content-Type: application/json

{ "email": "amina.requester@fixflow.test", "password": "Passw0rd1" }
```

```json
{
  "success": true,
  "data": {
    "accessToken": "<jwt>",
    "user": { "id": 1, "fullName": "Amina Khan", "role": "REQUESTER", "...": "..." }
  },
  "requestId": "..."
}
```

### Create request (requester)

```http
POST /api/requests
Authorization: Bearer <requester-token>
Content-Type: application/json

{
  "title": "Projector will not turn on",
  "description": "The projector in Hall 3 has no power light and does not respond.",
  "categoryId": 3,
  "building": "Main Academic Block",
  "room": "Hall 3",
  "priority": "HIGH"
}
```

Server supplies `id`, `requesterId`, `status: "OPEN"`, `assignedTechnicianId: null`,
`resolutionNote: null`, timestamps and the creation history event.

### Assign (dispatcher)

```json
{ "technicianId": 3 }
```

### Resolve (assigned technician)

```json
{
  "resolutionNote": "Replaced the power cable and tested the projector for ten minutes."
}
```

### Reopen (owner)

```json
{ "reason": "The projector failed again during the next lecture." }
```

### Feedback (owner, CLOSED request)

```json
{ "rating": 5, "comment": "Fast response and a permanent fix." }
```

### List query parameters

```
GET /api/requests?search=projector&categoryId=3&status=OPEN&priority=HIGH&page=1&limit=10
```

- `search` is a case-insensitive title search.
- All filters combine with AND.
- Scoping happens before filtering, totals and pagination: requesters only see their own,
  technicians only currently assigned records, dispatchers all records.
- Defaults: `page=1`, `limit=10`; max `limit=50`.
- Sort: newest first by `createdAt`, then `id` descending as tie-breaker.
- Response:

```json
{
  "success": true,
  "data": {
    "items": [],
    "pagination": { "page": 1, "limit": 10, "total": 0, "totalPages": 0 }
  },
  "requestId": "..."
}
```

---

## 6. Validation and HTTP behaviour

Global `ValidationPipe` is configured with `transform: true`, `whitelist: true`,
`forbidNonWhitelisted: true`. Unknown body fields (including `role`, `status`,
`requesterId`, `assignedTechnicianId`, `history`, timestamps) return 400.

| Field | Rule |
|---|---|
| fullName | trimmed, 3-80 chars |
| email | valid email, trimmed + lowercased, unique |
| password | 8-72 chars, at least one letter and one digit, never trimmed |
| category name | trimmed, 3-50 chars, unique case-insensitively |
| category description | trimmed, 10-300 chars |
| category active | real boolean |
| request title | trimmed, 5-100 chars |
| request description | trimmed, 20-1000 chars |
| building | trimmed, 2-80 chars |
| room | trimmed, 1-30 chars |
| categoryId / technicianId | positive integer |
| priority | `LOW` / `MEDIUM` / `HIGH` |
| status filter | declared `RequestStatus` enum |
| resolutionNote | trimmed, 20-1000 chars |
| reopen reason | trimmed, 10-500 chars |
| rating | integer 1-5 |
| comment | optional, max 500 chars |
| page | integer >= 1, default 1 |
| limit | integer 1-50, default 10 |

Numeric route IDs use `ParseIntPipe`; `GET /api/requests/abc` returns 400 before the
controller executes. Fractions and malformed numeric query values are rejected.

Status codes:

- **201** resource created (register, create request/category, feedback)
- **200** reads and successful actions
- **400** invalid input / validation / malformed ID
- **401** missing, malformed, invalid or expired token
- **403** authenticated but wrong role or not the owner/assigned technician
- **404** resource does not exist
- **409** duplicates, capacity limits, unsupported category, invalid status transition

Existing but unauthorized records consistently return **403**. Errors use NestJS's standard
`{ statusCode, message, error }` shape and are never wrapped as success.

---

## 7. Architecture

```
src/
  auth/           AuthModule, controller, service, JWT guard, token service, DTOs
  users/          UsersModule, profile lookup and dispatcher technician list
  categories/     CategoriesModule + DTOs
  requests/       RequestsModule + workflow DTOs + workflow service
  reports/        ReportsModule, dashboard and technician reports
  storage/        StorageModule, FIXFLOW_STORE token, contract, PostgreSQL + in-memory stores
  seed/           deterministic seed data + startup SeedService
  common/         decorators, roles guard, middleware, response interceptor
  demo/           storage replacement demo script
  app.module.ts   module wiring + global middleware/interceptor
  main.ts         /api prefix, global ValidationPipe, CORS
```

- Controllers only handle HTTP concerns (routes, decorators, pipes).
- Services contain ownership checks, capacity checks and status rules.
- Shared storage is provided once by `StorageModule` and imported by feature modules.
  No service or repository is manually instantiated.
- `FIXFLOW_STORE` is a string token for the typed `FixFlowStore` contract.
  `StorageModule` binds it to `PostgresStorage`; tests/demo can rebind it to an in-memory fake.
- `src/storage/orm.entities.ts` maps all six tables. The storage factory initializes the DataSource and runs pending migrations.
- `src/migrations/1760000000000-InitialFixFlow.ts` creates the schema or adopts matching Assignment 3 tables without clearing data. `db/schema.sql` is the legacy snapshot only.
- Register future migration classes in `src/storage/data-source.ts`. Never edit an applied migration. `npm run migration:revert` undoes the latest migration; reverting the baseline drops all six tables, including adopted data. Use only on a disposable database.
- JWT secret and expiry come from environment variables (`JWT_SECRET`, `JWT_EXPIRES_IN`).
- `APP_GUARD` registers authentication then roles globally; `@Public()` opts out auth routes.
- `APP_INTERCEPTOR` wraps successful responses; exceptions bypass it.

### Request lifecycle

For `GET /api/requests/1` (protected route):

1. **Middleware** creates `requestId`, sets `X-Request-Id`, starts the timer and registers the
   `finish` logger. It also logs method/path/status/duration for failures.
2. **JwtAuthGuard** validates the bearer token. Missing/invalid/expired -> 401. Pipes, controller
   and interceptor are skipped.
3. **RolesGuard** checks `@Roles(...)`. Wrong role -> 403 before pipes/service.
4. **ResponseInterceptor** is entered (it wraps the stream returned by `next.handle()`).
5. **ValidationPipe** validates and transforms route params/query/body. Invalid -> 400; the
   interceptor's `map` never runs.
6. **Controller -> service** executes; ownership/scoping is checked inside `RequestsService`.
7. On success the interceptor's `map` wraps `{ success: true, data, requestId }` and preserves
   the status code. On an exception the error propagates unwrapped.
8. Middleware `finish` logs the final status code, including 400/401/403/409.

Because guards run before pipes, ownership rules that depend on route IDs are kept in the
service (no DTO or guard assumes the ID has already been transformed).

### Concurrency strategy

Every mutating workflow runs inside `FixFlowStore.withTransaction()`. `PostgresStorage`
opens a transaction and takes a PostgreSQL advisory transaction lock (`pg_advisory_xact_lock`),
so the service's "read -> check limits/status -> write -> append history" block is serialized
and indivisible even with concurrent HTTP requests. Failed checks roll back before any write,
so history is untouched.

This is demonstrated by e2e tests that fire competing HTTP requests with `Promise.all`:

- 3 existing + 3 concurrent creates => exactly 2 succeed, 1 returns 409, total remains 5.
- 4 concurrent assignments to the same technician => exactly 3 succeed, 1 returns 409.

---

## 8. Tests and evidence

`npm test` runs 36 tests:

- **33 e2e tests** covering registration/login, duplicate email, role escalation, invalid and
  expired JWTs, cross-role and cross-owner access, validation, malformed IDs, pagination,
  complete workflow, feedback and duplicates, dashboards, technician ratings, capacity limits,
  concurrent creation/assignment, reopen and reopen limit, category deactivation, search/filter
  combination, response wrapping, request IDs and failed-action immutability.
- **3 supporting tests**: 2 prove `FIXFLOW_STORE` can be rebound without editing
  `UsersService`, and 1 proves the seed produces identical stable IDs in a fresh store.

See:

- `docs/EVIDENCE.md` - commands, observed outputs and status codes.
- `docs/TEST-OUTPUT.txt` - captured Jest output.
- `docs/ARCHITECTURE-AND-LIFECYCLE.md` - concise submission explanation (max two pages).
- `VIVA.md` - viva/demo preparation, simple explanations and likely questions.

Postman collection: `postman/FixFlow.postman_collection.json`  
Environment template: `postman/FixFlow.postman_environment.json`

---

## 9. Known limitations

- Storage is PostgreSQL; data persists across restarts until `npm run seed:reset` is run.
- Concurrency safety is enforced by serialized PostgreSQL transactions (advisory lock), so it
  also holds across multiple API processes sharing the database.
- Reassignment after assignment is intentionally not supported (outside required scope).
- Refresh tokens/logout revocation are optional in the brief and are not implemented.
- Privileged accounts exist only through the seed; there is no public technician/dispatcher
  registration route.
- Technician supported categories are seed-managed; there is no endpoint to edit them.
- File/image attachments are not supported.
