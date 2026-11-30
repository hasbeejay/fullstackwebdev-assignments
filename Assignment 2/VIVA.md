# FixFlow - Viva Preparation Guide

**Haseeb Jalil - BSCS VA - 241908**

This file is a simple revision/demo sheet. It explains what was built, where each rule lives, and
short answers for likely viva questions. The detailed API reference is in `README.md`.

---

## 1. One-minute project explanation

"FixFlow is a NestJS REST API for campus maintenance. A requester registers and creates a service
request. A dispatcher assigns an eligible technician who supports that category and has fewer than
three active jobs. The technician starts and resolves the job with a resolution note. The requester
confirms completion, which closes the request, and can then give one rating. A request can instead
be reopened with a reason, which clears the assignment. JWT authentication, role guards and
service-level ownership checks protect every record. All work uses an in-memory store injected
through the custom FIXFLOW_STORE token, and every status change is written to an audit history."

Key words to mention: **NestJS modules + DI, JWT, role guard, ownership in service, status machine,
DTO validation, request ID middleware, response interceptor, in-memory store, atomic synchronous
check-and-update, audit history, seed data, 36 tests.**

---

## 2. Five-minute live demo plan

### Accounts to remember

Password for all demo accounts: **`Passw0rd1`**

| Role | Email | Notes |
|---|---|---|
| Requester | `amina.requester@fixflow.test` | has seeded requests |
| Requester | `bilal.requester@fixflow.test` | owns seeded RESOLVED request 4 |
| Technician | `usman.tech@fixflow.test` | id 3, Electrical + IT Support |
| Technician | `sana.tech@fixflow.test` | id 4, Plumbing + Furniture |
| Technician | `hamza.tech@fixflow.test` | id 5, all categories |
| Dispatcher | `nadia.dispatcher@fixflow.test` | id 6 |

### Before the viva

```bash
npm install
npm run seed        # optional: verify seed + show accounts
npm run start:dev   # API on http://localhost:3000/api
```

Open Postman, import:

- `postman/FixFlow.postman_collection.json`
- `postman/FixFlow.postman_environment.json`

Select the **FixFlow Local** environment. Run folders in order.

### Demo sequence (talk while clicking)

1. **Auth folder**
   - Register a requester -> 201, email normalized, no password hash.
   - Run duplicate email -> 409.
   - Run role escalation (`role: DISPATCHER`) -> 400.
   - Login requester/technician/dispatcher -> tokens saved into environment variables.
   - Missing token -> 401; invalid token -> 401.
2. **Categories folder**
   - Show four seeded active categories.
   - Create a category as dispatcher -> 201.
   - Point out requester creating a category -> 403.
3. **Workflow folder**
   - Create request -> 201, status OPEN, one history event.
   - Assign technician 3 -> ASSIGNED.
   - Start as technician -> IN_PROGRESS.
   - Resolve with a note -> RESOLVED.
   - Close as owner -> CLOSED.
   - Feedback -> 201; duplicate feedback -> 409.
   - GET details -> show five history events and no password/hash data.
   - Dashboard -> counts by status.
   - Reports -> technician feedback count and average rating.
4. **Validation folder**
   - Short description -> 400.
   - Extra `status` field -> 400.
   - `GET /requests/not-a-number` -> 400.
   - `page=0&limit=51` -> 400.
   - Technician assigning work -> 403.
5. **Category deactivation folder**
   - Create request in temporary category, deactivate it, new request -> 409.
   - Old request still opens and shows `category.active = false`.
6. **Evidence**
   - Run `npm test` and show **36 passed**.
   - Run `npm run demo:store` and point out `Injected storage class: FakeStorage`.

### Important status codes to mention

| Situation | Code |
|---|---|
| Created | 201 |
| Read / successful action | 200 |
| Validation / malformed ID | 400 |
| Missing/invalid/expired token | 401 |
| Wrong role or not owner/assigned tech | 403 |
| Not found | 404 |
| Duplicate / capacity / invalid transition | 409 |

---

## 3. Where each rule lives (file map)

| Requirement | File |
|---|---|
| Modules and DI wiring | `src/app.module.ts`, each `*.module.ts` |
| Custom token + contract + implementation | `src/storage/storage.tokens.ts`, `storage.contract.ts`, `in-memory.storage.ts` |
| JWT login and hashing | `src/auth/auth.service.ts`, `src/users/users.service.ts` |
| JWT authentication guard | `src/auth/jwt-auth.guard.ts` |
| Roles decorator + guard | `src/common/decorators/roles.decorator.ts`, `src/common/guards/roles.guard.ts` |
| Ownership checks | `src/requests/requests.service.ts` (`assertCanView`, `assertOwner`, `assertAssignedTechnician`) |
| Status transitions / capacity / history | `src/requests/requests.service.ts` |
| DTO validation | `src/**/dto/*.dto.ts`, global pipe in `src/main.ts` |
| Numeric route IDs | `ParseIntPipe` in controllers |
| Search/filter/pagination | `ListRequestsQueryDto`, `RequestsService.list` |
| Dashboard + ratings | `src/reports/reports.service.ts` |
| Seed data | `src/seed/seed-data.ts`, `src/seed/seed.service.ts` |
| Request ID + logging | `src/common/middleware/request-context.middleware.ts` |
| Success wrapping | `src/common/interceptors/response.interceptor.ts` |
| Storage swap evidence | `test/storage-replacement.spec.ts`, `src/demo/fake-store-demo.ts` |
| Tests | `test/app.e2e-spec.ts` |

