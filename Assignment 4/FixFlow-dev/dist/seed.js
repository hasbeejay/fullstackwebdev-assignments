"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const core_1 = require("@nestjs/core");
const common_1 = require("@nestjs/common");
const app_module_1 = require("./app.module");
const seed_data_1 = require("./seed/seed-data");
const storage_tokens_1 = require("./storage/storage.tokens");
async function main() {
    process.env.SEED_ON_START = 'false';
    const reset = process.argv.includes('--reset');
    const app = await core_1.NestFactory.createApplicationContext(app_module_1.AppModule, {
        logger: ['log', 'error', 'warn'],
    });
    const store = app.get(storage_tokens_1.FIXFLOW_STORE);
    if (reset) {
        await store.reset();
    }
    if ((await store.listUsers()).length === 0) {
        await (0, seed_data_1.seedStore)(store);
    }
    const requests = await store.listRequests();
    const historyCounts = await Promise.all(requests.map((request) => store.listHistoryByRequestId(request.id)));
    const counts = {
        users: (await store.listUsers()).length,
        technicians: (await store.listTechnicians()).length,
        categories: (await store.listCategories()).length,
        requests: requests.length,
        history: historyCounts.reduce((sum, rows) => sum + rows.length, 0),
        feedback: (await store.listFeedback()).length,
    };
    common_1.Logger.log('Seed completed', 'Seed');
    common_1.Logger.log(JSON.stringify(counts, null, 2), 'Seed');
    common_1.Logger.log('Demo accounts (password is documented in README.md):', 'Seed');
    for (const account of seed_data_1.DEMO_ACCOUNTS) {
        common_1.Logger.log(`${account.role.padEnd(10)} ${account.email}`, 'Seed');
    }
    await app.close();
}
main().catch((error) => {
    console.error(error);
    process.exit(1);
});
//# sourceMappingURL=seed.js.map