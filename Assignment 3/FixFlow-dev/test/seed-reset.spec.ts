import { InMemoryStorage } from '../src/storage/in-memory.storage';
import { DEMO_PASSWORD, seedStore } from '../src/seed/seed-data';

describe('seed reproducibility and storage reset', () => {
  it('builds identical stable IDs in a fresh store and does not share state', () => {
    const first = new InMemoryStorage();
    seedStore(first);
    const second = new InMemoryStorage();
    seedStore(second);

    const summary = (store: InMemoryStorage) => ({
      users: store.listUsers().map((user) => ({
        id: user.id,
        email: user.email,
        role: user.role,
        supportedCategoryIds: user.supportedCategoryIds,
      })),
      categories: store.listCategories().map((category) => ({
        id: category.id,
        name: category.name,
        active: category.active,
      })),
      requests: store.listRequests().map((request) => ({
        id: request.id,
        requesterId: request.requesterId,
        status: request.status,
        assignedTechnicianId: request.assignedTechnicianId,
      })),
      history: store
        .listRequests()
        .map((request) => store.listHistoryByRequestId(request.id).length),
      feedback: store.listFeedback().map((entry) => ({
        requestId: entry.requestId,
        technicianId: entry.technicianId,
        rating: entry.rating,
      })),
    });

    expect(summary(second)).toEqual(summary(first));
    expect(first.listUsers()).toHaveLength(6);
    expect(first.listTechnicians()).toHaveLength(3);
    expect(first.listCategories()).toHaveLength(4);
    expect(first.listRequests()).toHaveLength(5);
    expect(first.listFeedback()).toHaveLength(1);
    expect(first.listRequests().map((request) => request.id)).toEqual([
      1, 2, 3, 4, 5,
    ]);

    const amina = first.findUserByEmail('amina.requester@fixflow.test');
    expect(amina.passwordHash).not.toBe(DEMO_PASSWORD);
    expect(amina.passwordHash).toMatch(/^\$2[aby]\$/);

    // Mutating one store must never leak into a freshly seeded store.
    first.createCategory({
      name: 'Temporary Reset Category',
      description: 'This category only exists in the first store instance.',
      active: true,
    });
    expect(first.listCategories()).toHaveLength(5);
    expect(second.listCategories()).toHaveLength(4);
  });
});
