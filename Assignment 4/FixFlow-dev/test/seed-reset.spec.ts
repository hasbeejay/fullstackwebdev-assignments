import { InMemoryStorage } from '../src/storage/in-memory.storage';
import { DEMO_PASSWORD, seedStore } from '../src/seed/seed-data';

describe('seed reproducibility and storage reset', () => {
  it('builds identical stable IDs in a fresh store and does not share state', async () => {
    const first = new InMemoryStorage();
    await seedStore(first);
    const second = new InMemoryStorage();
    await seedStore(second);

    const summary = async (store: InMemoryStorage) => {
      const requests = await store.listRequests();
      return {
        users: (await store.listUsers()).map((user) => ({
          id: user.id,
          email: user.email,
          role: user.role,
          supportedCategoryIds: user.supportedCategoryIds,
        })),
        categories: (await store.listCategories()).map((category) => ({
          id: category.id,
          name: category.name,
          active: category.active,
        })),
        requests: requests.map((request) => ({
          id: request.id,
          requesterId: request.requesterId,
          status: request.status,
          assignedTechnicianId: request.assignedTechnicianId,
        })),
        history: await Promise.all(
          requests.map(async (request) =>
            (await store.listHistoryByRequestId(request.id)).length,
          ),
        ),
        feedback: (await store.listFeedback()).map((entry) => ({
          requestId: entry.requestId,
          technicianId: entry.technicianId,
          rating: entry.rating,
        })),
      };
    };

    expect(await summary(second)).toEqual(await summary(first));
    expect(await first.listUsers()).toHaveLength(6);
    expect(await first.listTechnicians()).toHaveLength(3);
    expect(await first.listCategories()).toHaveLength(4);
    expect(await first.listRequests()).toHaveLength(5);
    expect(await first.listFeedback()).toHaveLength(1);
    expect((await first.listRequests()).map((request) => request.id)).toEqual([
      1, 2, 3, 4, 5,
    ]);

    const amina = await first.findUserByEmail('amina.requester@fixflow.test');
    expect(amina).toBeDefined();
    expect(amina!.passwordHash).not.toBe(DEMO_PASSWORD);
    expect(amina!.passwordHash).toMatch(/^\$2[aby]\$/);

    // Mutating one store must never leak into a freshly seeded store.
    await first.createCategory({
      name: 'Temporary Reset Category',
      description: 'This category only exists in the first store instance.',
      active: true,
    });
    expect(await first.listCategories()).toHaveLength(5);
    expect(await second.listCategories()).toHaveLength(4);
  });
});
