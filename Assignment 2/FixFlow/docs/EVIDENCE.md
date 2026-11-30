# FixFlow - Evidence and Demonstration Log

All commands below were run from the project root. `docs/TEST-OUTPUT.txt` contains the captured
Jest output.

## 1. Environment

```
Node.js v24.22.0
npm 11.19.1
NestJS 10.4.22
TypeScript 5.9.3
```

## 2. Seed evidence

Command: `npm run seed`

Observed:

```
Seed completed
{
  "users": 6,
  "technicians": 3,
  "categories": 4,
  "requests": 5,
  "history": 13,
  "feedback": 1
}
Demo accounts ... (2 requesters, 3 technicians, 1 dispatcher)
```

The API performs the same seed automatically at startup because the store is empty. Restarting
resets to this state.

## 3. Test evidence

Command: `npm test` (or `npx jest --runInBand --silent`)

Observed:

```
PASS test/app.e2e-spec.ts (9.347 s)
PASS test/storage-replacement.spec.ts
PASS test/seed-reset.spec.ts

Test Suites: 3 passed, 3 total
Tests:       36 passed, 36 total
```

### Acceptance scenario -> test mapping

| Required scenario | Test location |
|---|---|
| Register/login; duplicate email; incorrect password; role escalation | `accounts, authentication and authorization` |
| Missing/invalid/expired token; cross-role; cross-owner access | `accounts, authentication and authorization` |
| Full OPEN -> ASSIGNED -> IN_PROGRESS -> RESOLVED -> CLOSED + feedback + dashboard | `workflow OPEN -> ...` |
| Short description, unknown fields, malformed IDs, invalid enums/pagination | `validation` |
| Sixth active request, fourth active job, unsupported category | `capacity limits ...` |
| Completion before start, unassigned technician, edit/cancel after assignment | `workflow ...`, `capacity ...` |
| Reopen with reason, assignment cleared, history retained, reopen limit | `reopen, limit on reopen ...` |
| Early/duplicate feedback; average rating and correct attribution | `reopen, limit ...`, `workflow ...` |
| Search + filters + pagination + scoping + category deactivation | `search, filters, pagination ...` |
| Request IDs, success wrapping, logs for success/401/400 | `request ID, response wrapping ...` |
| Competing creates/assignments; failed operations add no history | `capacity limits ...`, `request ID ...` |
| Storage-provider replacement | `test/storage-replacement.spec.ts` |
| Seed reproducibility and reset | `test/seed-reset.spec.ts` |

## 4. Observed HTTP status codes (manual/Postman)

| Operation | Status |
|---|---|
| Register new requester | 201 |
| Register duplicate email (any case) | 409 |
| Register with `role` field | 400 |
| Login correct / wrong password | 200 / 401 |
| Protected route without/invalid/expired token | 401 |
| Requester POST category | 403 |
| Requester reads another requester's request | 403 |
| Create valid request | 201 |
| Sixth active request | 409 |
| Assign eligible technician | 200 |
| Assign unsupported category | 409 |
| Assign technician with three active jobs | 409 |
| Start by unassigned technician | 403 |
| Resolve before start | 409 |
| Resolve with note shorter than 20 chars | 400 |
| Close resolved request by owner | 200 |
| Reopen resolved request with reason | 200 |
| Reopen when owner already has five active requests | 409 |
| Feedback for unfinished request | 409 |
| Duplicate feedback | 409 |
| Feedback rating outside 1-5 | 400 |
| Malformed route ID | 400 |
| Unknown body field | 400 |
| Invalid page/limit/enum | 400 |
| Missing resource | 404 |

## 5. Response wrapping and request IDs

Every successful response observed:

```json
{
  "success": true,
  "data": { },
  "requestId": "845197f4-c9a1-473d-97be-f66567159ded"
}
```

The same value is present in the `X-Request-Id` response header. Errors keep standard NestJS
shape (`statusCode`, `message`, `error`) and still carry `X-Request-Id`.

The console log records rejected requests too, for example:

```
[0e61fc41-ae90-47e8-83f4-0786165b038b] GET /api/requests?page=0 400 1.8ms
[46b80395-01e4-484f-95e2-d80fdd523205] GET /api/requests 401 0.7ms
[65abd8d1-e304-455a-826f-af5d509e7ba7] POST /api/requests/41/start 403 1.6ms
```

No bodies, passwords, tokens or Authorization headers are logged.

## 6. Storage replacement evidence

Command: `npm run demo:store`

Observed:

```
Injected storage class : FakeStorage
createUser calls       : 1
Public user returned   : { "id": 1, "fullName": "Storage Swap Demo", "email": "swap.demo@fixflow.test", "role": "REQUESTER", ... }
Password hash exposed  : false
The UsersService source was not edited; only the token binding changed.
```

## 7. Concurrency evidence

The e2e suite sends competing HTTP requests with `Promise.all`:

- **Creation:** 3 active requests already exist, then 3 more are sent concurrently.
  Result: exactly 2 succeed (201) and 1 is rejected (409); total remains 5.
- **Assignment:** 4 requests are assigned to the same technician concurrently.
  Result: exactly 3 succeed (200) and 1 is rejected (409); technician workload is exactly 3.

Failed operations are also checked to leave `status`, `assignedTechnicianId` and `history`
identical to the pre-failure snapshot.

## 8. Suggested live demo order (Postman)

1. Run folder `01 - Authentication and access control` (watch token variables fill).
2. Run folder `02 - Categories` and inspect the active list.
3. Run folder `03 - Request workflow` step by step and open the details response to show history.
4. Run folder `04 - Validation and forbidden operations`.
5. Run folder `05 - Category deactivation and filters`.
6. Show `npm test` summary and `npm run demo:store`.