---

## 4. Status workflow (memorise this table)

```
                 dispatcher + capacity + category
OPEN ───────────────────────────────────────────> ASSIGNED
 │                                                    │ assigned technician
 │ owner                                              ▼
 ▼                                              IN_PROGRESS
CANCELLED                                             │ assigned technician
 (terminal)                                           ▼
                                                   RESOLVED
                                                    │     │ owner + reason
                                       owner        │     └──────────────> OPEN
                                                    ▼                     (assignment cleared)
                                                  CLOSED (terminal)
```

- All other transitions -> **409 Conflict**.
- CLOSED and CANCELLED are terminal.
- Every successful change writes: `fromStatus`, `toStatus`, `actorId`, `note`, `createdAt`.
- Creation writes the first history row (`fromStatus: null`, `toStatus: OPEN`).
- Editing a request does not write history and cannot change owner/status/assignment/timestamps.

Active request = not CLOSED and not CANCELLED (max 5).
Active technician job = ASSIGNED or IN_PROGRESS (max 3).

---

## 5. Lifecycle: what runs and what is skipped

Order for a protected route:

```
Middleware -> JwtAuthGuard -> RolesGuard -> ResponseInterceptor -> Pipes -> Controller -> Service
           -> Interceptor map on success
           -> Middleware finish log always
```

| Outcome | What runs | What is skipped |
|---|---|---|
| Success | all stages; response wrapped; 200 preserved | - |
| 401 missing/invalid/expired token | middleware + auth guard; finish log | roles guard, interceptor, pipes, controller, service |
| 403 wrong role | middleware + auth + roles guard; finish log | interceptor, pipes, controller, service |
| 400 bad DTO/query | middleware + guards + interceptor + pipe; finish log | controller and service; interceptor `map` not applied |
| 403/404/409 from service | everything through service; finish log | interceptor `map` (error stays unwrapped) |

Plain-English answer: "Middleware always runs first and last. Guards run before pipes, so I keep
ownership checks in the service rather than assuming a validated ID. The interceptor wraps only
successful `next.handle()` emissions; thrown exceptions bypass its `map`, so errors stay standard
Nest errors. The finish logger captures failures that never reach the interceptor."

---

## 6. Likely viva questions and short answers

**Q: Why did you use a custom token instead of injecting the class directly?**
A: The brief requires a typed storage contract that can be replaced. `FIXFLOW_STORE` decouples
services from `InMemoryStorage`. I proved it by rebinding the token to `RecordingStorage` /
`FakeStorage` without editing `UsersService`.

**Q: How does dependency injection work here?**
A: `StorageModule` provides `{ provide: FIXFLOW_STORE, useClass: InMemoryStorage }` and exports it.
Feature modules import `StorageModule`; services receive the store through their constructor.
Nest creates one shared instance for the app.

**Q: Why are guards global?**
A: Secure by default: every route requires a JWT unless marked `@Public()`. `RolesGuard` reads
`@Roles(...)` metadata. Auth and health endpoints are public.

**Q: How do you prevent one requester reading another's request?**
A: Authentication gives identity; role guards only check role. `RequestsService` loads the record
and checks ownership/assignment. If the record exists but the user is not permitted, it throws
403 (not 404) as required.

**Q: How is a technician prevented from closing or assigning?**
A: The controller has `@Roles(DISPATCHER)` for assign and `@Roles(TECHNICIAN)` for start/resolve;
close/reopen/feedback have `@Roles(REQUESTER)`. RolesGuard returns 403 before the service.

**Q: How do you hash and protect passwords?**
A: bcryptjs with cost 10 in `UsersService.createRequester`. Passwords are never trimmed. Login uses
`bcrypt.compare`. The API always maps users through `toPublicUser`; no hash is ever returned.

**Q: How does JWT expiry work?**
A: `JwtModule` signs with `JWT_SECRET` and `JWT_EXPIRES_IN` (default `1h`). The guard verifies the
signature and expiry; any failure becomes 401. Tests create a token with `expiresIn: '-10s'` and
verify the 401.

