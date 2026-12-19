import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { FixFlowStore } from '../src/storage/storage.contract';
import { FIXFLOW_STORE } from '../src/storage/storage.tokens';

const DEMO_PASSWORD = 'Passw0rd1';
const PASSWORD = 'Secret123';

describe('FixFlow API (e2e)', () => {
  let app: INestApplication;
  let counter = 0;

  let aminaToken: string;
  let bilalToken: string;
  let dispatcherToken: string;
  let tech1Token: string;
  let tech2Token: string;
  let tech3Token: string;

  const http = () => request(app.getHttpServer());
  const uniqueEmail = (prefix: string) =>
    `${prefix}.${Date.now()}.${counter++}@students.test`;

  async function login(email: string, password: string): Promise<string> {
    const res = await http()
      .post('/api/auth/login')
      .send({ email, password })
      .expect(200);
    expect(res.body.success).toBe(true);
    return res.body.data.accessToken;
  }

  async function register(
    email = uniqueEmail('requester'),
    fullName = 'Test Person',
  ) {
    const res = await http()
      .post('/api/auth/register')
      .send({ fullName, email, password: PASSWORD })
      .expect(201);
    expect(res.body.success).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
    return { user: res.body.data.user, email, token: await login(email, PASSWORD) };
  }

  function newRequest(overrides: Record<string, unknown> = {}) {
    return {
      title: 'Ceiling light is flickering',
      description:
        'The ceiling light flickers constantly and makes a buzzing sound.',
      categoryId: 1,
      building: 'Academic Block',
      room: 'Room 101',
      priority: 'HIGH',
      ...overrides,
    };
  }

  async function createRequest(
    token: string,
    overrides: Record<string, unknown> = {},
  ) {
    const res = await http()
      .post('/api/requests')
      .set('Authorization', `Bearer ${token}`)
      .send(newRequest(overrides))
      .expect(201);
    return res.body.data;
  }

  async function details(token: string, id: number) {
    return http()
      .get(`/api/requests/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
  }

  beforeAll(async () => {
    process.env.SEED_ON_START = 'true';
    process.env.DATABASE_URL =
      process.env.TEST_DATABASE_URL ||
      'postgresql://fixflow_user:fixflow_password@localhost:5432/fixflow_test';
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    // Reset the dedicated test database so every run starts from the
    // deterministic seed (the app seeds automatically on init).
    const store = moduleRef.get<FixFlowStore>(FIXFLOW_STORE);
    await store.reset();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
        transformOptions: { enableImplicitConversion: false },
      }),
    );
    await app.init();

    aminaToken = await login('amina.requester@fixflow.test', DEMO_PASSWORD);
    bilalToken = await login('bilal.requester@fixflow.test', DEMO_PASSWORD);
    dispatcherToken = await login('nadia.dispatcher@fixflow.test', DEMO_PASSWORD);
    tech1Token = await login('usman.tech@fixflow.test', DEMO_PASSWORD);
    tech2Token = await login('sana.tech@fixflow.test', DEMO_PASSWORD);
    tech3Token = await login('hamza.tech@fixflow.test', DEMO_PASSWORD);
  });

  afterAll(async () => {
    await app.close();
  });

  // ==========================================================================
  // 1. Accounts and access control
  // ==========================================================================
  describe('accounts, authentication and authorization', () => {
    it('registers a requester, normalizes email and hides the password hash', async () => {
      const email = uniqueEmail('Mixed.Case');
      const res = await http()
        .post('/api/auth/register')
        .send({ fullName: '  New Requester  ', email: `  ${email.toUpperCase()}  `, password: PASSWORD })
        .expect(201);
      expect(res.body.data.user.role).toBe('REQUESTER');
      expect(res.body.data.user.email).toBe(email.toLowerCase());
      expect(res.body.data.user.fullName).toBe('New Requester');
      expect(res.body.data.user.passwordHash).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toContain('$2a$');
    });

    it('rejects a duplicate email case-insensitively', async () => {
      const email = uniqueEmail('duplicate');
      await http()
        .post('/api/auth/register')
        .send({ fullName: 'Duplicate One', email, password: PASSWORD })
        .expect(201);
      const res = await http()
        .post('/api/auth/register')
        .send({ fullName: 'Duplicate Two', email: email.toUpperCase(), password: PASSWORD })
        .expect(409);
      expect(res.body.success).toBeUndefined();
      expect(res.body.statusCode).toBe(409);
    });

    it('rejects public role escalation / unknown registration fields', async () => {
      const res = await http()
        .post('/api/auth/register')
        .send({
          fullName: 'Sneaky Admin',
          email: uniqueEmail('sneaky'),
          password: PASSWORD,
          role: 'DISPATCHER',
        })
        .expect(400);
      expect(JSON.stringify(res.body)).toContain('role');
    });

    it('rejects weak passwords and invalid emails', async () => {
      await http()
        .post('/api/auth/register')
        .send({ fullName: 'Weak Password', email: uniqueEmail('weak'), password: 'onlyletters' })
        .expect(400);
      await http()
        .post('/api/auth/register')
        .send({ fullName: 'Bad Email', email: 'not-an-email', password: PASSWORD })
        .expect(400);
    });

    it('rejects an incorrect password and accepts the correct one', async () => {
      await http()
        .post('/api/auth/login')
        .send({ email: 'amina.requester@fixflow.test', password: 'WrongPass1' })
        .expect(401);
      const res = await http()
        .post('/api/auth/login')
        .send({ email: 'AMINA.REQUESTER@fixflow.test', password: DEMO_PASSWORD })
        .expect(200);
      expect(typeof res.body.data.accessToken).toBe('string');
      expect(res.body.data.user.role).toBe('REQUESTER');
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it('rejects missing, invalid and expired tokens with 401', async () => {
      await http().get('/api/categories').expect(401);
      await http()
        .get('/api/categories')
        .set('Authorization', 'Bearer not-a-token')
        .expect(401);

      const jwt = app.get(JwtService);
      const expired = jwt.sign(
        {
          sub: 1,
          email: 'amina.requester@fixflow.test',
          name: 'Amina Khan',
          role: 'REQUESTER',
        },
        { expiresIn: '-10s' },
      );
      const res = await http()
        .get('/api/categories')
        .set('Authorization', `Bearer ${expired}`)
        .expect(401);
      expect(res.body.statusCode).toBe(401);
    });

    it('enforces roles and never lets a role bypass ownership', async () => {
      await http()
        .post('/api/categories')
        .set('Authorization', `Bearer ${aminaToken}`)
        .send({ name: 'Unauthorized', description: 'This should never be created.' })
        .expect(403);

      await http()
        .post('/api/requests/1/assign')
        .set('Authorization', `Bearer ${tech1Token}`)
        .send({ technicianId: 3 })
        .expect(403);

      await http()
        .post('/api/requests')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send(newRequest())
        .expect(403);

      // Request 1 belongs to Amina; Bilal has a valid REQUESTER role but no access.
      await http()
        .get('/api/requests/1')
        .set('Authorization', `Bearer ${bilalToken}`)
        .expect(403);
      await http()
        .patch('/api/requests/1')
        .set('Authorization', `Bearer ${bilalToken}`)
        .send({ title: 'Hijacked title' })
        .expect(403);
      await details(aminaToken, 1);
    });
  });

  // ==========================================================================
  // 2. Validation and input rules
  // ==========================================================================
  describe('validation', () => {
    let token: string;

    beforeAll(async () => {
      token = (await register(uniqueEmail('validation'))).token;
    });

    it('rejects a short description', async () => {
      const res = await http()
        .post('/api/requests')
        .set('Authorization', `Bearer ${token}`)
        .send(newRequest({ description: 'too short' }))
        .expect(400);
      expect(JSON.stringify(res.body)).toContain('description');
    });

    it('rejects unknown body fields including status and owner IDs', async () => {
      for (const field of [
        { status: 'CLOSED' },
        { requesterId: 1 },
        { assignedTechnicianId: 3 },
        { history: [] },
      ]) {
        await http()
          .post('/api/requests')
          .set('Authorization', `Bearer ${token}`)
          .send(newRequest(field))
          .expect(400);
      }

      // Booleans must not be coerced into numeric IDs.
      await http()
        .post('/api/requests')
        .set('Authorization', `Bearer ${token}`)
        .send(newRequest({ categoryId: true }))
        .expect(400);
    });

    it('rejects malformed route IDs before the controller runs and returns 404 for missing records', async () => {
      await http()
        .get('/api/requests/abc')
        .set('Authorization', `Bearer ${token}`)
        .expect(400);
      await http()
        .get('/api/requests/1.5')
        .set('Authorization', `Bearer ${token}`)
        .expect(400);
      await http()
        .get('/api/requests/999999')
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
    });

    it('rejects invalid enum filters and pagination values', async () => {
      const query = (value: string) =>
        http()
          .get(`/api/requests?${value}`)
          .set('Authorization', `Bearer ${token}`);

      await query('status=NOT_A_STATUS').expect(400);
      await query('priority=URGENT').expect(400);
      await query('page=0').expect(400);
      await query('page=1.5').expect(400);
      await query('page=1e2').expect(400);
      await query('limit=51').expect(400);
      await query('limit=abc').expect(400);
      await query('categoryId=-2').expect(400);
    });

    it('rejects empty update bodies, prohibited fields and non-numeric technician IDs', async () => {
      const created = await createRequest(token);
      await http()
        .patch(`/api/requests/${created.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({})
        .expect(400);
      await http()
        .patch(`/api/requests/${created.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'CLOSED' })
        .expect(400);
      await http()
        .patch(`/api/requests/${created.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ assignedTechnicianId: 3 })
        .expect(400);

      const other = await createRequest(token);
      await http()
        .post(`/api/requests/${other.id}/assign`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 'abc' })
        .expect(400);
      await http()
        .post(`/api/requests/${other.id}/assign`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: true })
        .expect(400);
    });
  });

  // ==========================================================================
  // 3. Main workflow, feedback, dashboards
  // ==========================================================================
  describe('workflow OPEN -> ASSIGNED -> IN_PROGRESS -> RESOLVED -> CLOSED', () => {
    const owner: { token: string; user?: any } = { token: '' };
    let requestId: number;

    beforeAll(async () => {
      const registered = await register(uniqueEmail('workflow'));
      owner.token = registered.token;
      owner.user = registered.user;
    });

    it('creates a request with server-controlled fields and a creation history entry', async () => {
      const created = await createRequest(owner.token, {
        title: 'Socket sparks when plugged in',
        priority: 'HIGH',
      });
      requestId = created.id;
      expect(created.status).toBe('OPEN');
      expect(created.requesterId).toBe(owner.user.id);
      expect(created.assignedTechnicianId).toBeNull();
      expect(created.history).toHaveLength(1);
      expect(created.history[0]).toMatchObject({
        fromStatus: null,
        toStatus: 'OPEN',
        actorId: owner.user.id,
      });
    });

    it('assigns an eligible technician and rejects an unassigned technician', async () => {
      const res = await http()
        .post(`/api/requests/${requestId}/assign`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 3 })
        .expect(200);
      expect(res.body.data.status).toBe('ASSIGNED');
      expect(res.body.data.assignedTechnicianId).toBe(3);
      expect(res.body.data.assignment.fullName).toBe('Usman Tariq');

      await http()
        .post(`/api/requests/${requestId}/start`)
        .set('Authorization', `Bearer ${tech2Token}`)
        .expect(403);
    });

    it('starts and resolves only with a valid resolution note', async () => {
      await http()
        .post(`/api/requests/${requestId}/resolve`)
        .set('Authorization', `Bearer ${tech1Token}`)
        .send({ resolutionNote: 'Too early to resolve this job.' })
        .expect(409);

      const started = await http()
        .post(`/api/requests/${requestId}/start`)
        .set('Authorization', `Bearer ${tech1Token}`)
        .expect(200);
      expect(started.body.data.status).toBe('IN_PROGRESS');

      await http()
        .post(`/api/requests/${requestId}/resolve`)
        .set('Authorization', `Bearer ${tech1Token}`)
        .send({ resolutionNote: 'short' })
        .expect(400);

      const resolved = await http()
        .post(`/api/requests/${requestId}/resolve`)
        .set('Authorization', `Bearer ${tech1Token}`)
        .send({
          resolutionNote:
            'Replaced the damaged socket and verified the circuit with a tester.',
        })
        .expect(200);
      expect(resolved.body.data.status).toBe('RESOLVED');
      expect(resolved.body.data.resolutionNote).toContain('Replaced');
    });

    it('lets only the owner close, then records one feedback and rejects duplicates', async () => {
      await http()
        .post(`/api/requests/${requestId}/close`)
        .set('Authorization', `Bearer ${bilalToken}`)
        .expect(403);

      const closed = await http()
        .post(`/api/requests/${requestId}/close`)
        .set('Authorization', `Bearer ${owner.token}`)
        .expect(200);
      expect(closed.body.data.status).toBe('CLOSED');

      const feedback = await http()
        .post(`/api/requests/${requestId}/feedback`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ rating: 4, comment: 'Quick and professional.' })
        .expect(201);
      expect(feedback.body.data.technicianId).toBe(3);
      expect(feedback.body.data.rating).toBe(4);

      await http()
        .post(`/api/requests/${requestId}/feedback`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ rating: 5 })
        .expect(409);

      await http()
        .post(`/api/requests/${requestId}/feedback`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ rating: 6 })
        .expect(400);
    });

    it('rolls up dashboard counts and technician ratings from stored data', async () => {
      const dash = await http()
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${owner.token}`)
        .expect(200);
      expect(dash.body.data.countsByStatus.CLOSED).toBeGreaterThanOrEqual(1);
      expect(dash.body.data.feedbackSubmitted).toBeGreaterThanOrEqual(1);

      const techDash = await http()
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${tech1Token}`)
        .expect(200);
      expect(techDash.body.data.capacity).toBe(3);
      expect(techDash.body.data.countsByStatus).toHaveProperty('RESOLVED');

      const dispatcherDash = await http()
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(200);
      expect(dispatcherDash.body.data.totalRequests).toBeGreaterThan(0);
      expect(dispatcherDash.body.data.countsByCategory.length).toBeGreaterThanOrEqual(4);

      const report = await http()
        .get('/api/reports/technicians')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(200);
      const usman = report.body.data.find((t: any) => t.technicianId === 3);
      expect(usman.feedbackCount).toBeGreaterThanOrEqual(1);
      expect(typeof usman.averageRating).toBe('number');

      // Hamza has no feedback yet, so the report must return null (not 0).
      const hamza = report.body.data.find((t: any) => t.technicianId === 5);
      expect(hamza.feedbackCount).toBe(0);
      expect(hamza.averageRating).toBeNull();

      await http()
        .get('/api/reports/technicians')
        .set('Authorization', `Bearer ${owner.token}`)
        .expect(403);
    });

    it('rejects edits and cancellation after assignment', async () => {
      const created = await createRequest(owner.token, {
        title: 'Loose wiring near whiteboard',
      });
      await http()
        .post(`/api/requests/${created.id}/assign`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 3 })
        .expect(200);

      await http()
        .patch(`/api/requests/${created.id}`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ title: 'Changed after assign' })
        .expect(409);

      await http()
        .post(`/api/requests/${created.id}/cancel`)
        .set('Authorization', `Bearer ${owner.token}`)
        .expect(409);
    });
  });

  // ==========================================================================
  // 4. Reopen and feedback attribution
  // ==========================================================================
  describe('reopen, limit on reopen and feedback attribution', () => {
    it('reopens RESOLVED work, clears the assignment and keeps history', async () => {
      const { token } = await register(uniqueEmail('reopen'));
      const created = await createRequest(token, {
        title: 'Projector cable is damaged',
        categoryId: 3,
      });

      await http()
        .post(`/api/requests/${created.id}/assign`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 3 })
        .expect(200);
      await http()
        .post(`/api/requests/${created.id}/start`)
        .set('Authorization', `Bearer ${tech1Token}`)
        .expect(200);
      await http()
        .post(`/api/requests/${created.id}/resolve`)
        .set('Authorization', `Bearer ${tech1Token}`)
        .send({
          resolutionNote: 'Replaced the HDMI cable and tested the projector input.',
        })
        .expect(200);

      const reopened = await http()
        .post(`/api/requests/${created.id}/reopen`)
        .set('Authorization', `Bearer ${token}`)
        .send({ reason: 'The projector failed again during the next lecture.' })
        .expect(200);

      expect(reopened.body.data.status).toBe('OPEN');
      expect(reopened.body.data.assignedTechnicianId).toBeNull();
      expect(reopened.body.data.assignment).toBeNull();
      expect(reopened.body.data.history).toHaveLength(5);
      expect(reopened.body.data.history[4]).toMatchObject({
        fromStatus: 'RESOLVED',
        toStatus: 'OPEN',
      });
      expect(reopened.body.data.history[3].toStatus).toBe('RESOLVED');

      await http()
        .post(`/api/requests/${created.id}/reopen`)
        .set('Authorization', `Bearer ${token}`)
        .send({ reason: 'Trying to reopen an already open request.' })
        .expect(409);
    });

    it('rejects a reopen that would exceed the five active-request limit', async () => {
      const { token } = await register(uniqueEmail('reopenlimit'));
      const first = await createRequest(token, { title: 'Limit test request one' });
      for (let i = 2; i <= 5; i += 1) {
        await createRequest(token, { title: `Limit test request number ${i}` });
      }

      await http()
        .post(`/api/requests/${first.id}/assign`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 3 })
        .expect(200);
      await http()
        .post(`/api/requests/${first.id}/start`)
        .set('Authorization', `Bearer ${tech1Token}`)
        .expect(200);
      await http()
        .post(`/api/requests/${first.id}/resolve`)
        .set('Authorization', `Bearer ${tech1Token}`)
        .send({
          resolutionNote: 'Repaired for the limit test and verified the result.',
        })
        .expect(200);

      // Five active records exist (four OPEN + one RESOLVED).
      await http()
        .post(`/api/requests/${first.id}/reopen`)
        .set('Authorization', `Bearer ${token}`)
        .send({ reason: 'This reopen must be rejected by the active limit.' })
        .expect(409);
    });

    it('attributes feedback to the technician of the final repair after reassignment', async () => {
      const { token } = await register(uniqueEmail('attribution'));
      const created = await createRequest(token, {
        title: 'Wi-Fi access point keeps dropping',
        categoryId: 3,
      });

      // First repair by technician 3.
      await http()
        .post(`/api/requests/${created.id}/assign`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 3 })
        .expect(200);
      await http()
        .post(`/api/requests/${created.id}/start`)
        .set('Authorization', `Bearer ${tech1Token}`)
        .expect(200);
      await http()
        .post(`/api/requests/${created.id}/resolve`)
        .set('Authorization', `Bearer ${tech1Token}`)
        .send({
          resolutionNote: 'Restarted the access point and updated its firmware.',
        })
        .expect(200);

      // Reopen, clear assignment and reassign to technician 5 (Hamza).
      await http()
        .post(`/api/requests/${created.id}/reopen`)
        .set('Authorization', `Bearer ${token}`)
        .send({ reason: 'The connection dropped again after one day.' })
        .expect(200);
      await http()
        .post(`/api/requests/${created.id}/assign`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 5 })
        .expect(200);
      await http()
        .post(`/api/requests/${created.id}/start`)
        .set('Authorization', `Bearer ${tech3Token}`)
        .expect(200);
      await http()
        .post(`/api/requests/${created.id}/resolve`)
        .set('Authorization', `Bearer ${tech3Token}`)
        .send({
          resolutionNote: 'Replaced the faulty access point and tested the signal.',
        })
        .expect(200);
      await http()
        .post(`/api/requests/${created.id}/close`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      const beforeReport = await http()
        .get('/api/reports/technicians')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(200);
      const beforeHamza = beforeReport.body.data.find(
        (t: any) => t.technicianId === 5,
      );
      const expectedCount = beforeHamza.feedbackCount + 1;
      const expectedAverage = Number(
        (
          ((beforeHamza.averageRating ?? 0) * beforeHamza.feedbackCount + 5) /
          expectedCount
        ).toFixed(2),
      );

      const feedback = await http()
        .post(`/api/requests/${created.id}/feedback`)
        .set('Authorization', `Bearer ${token}`)
        .send({ rating: 5, comment: 'Second repair finally fixed it.' })
        .expect(201);
      expect(feedback.body.data.technicianId).toBe(5);

      const report = await http()
        .get('/api/reports/technicians')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(200);
      const hamza = report.body.data.find((t: any) => t.technicianId === 5);
      expect(hamza.feedbackCount).toBe(expectedCount);
      expect(hamza.averageRating).toBe(expectedAverage);
    });

    it('rejects early feedback for an unfinished request', async () => {
      const { token } = await register(uniqueEmail('earlyfeedback'));
      const created = await createRequest(token);
      await http()
        .post(`/api/requests/${created.id}/feedback`)
        .set('Authorization', `Bearer ${token}`)
        .send({ rating: 5 })
        .expect(409);
    });
  });

  // ==========================================================================
  // 5. Limits and concurrency
  // ==========================================================================
  describe('capacity limits and indivisible check-and-update', () => {
    it('rejects a sixth active request for one requester', async () => {
      const { token } = await register(uniqueEmail('activelimit'));
      for (let i = 1; i <= 5; i += 1) {
        await createRequest(token, { title: `Active request number ${i}` });
      }
      const res = await http()
        .post('/api/requests')
        .set('Authorization', `Bearer ${token}`)
        .send(newRequest({ title: 'This is the sixth active request' }))
        .expect(409);
      expect(res.body.statusCode).toBe(409);
    });

    it('holds the five-active-request limit under competing creations', async () => {
      const { token } = await register(uniqueEmail('racecreate'));
      for (let i = 1; i <= 3; i += 1) {
        await createRequest(token, { title: `Pre-existing request ${i}` });
      }
      const attempts = await Promise.all(
        [4, 5, 6].map((n) =>
          http()
            .post('/api/requests')
            .set('Authorization', `Bearer ${token}`)
            .send(newRequest({ title: `Concurrent request number ${n}` })),
        ),
      );
      const statuses = attempts.map((res) => res.status).sort();
      expect(statuses).toEqual([201, 201, 409]);

      const list = await http()
        .get('/api/requests?limit=50')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(list.body.data.pagination.total).toBe(5);
    });

    it('rejects an unsupported technician category without changing history', async () => {
      const { token } = await register(uniqueEmail('unsupported'));
      const created = await createRequest(token, {
        title: 'Sink in pantry is blocked',
        categoryId: 2,
        priority: 'MEDIUM',
      });
      const before = await details(dispatcherToken, created.id);

      await http()
        .post(`/api/requests/${created.id}/assign`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 3 }) // Usman supports Electrical + IT only.
        .expect(409);

      const after = await details(dispatcherToken, created.id);
      expect(after.body.data.status).toBe('OPEN');
      expect(after.body.data.history).toHaveLength(before.body.data.history.length);
    });

    it('rejects a fourth active job for one technician', async () => {
      const { token } = await register(uniqueEmail('techlimit'));
      const requests = [];
      for (let i = 1; i <= 4; i += 1) {
        requests.push(
          await createRequest(token, {
            title: `Furniture capacity request ${i}`,
            categoryId: 4,
            priority: 'LOW',
          }),
        );
      }
      for (let i = 0; i < 3; i += 1) {
        await http()
          .post(`/api/requests/${requests[i].id}/assign`)
          .set('Authorization', `Bearer ${dispatcherToken}`)
          .send({ technicianId: 5 }) // Hamza supports all four categories.
          .expect(200);
      }
      const before = await details(dispatcherToken, requests[3].id);
      await http()
        .post(`/api/requests/${requests[3].id}/assign`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 5 })
        .expect(409);
      const after = await details(dispatcherToken, requests[3].id);
      expect(after.body.data.status).toBe('OPEN');
      expect(after.body.data.history).toHaveLength(before.body.data.history.length);
    });

    it('holds the three-job limit under competing assignments', async () => {
      const { token } = await register(uniqueEmail('raceassign'));
      const requests = [];
      for (let i = 1; i <= 4; i += 1) {
        requests.push(
          await createRequest(token, {
            title: `Concurrent assignment request ${i}`,
            categoryId: 2,
            priority: 'MEDIUM',
          }),
        );
      }
      const attempts = await Promise.all(
        requests.map((created) =>
          http()
            .post(`/api/requests/${created.id}/assign`)
            .set('Authorization', `Bearer ${dispatcherToken}`)
            .send({ technicianId: 4 }), // Sana starts this test with zero active jobs.
        ),
      );
      const statuses = attempts.map((res) => res.status).sort();
      expect(statuses).toEqual([200, 200, 200, 409]);

      const report = await http()
        .get('/api/reports/technicians')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(200);
      const sana = report.body.data.find((t: any) => t.technicianId === 4);
      expect(sana.currentWorkload).toBe(3);
    });
  });

  // ==========================================================================
  // 6. Search, filters, pagination, category lifecycle
  // ==========================================================================
  describe('search, filters, pagination and category deactivation', () => {
    it('combines filters, searches case-insensitively and paginates scoped data', async () => {
      const { token, user } = await register(uniqueEmail('search'));
      await createRequest(token, {
        title: 'Broken projector in Lab A',
        categoryId: 3,
        priority: 'HIGH',
      });
      await createRequest(token, {
        title: 'Broken projector in Lab B',
        categoryId: 3,
        priority: 'LOW',
      });
      await createRequest(token, {
        title: 'Leaking tap in pantry',
        categoryId: 2,
        priority: 'HIGH',
      });

      const search = await http()
        .get('/api/requests?search=PROJECTOR')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(search.body.data.pagination.total).toBe(2);

      const combined = await http()
        .get('/api/requests?search=projector&categoryId=3&status=OPEN&priority=HIGH')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(combined.body.data.pagination.total).toBe(1);
      expect(combined.body.data.items[0].title).toContain('Lab A');

      const paged = await http()
        .get('/api/requests?page=2&limit=2')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(paged.body.data.items).toHaveLength(1);
      expect(paged.body.data.pagination).toMatchObject({
        page: 2,
        limit: 2,
        total: 3,
      });

      // Another requester's token must not see these records.
      const bilalList = await http()
        .get('/api/requests?limit=50')
        .set('Authorization', `Bearer ${bilalToken}`)
        .expect(200);
      expect(
        bilalList.body.data.items.every((item: any) => item.requesterId !== user.id),
      ).toBe(true);

      // Dispatcher sees everyone's requests.
      const all = await http()
        .get('/api/requests?limit=50')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(200);
      expect(all.body.data.pagination.total).toBeGreaterThanOrEqual(3);
      expect(all.body.data.pagination.limit).toBe(50);
    });

    it('creates, updates and deactivates a category without deleting history', async () => {
      const categoryName = `Lab Equipment ${Date.now()}`;
      const category = await http()
        .post('/api/categories')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({
          name: categoryName,
          description: 'Specialist equipment used in teaching laboratories.',
        })
        .expect(201);
      const categoryId = category.body.data.id;

      await http()
        .post('/api/categories')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({
          name: categoryName.toUpperCase(),
          description: 'Duplicate category name should be rejected.',
        })
        .expect(409);

      const updated = await http()
        .patch(`/api/categories/${categoryId}`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ description: 'Updated description for laboratory equipment.' })
        .expect(200);
      expect(updated.body.data.description).toContain('Updated');

      const { token } = await register(uniqueEmail('categorylifecycle'));
      const created = await createRequest(token, {
        title: 'Microscope lamp is not working',
        categoryId,
      });

      await http()
        .patch(`/api/categories/${categoryId}`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ active: false })
        .expect(200);

      const activeCategories = await http()
        .get('/api/categories')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(
        activeCategories.body.data.some((item: any) => item.id === categoryId),
      ).toBe(false);

      await http()
        .post('/api/requests')
        .set('Authorization', `Bearer ${token}`)
        .send(newRequest({ title: 'New request for inactive category', categoryId }))
        .expect(409);

      const historical = await details(token, created.id);
      expect(historical.body.data.categoryId).toBe(categoryId);
      expect(historical.body.data.category.active).toBe(false);
    });

    it('rejects category edits with an empty body and unknown fields', async () => {
      await http()
        .patch('/api/categories/1')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({})
        .expect(400);
      await http()
        .patch('/api/categories/1')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ categoryId: 99 })
        .expect(400);
    });
  });

  // ==========================================================================
  // 7. Cross-cutting lifecycle
  // ==========================================================================
  describe('request ID, response wrapping and failure behaviour', () => {
    it('returns matching X-Request-Id headers and wraps successful JSON', async () => {
      const res = await http()
        .get('/api/categories')
        .set('Authorization', `Bearer ${aminaToken}`)
        .expect(200);
      expect(res.headers['x-request-id']).toBeTruthy();
      expect(res.body.success).toBe(true);
      expect(res.body.requestId).toBe(res.headers['x-request-id']);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('uses standard error responses (not wrapped) for 400 and 401', async () => {
      const bad = await http()
        .get('/api/requests?page=0')
        .set('Authorization', `Bearer ${aminaToken}`)
        .expect(400);
      expect(bad.headers['x-request-id']).toBeTruthy();
      expect(bad.body.success).toBeUndefined();
      expect(bad.body.statusCode).toBe(400);

      const unauthorized = await http().get('/api/requests').expect(401);
      expect(unauthorized.body.success).toBeUndefined();
      expect(unauthorized.body.statusCode).toBe(401);
    });

    it('leaves request, assignment and history unchanged after a failed action', async () => {
      const { token } = await register(uniqueEmail('failedaction'));
      const created = await createRequest(token, {
        title: 'Failed action must not mutate data',
      });
      const before = await details(dispatcherToken, created.id);

      await http()
        .post(`/api/requests/${created.id}/start`)
        .set('Authorization', `Bearer ${tech1Token}`)
        .expect(403);

      const after = await details(dispatcherToken, created.id);
      expect(after.body.data.status).toBe(before.body.data.status);
      expect(after.body.data.assignedTechnicianId).toBe(
        before.body.data.assignedTechnicianId,
      );
      expect(after.body.data.history).toEqual(before.body.data.history);
    });
  });
});
