import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/setup-app';
import { FIXFLOW_STORE } from '../src/storage/storage.constants';
import type { FixFlowStore } from '../src/storage/storage.types';

/**
 * End-to-end acceptance suite for the FixFlow API.
 * Every test starts from the same reproducible seed, so tests are independent.
 */
describe('FixFlow API (e2e)', () => {
  let app: INestApplication<App>;
  let server: App;
  let store: FixFlowStore;
  let jwtService: JwtService;

  let alice: string; // requester 1
  let bob: string; // requester 2
  let charlie: string; // technician 1 (Electrical, Plumbing)
  let diana: string; // technician 2 (IT Support)
  let evan: string; // technician 3 (Electrical, Furniture)
  let frank: string; // dispatcher

  const PASSWORD = {
    requester: 'Requester123!',
    technician: 'Tech1234!',
    dispatcher: 'Dispatch123!',
  };

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  const validRequest = (overrides: Record<string, unknown> = {}) => ({
    title: 'Broken projector cable in Lab 1',
    description: 'The ceiling projector cable is loose and the display flickers during every lecture.',
    categoryId: 1,
    building: 'Academic Block A',
    room: 'A-201',
    priority: 'MEDIUM',
    ...overrides,
  });

  async function login(email: string, password: string): Promise<string> {
    const res = await request(server).post('/api/auth/login').send({ email, password }).expect(200);
    return res.body.data.accessToken as string;
  }

  async function registerAndLogin(fullName: string, email: string): Promise<string> {
    await request(server)
      .post('/api/auth/register')
      .send({ fullName, email, password: 'Student123!' })
      .expect(201);
    return login(email, 'Student123!');
  }

  async function createRequest(token: string, overrides: Record<string, unknown> = {}) {
    return request(server).post('/api/requests').set(auth(token)).send(validRequest(overrides));
  }

  async function createRequestOk(token: string, overrides: Record<string, unknown> = {}): Promise<number> {
    const res = await createRequest(token, overrides);
    expect(res.status).toBe(201);
    return res.body.data.id as number;
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();

    server = app.getHttpServer();
    store = app.get<FixFlowStore>(FIXFLOW_STORE);
    jwtService = app.get(JwtService);

    alice = await login('alice.requester@university.edu', PASSWORD.requester);
    bob = await login('bob.requester@university.edu', PASSWORD.requester);
    charlie = await login('charlie.tech@university.edu', PASSWORD.technician);
    diana = await login('diana.tech@university.edu', PASSWORD.technician);
    evan = await login('evan.tech@university.edu', PASSWORD.technician);
    frank = await login('frank.dispatcher@university.edu', PASSWORD.dispatcher);
  });

  beforeEach(async () => {
    // Tokens are stateless and the seed keeps stable IDs, so the demo tokens
    // from beforeAll remain valid after each reset.
    await store.resetAndSeed();
  });

  afterAll(async () => {
    await app.close();
  });

  // ---------------------------------------------------------------------------
  // 1. Accounts, authentication, authorization
  // ---------------------------------------------------------------------------
  describe('authentication and registration', () => {
    it('registers a requester, normalizes the email and never exposes hashes', async () => {
      const res = await request(server)
        .post('/api/auth/register')
        .send({
          fullName: '  New Student  ',
          email: '  NEW.Student@Example.COM ',
          password: 'Passw0rd123',
        })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('new.student@example.com');
      expect(res.body.data.user.fullName).toBe('New Student');
      expect(res.body.data.user.role).toBe('REQUESTER');
      expect(res.body.data.user.passwordHash).toBeUndefined();
      expect(res.body.data.user.password).toBeUndefined();
      expect(res.headers['x-request-id']).toBeDefined();
      expect(res.body.requestId).toBe(res.headers['x-request-id']);
    });

    it('rejects duplicate emails case-insensitively and blocks role escalation', async () => {
      await request(server)
        .post('/api/auth/register')
        .send({ fullName: 'First User', email: 'duplicate@example.com', password: 'Passw0rd123' })
        .expect(201);

      await request(server)
        .post('/api/auth/register')
        .send({ fullName: 'Second User', email: 'DUPLICATE@example.com', password: 'Passw0rd123' })
        .expect(409);

      await request(server)
        .post('/api/auth/register')
        .send({
          fullName: 'Sneaky User',
          email: 'sneaky@example.com',
          password: 'Passw0rd123',
          role: 'DISPATCHER',
        })
        .expect(400);

      await request(server)
        .post('/api/auth/register')
        .send({
          fullName: 'Sneaky User',
          email: 'sneaky2@example.com',
          password: 'Passw0rd123',
          userId: 1,
        })
        .expect(400);
    });

    it('rejects weak passwords and invalid login credentials', async () => {
      await request(server)
        .post('/api/auth/register')
        .send({ fullName: 'Short Pass', email: 'short@example.com', password: 'Ab1' })
        .expect(400);

      await request(server)
        .post('/api/auth/register')
        .send({ fullName: 'No Digit', email: 'nodigit@example.com', password: 'PasswordOnly' })
        .expect(400);

      await request(server)
        .post('/api/auth/login')
        .send({ email: 'alice.requester@university.edu', password: 'WrongPassword1' })
        .expect(401);

      await request(server)
        .post('/api/auth/login')
        .send({ email: 'missing@example.com', password: 'Passw0rd123' })
        .expect(401);
    });

    it('rejects missing, malformed and expired tokens with 401', async () => {
      await request(server).get('/api/requests').expect(401);

      await request(server)
        .get('/api/requests')
        .set('Authorization', 'Bearer not-a-real-token')
        .expect(401);

      const expired = jwtService.sign({
        sub: 1,
        email: 'alice.requester@university.edu',
        fullName: 'Alice Johnson',
        role: 'REQUESTER',
        exp: Math.floor(Date.now() / 1000) - 60,
      });

      await request(server).get('/api/requests').set(auth(expired)).expect(401);
    });

    it('enforces roles and cross-record ownership', async () => {
      // Requester cannot manage categories, technician cannot assign, dispatcher cannot create requests.
      await request(server)
        .post('/api/categories')
        .set(auth(alice))
        .send({ name: 'Networking', description: 'Network points and switches across campus.' })
        .expect(403);

      await request(server)
        .post('/api/requests/1/assign')
        .set(auth(charlie))
        .send({ technicianId: 3 })
        .expect(403);

      await request(server)
        .post('/api/requests')
        .set(auth(frank))
        .send(validRequest())
        .expect(403);

      // Alice cannot read or edit Bob's request (id 3).
      await request(server).get('/api/requests/3').set(auth(alice)).expect(403);
      await request(server).get('/api/requests/1').set(auth(bob)).expect(403);
      await request(server)
        .patch('/api/requests/3')
        .set(auth(alice))
        .send({ title: 'Hijacked request title' })
        .expect(403);
    });
  });

  // ---------------------------------------------------------------------------
  // 2. Catalog, search, filters, pagination
  // ---------------------------------------------------------------------------
  describe('catalog and discovery', () => {
    it('lists active categories and lets only dispatchers deactivate them', async () => {
      const list = await request(server).get('/api/categories').set(auth(alice)).expect(200);
      expect(list.body.data).toHaveLength(4);
      expect(list.body.data.map((category: { name: string }) => category.name)).toEqual([
        'Electrical',
        'Plumbing',
        'IT Support',
        'Furniture',
      ]);

      await request(server)
        .patch('/api/categories/4')
        .set(auth(alice))
        .send({ active: false })
        .expect(403);

      const deactivated = await request(server)
        .patch('/api/categories/4')
        .set(auth(frank))
        .send({ active: false })
        .expect(200);
      expect(deactivated.body.data.active).toBe(false);

      const activeOnly = await request(server).get('/api/categories').set(auth(alice)).expect(200);
      expect(activeOnly.body.data).toHaveLength(3);
      expect(
        activeOnly.body.data.some((category: { id: number }) => category.id === 4),
      ).toBe(false);

      // New requests for the deactivated category are rejected.
      await createRequest(alice, { categoryId: 4 }).then((res) => expect(res.status).toBe(400));

      // Historical requests are preserved.
      const all = await request(server).get('/api/requests').set(auth(frank)).expect(200);
      expect(all.body.data.pagination.total).toBe(4);
      expect(
        all.body.data.items.some(
          (item: { id: number; categoryId: number }) => item.id === 4 && item.categoryId === 4,
        ),
      ).toBe(true);

      await request(server)
        .patch('/api/categories/4')
        .set(auth(frank))
        .send({ active: true })
        .expect(200);
    });

    it('combines search, filters and pagination while scoping records first', async () => {
      const dispatcherPage = await request(server)
        .get('/api/requests?page=1&limit=2')
        .set(auth(frank))
        .expect(200);
      expect(dispatcherPage.body.data.items).toHaveLength(2);
      expect(dispatcherPage.body.data.pagination).toEqual({
        page: 1,
        limit: 2,
        total: 4,
        totalPages: 2,
      });

      const secondPage = await request(server)
        .get('/api/requests?page=2&limit=2')
        .set(auth(frank))
        .expect(200);
      expect(secondPage.body.data.items).toHaveLength(2);

      const search = await request(server)
        .get('/api/requests?search=PROJECTOR')
        .set(auth(frank))
        .expect(200);
      expect(search.body.data.pagination.total).toBe(1);
      expect(search.body.data.items[0].id).toBe(2);

      const categoryFilter = await request(server)
        .get('/api/requests?categoryId=1')
        .set(auth(frank))
        .expect(200);
      expect(categoryFilter.body.data.pagination.total).toBe(1);

      const statusFilter = await request(server)
        .get('/api/requests?status=IN_PROGRESS')
        .set(auth(frank))
        .expect(200);
      expect(statusFilter.body.data.pagination.total).toBe(1);
      expect(statusFilter.body.data.items[0].id).toBe(3);

      const priorityFilter = await request(server)
        .get('/api/requests?priority=HIGH')
        .set(auth(frank))
        .expect(200);
      expect(priorityFilter.body.data.pagination.total).toBe(2);

      const combined = await request(server)
        .get('/api/requests?search=sink&categoryId=2&status=IN_PROGRESS&priority=HIGH')
        .set(auth(frank))
        .expect(200);
      expect(combined.body.data.pagination.total).toBe(1);
      expect(combined.body.data.items[0].id).toBe(3);

      // Scoping happens before totals.
      const aliceList = await request(server).get('/api/requests').set(auth(alice)).expect(200);
      expect(aliceList.body.data.pagination.total).toBe(2);

      const bobList = await request(server).get('/api/requests').set(auth(bob)).expect(200);
      expect(bobList.body.data.pagination.total).toBe(2);

      const charlieList = await request(server).get('/api/requests').set(auth(charlie)).expect(200);
      expect(charlieList.body.data.pagination.total).toBe(1);
      expect(charlieList.body.data.items[0].id).toBe(3);

      const dianaList = await request(server).get('/api/requests').set(auth(diana)).expect(200);
      expect(dianaList.body.data.pagination.total).toBe(1);
    });

    it('sorts newest first with ID as a tie-breaker', async () => {
      const newId = await createRequestOk(alice, { title: 'Newest request in the block' });
      const res = await request(server).get('/api/requests?limit=1').set(auth(alice)).expect(200);
      expect(res.body.data.items[0].id).toBe(newId);
      expect(res.body.data.pagination.total).toBe(3);
    });

    it('returns request details with assignment and chronological history', async () => {
      const res = await request(server).get('/api/requests/2').set(auth(alice)).expect(200);
      expect(res.body.data.request.id).toBe(2);
      expect(res.body.data.assignment.technicianId).toBe(4);
      expect(res.body.data.history.map((event: { newStatus: string }) => event.newStatus)).toEqual([
        'OPEN',
        'ASSIGNED',
      ]);
    });
  });

  // ---------------------------------------------------------------------------
  // 3. Request workflow
  // ---------------------------------------------------------------------------
  describe('request workflow', () => {
    it('completes OPEN -> ASSIGNED -> IN_PROGRESS -> RESOLVED -> CLOSED and records feedback', async () => {
      const id = await createRequestOk(alice, { categoryId: 1, priority: 'HIGH' });

      const assigned = await request(server)
        .post(`/api/requests/${id}/assign`)
        .set(auth(frank))
        .send({ technicianId: 3 })
        .expect(200);
      expect(assigned.body.data.status).toBe('ASSIGNED');
      expect(assigned.body.data.assignedTechnicianId).toBe(3);

      await request(server).post(`/api/requests/${id}/start`).set(auth(charlie)).expect(200);

      const resolved = await request(server)
        .post(`/api/requests/${id}/resolve`)
        .set(auth(charlie))
        .send({ resolutionNote: 'Replaced the damaged projector cable and tested the display.' })
        .expect(200);
      expect(resolved.body.data.status).toBe('RESOLVED');

      const closed = await request(server)
        .post(`/api/requests/${id}/close`)
        .set(auth(alice))
        .expect(200);
      expect(closed.body.data.status).toBe('CLOSED');

      const feedback = await request(server)
        .post(`/api/requests/${id}/feedback`)
        .set(auth(alice))
        .send({ rating: 5, comment: 'Fast and professional.' })
        .expect(201);
      expect(feedback.body.data.rating).toBe(5);
      expect(feedback.body.data.technicianId).toBe(3);

      const details = await request(server).get(`/api/requests/${id}`).set(auth(alice)).expect(200);
      expect(details.body.data.history.map((event: { newStatus: string }) => event.newStatus)).toEqual([
        'OPEN',
        'ASSIGNED',
        'IN_PROGRESS',
        'RESOLVED',
        'CLOSED',
      ]);
      expect(details.body.data.assignment.technicianId).toBe(3);

      const dashboard = await request(server).get('/api/dashboard').set(auth(alice)).expect(200);
      expect(dashboard.body.data.role).toBe('REQUESTER');
      expect(dashboard.body.data.countsByStatus.CLOSED).toBe(1);

      const report = await request(server).get('/api/reports/technicians').set(auth(frank)).expect(200);
      const charlieReport = report.body.data.find(
        (entry: { technicianId: number }) => entry.technicianId === 3,
      );
      expect(charlieReport.feedbackCount).toBe(1);
      expect(charlieReport.averageRating).toBe(5);
    });

    it('rejects completion before starting and actions by an unassigned technician', async () => {
      const id = await createRequestOk(alice, { categoryId: 1 });
      await request(server)
        .post(`/api/requests/${id}/assign`)
        .set(auth(frank))
        .send({ technicianId: 3 })
        .expect(200);

      await request(server)
        .post(`/api/requests/${id}/resolve`)
        .set(auth(charlie))
        .send({ resolutionNote: 'Trying to finish before the work has even started.' })
        .expect(409);

      // Request 2 is assigned to Diana, so Charlie cannot start it.
      await request(server).post('/api/requests/2/start').set(auth(charlie)).expect(403);

      // The owner cannot start work either (role guard).
      await request(server).post(`/api/requests/${id}/start`).set(auth(alice)).expect(403);

      await request(server).post(`/api/requests/${id}/start`).set(auth(charlie)).expect(200);
      await request(server)
        .post(`/api/requests/${id}/resolve`)
        .set(auth(charlie))
        .send({ resolutionNote: 'Tightened the connector and confirmed a stable signal.' })
        .expect(200);

      // Technicians cannot close; the owner can.
      await request(server).post(`/api/requests/${id}/close`).set(auth(charlie)).expect(403);
      await request(server).post(`/api/requests/${id}/close`).set(auth(alice)).expect(200);
    });

    it('allows edits and cancellation only while OPEN', async () => {
      const id = await createRequestOk(alice, { categoryId: 1 });

      const edited = await request(server)
        .patch(`/api/requests/${id}`)
        .set(auth(alice))
        .send({ title: 'Updated projector cable issue' })
        .expect(200);
      expect(edited.body.data.title).toBe('Updated projector cable issue');
      expect(edited.body.data.status).toBe('OPEN');

      // Editing does not add audit history.
      const details = await request(server).get(`/api/requests/${id}`).set(auth(alice)).expect(200);
      expect(details.body.data.history).toHaveLength(1);

      await request(server).patch(`/api/requests/${id}`).set(auth(bob)).send({ room: 'B-1' }).expect(403);

      await request(server)
        .post(`/api/requests/${id}/assign`)
        .set(auth(frank))
        .send({ technicianId: 3 })
        .expect(200);

      await request(server)
        .patch(`/api/requests/${id}`)
        .set(auth(alice))
        .send({ room: 'B-2' })
        .expect(409);
      await request(server).post(`/api/requests/${id}/cancel`).set(auth(alice)).expect(409);

      const cancellable = await createRequestOk(alice, { categoryId: 1 });
      const cancelled = await request(server)
        .post(`/api/requests/${cancellable}/cancel`)
        .set(auth(alice))
        .expect(200);
      expect(cancelled.body.data.status).toBe('CANCELLED');
    });

    it('reopens RESOLVED work, clears the assignment and preserves history', async () => {
      const id = await createRequestOk(alice, { categoryId: 1 });
      await request(server)
        .post(`/api/requests/${id}/assign`)
        .set(auth(frank))
        .send({ technicianId: 3 })
        .expect(200);
      await request(server).post(`/api/requests/${id}/start`).set(auth(charlie)).expect(200);
      await request(server)
        .post(`/api/requests/${id}/resolve`)
        .set(auth(charlie))
        .send({ resolutionNote: 'Replaced the cable and verified the projector signal.' })
        .expect(200);

      const reason = 'The display flickered again during the next lecture.';
      const reopened = await request(server)
        .post(`/api/requests/${id}/reopen`)
        .set(auth(alice))
        .send({ reason })
        .expect(200);
      expect(reopened.body.data.status).toBe('OPEN');
      expect(reopened.body.data.assignedTechnicianId).toBeNull();

      const details = await request(server).get(`/api/requests/${id}`).set(auth(alice)).expect(200);
      expect(details.body.data.assignment).toBeNull();
      expect(details.body.data.history).toHaveLength(5);
      expect(details.body.data.history[4]).toMatchObject({
        oldStatus: 'RESOLVED',
        newStatus: 'OPEN',
        note: reason,
      });

      // Reassign to Evan, finish, close and verify feedback attribution.
      await request(server)
        .post(`/api/requests/${id}/assign`)
        .set(auth(frank))
        .send({ technicianId: 5 })
        .expect(200);
      await request(server).post(`/api/requests/${id}/start`).set(auth(evan)).expect(200);
      await request(server)
        .post(`/api/requests/${id}/resolve`)
        .set(auth(evan))
        .send({ resolutionNote: 'Replaced the whole ceiling cable run and secured the tray.' })
        .expect(200);
      await request(server).post(`/api/requests/${id}/close`).set(auth(alice)).expect(200);
      await request(server)
        .post(`/api/requests/${id}/feedback`)
        .set(auth(alice))
        .send({ rating: 4 })
        .expect(201);

      const report = await request(server).get('/api/reports/technicians').set(auth(frank)).expect(200);
      const evanReport = report.body.data.find(
        (entry: { technicianId: number }) => entry.technicianId === 5,
      );
      const charlieReport = report.body.data.find(
        (entry: { technicianId: number }) => entry.technicianId === 3,
      );
      expect(evanReport.feedbackCount).toBe(2); // seed rating 5 + new rating 4
      expect(evanReport.averageRating).toBe(4.5);
      expect(charlieReport.feedbackCount).toBe(0);
      expect(charlieReport.averageRating).toBeNull();
    });

    it('rejects reopening when the requester already has five active requests', async () => {
      // Alice already has two active seed requests.
      await createRequestOk(alice, { categoryId: 3, title: 'Extra IT request one' });
      await createRequestOk(alice, { categoryId: 3, title: 'Extra IT request two' });
      await createRequestOk(alice, { categoryId: 3, title: 'Extra IT request three' });

      // Resolve the seeded ASSIGNED request (id 2); it stays active as RESOLVED.
      await request(server).post('/api/requests/2/start').set(auth(diana)).expect(200);
      await request(server)
        .post('/api/requests/2/resolve')
        .set(auth(diana))
        .send({ resolutionNote: 'Reseated the HDMI board and verified the projector input.' })
        .expect(200);

      await request(server)
        .post('/api/requests/2/reopen')
        .set(auth(alice))
        .send({ reason: 'The projector failed again in the next class.' })
        .expect(409);

      const details = await request(server).get('/api/requests/2').set(auth(alice)).expect(200);
      expect(details.body.data.request.status).toBe('RESOLVED');
      expect(details.body.data.assignment.technicianId).toBe(4);
    });

    it('enforces the five active request limit', async () => {
      // Alice starts with two active requests.
      await createRequestOk(alice, { categoryId: 1, title: 'Active request number three' });
      await createRequestOk(alice, { categoryId: 1, title: 'Active request number four' });
      await createRequestOk(alice, { categoryId: 1, title: 'Active request number five' });

      const sixth = await createRequest(alice, {
        categoryId: 1,
        title: 'Active request number six',
      });
      expect(sixth.status).toBe(409);

      const list = await request(server).get('/api/requests').set(auth(alice)).expect(200);
      expect(list.body.data.pagination.total).toBe(5);
    });

    it('rejects wrong-role, unsupported-category and over-capacity assignments', async () => {
      await createRequestOk(alice, { categoryId: 3, title: 'IT request for capacity one' });
      const second = await createRequestOk(alice, {
        categoryId: 3,
        title: 'IT request for capacity two',
      });
      const third = await createRequestOk(alice, {
        categoryId: 3,
        title: 'IT request for capacity three',
      });

      // Wrong role and unsupported category.
      await request(server)
        .post(`/api/requests/${second}/assign`)
        .set(auth(frank))
        .send({ technicianId: 1 })
        .expect(400);
      await request(server)
        .post(`/api/requests/${second}/assign`)
        .set(auth(frank))
        .send({ technicianId: 3 })
        .expect(400);

      // Diana already has 1 active job from the seed; only two more fit.
      await request(server)
        .post(`/api/requests/${second}/assign`)
        .set(auth(frank))
        .send({ technicianId: 4 })
        .expect(200);
      await request(server)
        .post(`/api/requests/${third}/assign`)
        .set(auth(frank))
        .send({ technicianId: 4 })
        .expect(200);

      const firstName = 'IT request for capacity one';
      const open = await request(server)
        .get(`/api/requests?search=${encodeURIComponent(firstName)}`)
        .set(auth(frank))
        .expect(200);
      const openId = open.body.data.items[0].id as number;

      await request(server)
        .post(`/api/requests/${openId}/assign`)
        .set(auth(frank))
        .send({ technicianId: 4 })
        .expect(409);
    });
  });

  // ---------------------------------------------------------------------------
  // 4. Feedback rules
  // ---------------------------------------------------------------------------
  describe('feedback', () => {
    it('rejects early, invalid and duplicate feedback; enforces ownership', async () => {
      const id = await createRequestOk(alice, { categoryId: 1 });
      await request(server)
        .post(`/api/requests/${id}/assign`)
        .set(auth(frank))
        .send({ technicianId: 3 })
        .expect(200);

      // Not started/resolved yet.
      await request(server)
        .post(`/api/requests/${id}/feedback`)
        .set(auth(alice))
        .send({ rating: 5 })
        .expect(409);

      await request(server).post(`/api/requests/${id}/start`).set(auth(charlie)).expect(200);
      await request(server)
        .post(`/api/requests/${id}/resolve`)
        .set(auth(charlie))
        .send({ resolutionNote: 'Adjusted the mounting bracket and verified alignment.' })
        .expect(200);

      // RESOLVED is still not CLOSED.
      await request(server)
        .post(`/api/requests/${id}/feedback`)
        .set(auth(alice))
        .send({ rating: 5 })
        .expect(409);

      await request(server).post(`/api/requests/${id}/close`).set(auth(alice)).expect(200);

      await request(server)
        .post(`/api/requests/${id}/feedback`)
        .set(auth(alice))
        .send({ rating: 6 })
        .expect(400);

      await request(server)
        .post(`/api/requests/${id}/feedback`)
        .set(auth(alice))
        .send({ rating: 0 })
        .expect(400);

      await request(server)
        .post(`/api/requests/${id}/feedback`)
        .set(auth(alice))
        .send({ rating: 5, comment: 'x'.repeat(501) })
        .expect(400);

      await request(server)
        .post(`/api/requests/${id}/feedback`)
        .set(auth(alice))
        .send({ rating: 5, comment: 'Resolved properly and on time.' })
        .expect(201);

      await request(server)
        .post(`/api/requests/${id}/feedback`)
        .set(auth(alice))
        .send({ rating: 4 })
        .expect(409);

      // Bob cannot submit feedback for Alice's request, even though it is closed.
      await request(server)
        .post(`/api/requests/${id}/feedback`)
        .set(auth(bob))
        .send({ rating: 4 })
        .expect(403);
    });
  });

  // ---------------------------------------------------------------------------
  // 5. Validation
  // ---------------------------------------------------------------------------
  describe('validation', () => {
    it('rejects short text, unknown fields, malformed IDs and invalid enums', async () => {
      await createRequest(alice, { description: 'too short' }).then((res) =>
        expect(res.status).toBe(400),
      );
      await createRequest(alice, { title: '     ' }).then((res) => expect(res.status).toBe(400));
      await createRequest(alice, { priority: 'URGENT' }).then((res) => expect(res.status).toBe(400));
      await createRequest(alice, { categoryId: 0 }).then((res) => expect(res.status).toBe(400));
      await createRequest(alice, { status: 'CLOSED' }).then((res) => expect(res.status).toBe(400));
      await createRequest(alice, { requesterId: 2 }).then((res) => expect(res.status).toBe(400));

      await request(server).get('/api/requests/abc').set(auth(alice)).expect(400);
      await request(server).get('/api/requests/0').set(auth(alice)).expect(400);
      await request(server).get('/api/requests/1.5').set(auth(alice)).expect(400);

      await request(server).get('/api/requests?page=0').set(auth(alice)).expect(400);
      await request(server).get('/api/requests?page=1.5').set(auth(alice)).expect(400);
      await request(server).get('/api/requests?limit=51').set(auth(alice)).expect(400);
      await request(server).get('/api/requests?limit=abc').set(auth(alice)).expect(400);
      await request(server).get('/api/requests?status=NOPE').set(auth(alice)).expect(400);
      await request(server).get('/api/requests?priority=URGENT').set(auth(alice)).expect(400);
      await request(server).get('/api/requests?categoryId=1.5').set(auth(alice)).expect(400);
    });

    it('rejects empty updates and prohibited update fields', async () => {
      await request(server).patch('/api/requests/1').set(auth(alice)).send({}).expect(400);
      await request(server)
        .patch('/api/requests/1')
        .set(auth(alice))
        .send({ status: 'CLOSED' })
        .expect(400);
      await request(server)
        .patch('/api/requests/1')
        .set(auth(alice))
        .send({ assignedTechnicianId: 3 })
        .expect(400);
      await request(server)
        .patch('/api/requests/1')
        .set(auth(alice))
        .send({ history: [] })
        .expect(400);
      await request(server)
        .patch('/api/categories/1')
        .set(auth(frank))
        .send({})
        .expect(400);
    });
  });

  // ---------------------------------------------------------------------------
  // 6. Dashboards and reports
  // ---------------------------------------------------------------------------
  describe('dashboards and reports', () => {
    it('returns role-specific summaries derived from stored data', async () => {
      const requester = await request(server).get('/api/dashboard').set(auth(alice)).expect(200);
      expect(requester.body.data).toMatchObject({
        role: 'REQUESTER',
        totalRequests: 2,
        countsByStatus: { OPEN: 1, ASSIGNED: 1, IN_PROGRESS: 0, CLOSED: 0, RESOLVED: 0, CANCELLED: 0 },
      });

      const technician = await request(server).get('/api/dashboard').set(auth(charlie)).expect(200);
      expect(technician.body.data).toMatchObject({
        role: 'TECHNICIAN',
        totalAssigned: 1,
        currentWorkload: 1,
      });
      expect(technician.body.data.countsByStatus.IN_PROGRESS).toBe(1);

      const dispatcher = await request(server).get('/api/dashboard').set(auth(frank)).expect(200);
      expect(dispatcher.body.data).toMatchObject({
        role: 'DISPATCHER',
        totalRequests: 4,
        countsByStatus: { OPEN: 1, ASSIGNED: 1, IN_PROGRESS: 1, CLOSED: 1, RESOLVED: 0, CANCELLED: 0 },
      });
      expect(dispatcher.body.data.countsByCategory).toHaveLength(4);
      expect(dispatcher.body.data.technicianWorkload).toHaveLength(3);

      const evanReport = dispatcher.body.data.technicianWorkload.find(
        (entry: { technicianId: number }) => entry.technicianId === 5,
      );
      expect(evanReport.feedbackCount).toBe(1);
      expect(evanReport.averageRating).toBe(5);

      const charlieReport = dispatcher.body.data.technicianWorkload.find(
        (entry: { technicianId: number }) => entry.technicianId === 3,
      );
      expect(charlieReport.feedbackCount).toBe(0);
      expect(charlieReport.averageRating).toBeNull();

      await request(server).get('/api/reports/technicians').set(auth(alice)).expect(403);
      const reports = await request(server)
        .get('/api/reports/technicians')
        .set(auth(frank))
        .expect(200);
      expect(reports.body.data).toHaveLength(3);
    });
  });

  // ---------------------------------------------------------------------------
  // 7. Cross-cutting behaviour
  // ---------------------------------------------------------------------------
  describe('request lifecycle envelope and concurrency', () => {
    it('returns X-Request-Id and wraps successful responses only', async () => {
      const success = await request(server).get('/api/categories').set(auth(alice)).expect(200);
      expect(success.headers['x-request-id']).toBeDefined();
      expect(success.body).toMatchObject({ success: true });
      expect(success.body.requestId).toBe(success.headers['x-request-id']);
      expect(Array.isArray(success.body.data)).toBe(true);

      const unauthorised = await request(server).get('/api/requests').expect(401);
      expect(unauthorised.body.success).toBeUndefined();
      expect(unauthorised.body.statusCode).toBe(401);
      expect(unauthorised.headers['x-request-id']).toBeDefined();

      const invalid = await request(server)
        .post('/api/requests')
        .set(auth(alice))
        .send({ ...validRequest(), description: 'short' })
        .expect(400);
      expect(invalid.body.success).toBeUndefined();
      expect(invalid.body.statusCode).toBe(400);
    });

    it('holds the active-request limit under concurrent creation', async () => {
      const concurrent = await registerAndLogin('Concurrent Requester', 'concurrent@example.com');

      const responses = await Promise.all(
        Array.from({ length: 6 }, (_, index) =>
          createRequest(concurrent, {
            title: `Concurrent request number ${index + 1}`,
          }),
        ),
      );

      const created = responses.filter((res) => res.status === 201);
      const rejected = responses.filter((res) => res.status === 409);
      expect(created).toHaveLength(5);
      expect(rejected).toHaveLength(1);

      const list = await request(server).get('/api/requests').set(auth(concurrent)).expect(200);
      expect(list.body.data.pagination.total).toBe(5);
    });

    it('holds the technician capacity limit under concurrent assignment and adds no history on failure', async () => {
      const requester = await registerAndLogin('Capacity Requester', 'capacity@example.com');
      const ids = [] as number[];
      for (let index = 0; index < 4; index += 1) {
        ids.push(
          await createRequestOk(requester, {
            categoryId: 1,
            title: `Concurrent capacity request ${index + 1}`,
          }),
        );
      }

      const responses = await Promise.all(
        ids.map((id) =>
          request(server).post(`/api/requests/${id}/assign`).set(auth(frank)).send({ technicianId: 5 }),
        ),
      );

      const assigned = responses.filter((res) => res.status === 200);
      const rejected = responses.filter((res) => res.status === 409);
      expect(assigned).toHaveLength(3);
      expect(rejected).toHaveLength(1);

      const failedIndex = responses.findIndex((res) => res.status === 409);
      const failedDetails = await request(server)
        .get(`/api/requests/${ids[failedIndex]}`)
        .set(auth(requester))
        .expect(200);
      expect(failedDetails.body.data.request.status).toBe('OPEN');
      expect(failedDetails.body.data.assignment).toBeNull();
      expect(failedDetails.body.data.history).toHaveLength(1);

      const evanDashboard = await request(server).get('/api/dashboard').set(auth(evan)).expect(200);
      expect(evanDashboard.body.data.currentWorkload).toBe(3);
    });

    it('resets to the reproducible seed', async () => {
      await registerAndLogin('Temporary User', 'temporary@example.com');
      await createRequestOk(alice);

      await store.resetAndSeed();

      expect(store.listUsers()).toHaveLength(6);
      const list = await request(server).get('/api/requests').set(auth(frank)).expect(200);
      expect(list.body.data.pagination.total).toBe(4);
      expect(store.listFeedback()).toHaveLength(1);
    });
  });
});
