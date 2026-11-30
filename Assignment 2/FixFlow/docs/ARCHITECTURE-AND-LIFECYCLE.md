# FixFlow - Architecture and Request Lifecycle (submission evidence, max 2 pages)

**Student:** Haseeb Jalil (241908), BSCS VA

## 1. Architecture at a glance

```
HTTP -> Middleware (request ID + timing)
    -> JwtAuthGuard (401)
    -> RolesGuard (403)
    -> ResponseInterceptor (wrap success)
    -> ValidationPipe (400) + ParseIntPipe
    -> Controller -> Service -> FIXFLOW_STORE
```

Feature modules: `AuthModule`, `UsersModule`, `CategoriesModule`, `RequestsModule`,
`ReportsModule`, `StorageModule` plus `SeedModule` and common building blocks.

- `StorageModule` registers a typed storage contract under the custom token
  `FIXFLOW_STORE` (`src/storage/storage.tokens.ts`) with `InMemoryStorage`.
  Every feature module imports `StorageModule` and constructor-injects the token.
- Services own ownership, capacity and transition rules. Controllers only handle HTTP.
- JWT secret/expiry come from `.env` (`JWT_SECRET`, `JWT_EXPIRES_IN`).
- Global guards are registered with `APP_GUARD`; `@Public()` opts out auth routes.
- A global `APP_INTERCEPTOR` wraps successes as `{ success: true, data, requestId }`.
- The global `ValidationPipe` uses `transform`, `whitelist` and `forbidNonWhitelisted`.
- Passwords are hashed with bcryptjs; `toPublicUser` is the only user shape returned.
- The in-memory store is seeded deterministically on startup; restart = clean reset.

## 2. Lifecycle of the instrumented protected route

Route: `GET /api/requests/:id` (authentication + scoped ownership), with
`PATCH /api/requests/:id` and `POST /api/requests/:id/assign` behaving the same way.

### Success (200)

1. **Middleware** generates a UUID, sets `X-Request-Id`, starts a high-resolution timer.
2. **JwtAuthGuard** verifies the bearer token and attaches `{ userId, email, role, fullName }`
   to `request.user`.
3. **RolesGuard** checks route metadata. This route has no role restriction beyond auth, so it
   passes; action routes reject wrong roles with 403.
4. **ResponseInterceptor** is entered and holds the response stream.
5. **ParseIntPipe** converts `:id`; **ValidationPipe** validates DTO/query values.
6. Controller calls `RequestsService.details`, which loads the record and checks that the user
   is the owner, the assigned technician, or a dispatcher (otherwise 403).
7. Interceptor `map` returns `{ success: true, data, requestId }`; the intended 200 is preserved.
8. Middleware `finish` logs method, path, final status and duration.

### Authentication failure (401)

Middleware runs (request ID + header), then **JwtAuthGuard throws before** the interceptor is
entered, before pipes, and before the controller/service. Response is standard
`{ statusCode: 401, message, error }`, not wrapped. The middleware `finish` logger still records
the 401. RolesGuard, interceptor, pipes and controller are skipped.

### Validation failure (400)

Middleware and both guards run successfully, the interceptor is entered, then:
- a malformed `:id` fails **ParseIntPipe**, or
- an invalid body/query fails **ValidationPipe** (including unknown fields because
  `forbidNonWhitelisted` is true).

The exception bypasses the interceptor's `map`, so the error stays unwrapped. The controller and
service are never executed, and the `finish` log records 400. If a service itself throws
(403/404/409), the interceptor likewise does not wrap it.

Guards run before pipes. Therefore ownership/capacity checks that use IDs live in services and
never assume DTO transformation has already happened.

## 3. Concurrency strategy

`InMemoryStorage` and the critical parts of `RequestsService` are synchronous. Node executes one
function to completion, so a service operation such as:

```
read request -> check status/capacity -> update request -> append history
```

cannot interleave with another request in the required single-process demo. A failed check throws
before the first write, leaving request, assignment and history untouched. `Promise.all` e2e tests
prove this: three concurrent creates at the five-request limit yield exactly 2×201 + 1×409, and
four concurrent assignments at the three-job limit yield exactly 3×200 + 1×409. A database
deployment would wrap the same block in a transaction/row lock.

## 4. Injected storage replacement

`FIXFLOW_STORE` is bound to `InMemoryStorage` in `StorageModule`. `test/storage-replacement.spec.ts`
rebinds it to `RecordingStorage` (and `npm run demo:store` uses `FakeStorage`) while using the real
`UsersService`. No business-service code changes. The test proves the replacement receives the
write (`createUserCalls === 1`) and that duplicate detection still works through the new binding.
