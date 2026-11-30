import { Test } from '@nestjs/testing';
import { CategoriesService } from '../categories/categories.service';
import { InMemoryFixFlowStore } from './in-memory-fixflow.store';
import { FIXFLOW_STORE } from './storage.constants';
import type { CategoryRecord } from './storage.types';

/**
 * Demonstrates the custom-provider requirement: a second small store
 * implementation replaces FIXFLOW_STORE in the DI container without any change
 * to CategoriesService (or any other business service).
 */
class FakeFixFlowStore extends InMemoryFixFlowStore {
  override listCategories(): CategoryRecord[] {
    const now = new Date();
    return [
      {
        id: 999,
        name: 'Fake Category From Replacement Store',
        description: 'This category only exists in the fake store used by the test.',
        active: true,
        createdAt: now,
        updatedAt: now,
      },
    ];
  }
}

describe('FIXFLOW_STORE provider replacement', () => {
  it('uses a fake store when the injection token binding is replaced', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        CategoriesService,
        {
          provide: FIXFLOW_STORE,
          useValue: new FakeFixFlowStore(),
        },
      ],
    }).compile();

    const categoriesService = moduleRef.get(CategoriesService);
    const categories = categoriesService.listActive();

    expect(categories).toHaveLength(1);
    expect(categories[0]).toMatchObject({
      id: 999,
      name: 'Fake Category From Replacement Store',
      active: true,
    });
  });
});
