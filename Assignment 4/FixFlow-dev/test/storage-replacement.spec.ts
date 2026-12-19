import { Test } from '@nestjs/testing';
import { FIXFLOW_STORE } from '../src/storage/storage.tokens';
import { InMemoryStorage } from '../src/storage/in-memory.storage';
import { CreateUserInput } from '../src/storage/storage.contract';
import { UsersService } from '../src/users/users.service';

/**
 * A second, deliberately small storage implementation. It extends the
 * in-memory store only to count writes; the business service below is the
 * real UsersService and its source code is not modified.
 */
class RecordingStorage extends InMemoryStorage {
  createUserCalls = 0;

  override async createUser(input: CreateUserInput) {
    this.createUserCalls += 1;
    return super.createUser(input);
  }
}

describe('FIXFLOW_STORE token replacement', () => {
  it('injects the replacement implementation without changing UsersService', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: FIXFLOW_STORE, useClass: RecordingStorage },
      ],
    }).compile();

    const usersService = moduleRef.get(UsersService);
    const fakeStore = moduleRef.get<RecordingStorage>(FIXFLOW_STORE);

    const created = await usersService.createRequester({
      fullName: 'Token Swap Tester',
      email: 'Token.Swap@Example.test',
      password: 'Secret123',
    });

    expect(created.email).toBe('token.swap@example.test');
    expect((created as any).passwordHash).toBeUndefined();
    expect(fakeStore.createUserCalls).toBe(1);
    expect(await fakeStore.findUserByEmail('token.swap@example.test')).toBeDefined();

    // Duplicate detection still runs through the replacement binding.
    await expect(
      usersService.createRequester({
        fullName: 'Second Attempt',
        email: 'token.swap@example.test',
        password: 'Secret123',
      }),
    ).rejects.toMatchObject({ status: 409 });
    expect(fakeStore.createUserCalls).toBe(1);
  });

  it('is not the default InMemoryStorage binding used by the application', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: FIXFLOW_STORE, useClass: RecordingStorage },
      ],
    }).compile();
    const fakeStore = moduleRef.get<RecordingStorage>(FIXFLOW_STORE);
    expect(fakeStore).toBeInstanceOf(RecordingStorage);
    expect(fakeStore.constructor.name).toBe('RecordingStorage');
  });
});
