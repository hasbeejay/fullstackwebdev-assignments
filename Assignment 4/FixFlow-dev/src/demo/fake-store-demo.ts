import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { FIXFLOW_STORE } from '../storage/storage.tokens';
import { InMemoryStorage } from '../storage/in-memory.storage';
import { CreateUserInput } from '../storage/storage.contract';
import { UsersService } from '../users/users.service';

/**
 * Evidence script: replace the FIXFLOW_STORE binding with a small fake and
 * reuse the real UsersService unchanged. Run with `npm run demo:store`.
 */
class FakeStorage extends InMemoryStorage {
  writes = 0;

  override async createUser(input: CreateUserInput) {
    this.writes += 1;
    return super.createUser(input);
  }
}

async function main() {
  const moduleRef = await Test.createTestingModule({
    providers: [
      UsersService,
      { provide: FIXFLOW_STORE, useClass: FakeStorage },
    ],
  }).compile();

  const users = moduleRef.get(UsersService);
  const store = moduleRef.get<FakeStorage>(FIXFLOW_STORE);

  const user = await users.createRequester({
    fullName: 'Storage Swap Demo',
    email: 'Swap.Demo@FixFlow.test',
    password: 'Secret123',
  });

  console.log('Injected storage class :', store.constructor.name);
  console.log('createUser calls       :', store.writes);
  console.log('Public user returned   :', JSON.stringify(user, null, 2));
  console.log('Password hash exposed  :', 'passwordHash' in (user as object));
  console.log('\nThe UsersService source was not edited; only the token binding changed.');

  await moduleRef.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
