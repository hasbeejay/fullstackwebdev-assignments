"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const testing_1 = require("@nestjs/testing");
const storage_tokens_1 = require("../storage/storage.tokens");
const in_memory_storage_1 = require("../storage/in-memory.storage");
const users_service_1 = require("../users/users.service");
class FakeStorage extends in_memory_storage_1.InMemoryStorage {
    constructor() {
        super(...arguments);
        this.writes = 0;
    }
    async createUser(input) {
        this.writes += 1;
        return super.createUser(input);
    }
}
async function main() {
    const moduleRef = await testing_1.Test.createTestingModule({
        providers: [
            users_service_1.UsersService,
            { provide: storage_tokens_1.FIXFLOW_STORE, useClass: FakeStorage },
        ],
    }).compile();
    const users = moduleRef.get(users_service_1.UsersService);
    const store = moduleRef.get(storage_tokens_1.FIXFLOW_STORE);
    const user = await users.createRequester({
        fullName: 'Storage Swap Demo',
        email: 'Swap.Demo@FixFlow.test',
        password: 'Secret123',
    });
    console.log('Injected storage class :', store.constructor.name);
    console.log('createUser calls       :', store.writes);
    console.log('Public user returned   :', JSON.stringify(user, null, 2));
    console.log('Password hash exposed  :', 'passwordHash' in user);
    console.log('\nThe UsersService source was not edited; only the token binding changed.');
    await moduleRef.close();
}
main().catch((error) => {
    console.error(error);
    process.exit(1);
});
//# sourceMappingURL=fake-store-demo.js.map