**Q: How is email uniqueness enforced?**
A: Email is trimmed and lowercased before storage and lookup. Registration hashes first, then does a
synchronous duplicate check + insert, so two concurrent registrations cannot both pass.

**Q: How do you enforce five active requests and three jobs?**
A: Before the write, the service counts active records in the store. The check, write and history
append run synchronously, so they form one indivisible block in a single Node process. The tests
fire concurrent requests and confirm the limit holds.

**Q: What happens if an action fails halfway?**
A: Validation and rule checks happen before any write. Storage methods are simple synchronous
updates. Tests snapshot the request before a failed action and confirm status, assignment and
history are byte-for-byte unchanged.

**Q: How is feedback attributed after a reopen and reassignment?**
A: Feedback stores the technician assigned at the time the CLOSED feedback is submitted. Reopening
clears the assignment; a reassigned technician becomes the new `assignedTechnicianId`. So the final
repairer receives the feedback. The e2e test verifies technician 5 gets it, not technician 3.

**Q: Why in-memory storage?**
A: The assignment requires registering an in-memory implementation under the token for the demo. It
is simple and reproducible. The limitation is that restarting resets data to seed; a database
could replace the token binding without changing services.

**Q: How does request ID / logging work?**
A: Middleware generates or accepts `X-Request-Id`, stores it on the request, sets the response
header, and logs method, path, final status and duration on the `finish` event. It logs no headers,
passwords or bodies. The interceptor puts the same ID into the success body.

**Q: Why is the error response not wrapped?**
A: The interceptor only maps successful emissions of `next.handle()`. Exceptions propagate and use
Nest's standard exception response, so a failure can never look like `success: true`.

**Q: How does pagination ordering work?**
A: Scope first, then filter, then sort by `createdAt` descending with `id` descending as tie-breaker.
Totals are calculated on the scoped/filtered set before slicing. Defaults are page 1, limit 10; max
50.

**Q: What can a requester edit?**
A: Only title, description, categoryId, building, room and priority, and only while OPEN and only
as owner. The DTO does not declare status/owner/assignment/timestamps, and
`forbidNonWhitelisted` rejects them.

**Q: What happens when a category is deactivated?**
A: It disappears from `GET /categories`, new requests/edits cannot use it (409), but existing
requests keep their category reference and remain readable.

**Q: What does the dashboard show per role?**
A: Requester: own counts by status, active count, feedback count. Technician: assigned counts by
status and current workload. Dispatcher: system counts by status, counts per category, workload per
technician; the reports endpoint adds feedback count and rounded average rating (null if none).

**Q: What are the known limitations?**
A: In-memory persistence (reset on restart), single-process concurrency guarantee, no reassignment,
no refresh tokens, no public privileged registration, and technician categories are seed-managed.

**Q: How do you reset the data?**
A: Restart the API. The store starts empty and `SeedService` re-seeds it if `SEED_ON_START` is not
`false`. Set `SEED_ON_START=false` to start empty.

---

## 7. Quick command cheat sheet

```bash
npm install                 # install
cp .env.example .env        # local config
npm run seed                # verify seed / print demo accounts
npm run start:dev           # run API
npm test                    # 36 tests
npm run test:e2e            # 33 e2e tests
npm run test:unit           # 2 storage replacement tests
npm run demo:store          # prove token replacement
npm run build               # compile
```

Health check:

```bash
curl http://localhost:3000/api/health
```

---

## 8. Things to avoid saying

- "The guard checks ownership." -> Say: "Role checks are in the guard; ownership is in the service
  because it depends on stored records."
- "The interceptor catches errors." -> Say: "Errors bypass the interceptor; Nest's exception layer
  returns the standard error shape."
- "I used a database." -> It is in-memory by design.
- "Data survives restart." -> It resets and re-seeds.
- "Roles alone secure records." -> Ownership/assignment checks also run.

---

## 9. One-line summary for each marking section

1. **Accounts/access:** public requester registration, bcrypt hashes, JWT with expiry, global auth
   guard, role guard, service ownership checks.
2. **Catalog/discovery:** dispatcher category CRUD/deactivation, seeded four categories,
   case-insensitive search, combined filters, scoped totals/pagination, details with history.
3. **Workflow:** explicit transition table, dedicated action endpoints, five-request and three-job
   limits, assignment eligibility, resolution/reopen note rules, audit history, atomic checks.
4. **Dashboards/feedback:** role-specific summaries from stored data, one feedback per closed
   request, rating 1-5, correct technician attribution and rounded averages.
5. **NestJS architecture:** six feature modules, typed FIXFLOW_STORE token, constructor injection,
   class-validator DTOs, global ValidationPipe settings, ParseIntPipe, proven token replacement.
6. **Lifecycle:** request-ID middleware with finish logging, success-wrapping interceptor, standard
   errors, documented success/401/400 stage execution and skipped stages.

Good luck with the viva!
