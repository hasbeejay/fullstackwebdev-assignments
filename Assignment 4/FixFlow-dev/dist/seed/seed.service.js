"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var SeedService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SeedService = void 0;
const common_1 = require("@nestjs/common");
const storage_tokens_1 = require("../storage/storage.tokens");
const seed_data_1 = require("./seed-data");
let SeedService = SeedService_1 = class SeedService {
    constructor(store) {
        this.store = store;
        this.logger = new common_1.Logger(SeedService_1.name);
    }
    async onApplicationBootstrap() {
        if (process.env.SEED_ON_START === 'false') {
            this.logger.log('Seeding disabled by SEED_ON_START=false');
            return;
        }
        if ((await this.store.listUsers()).length > 0) {
            this.logger.log('Database already contains data - seed skipped');
            return;
        }
        await (0, seed_data_1.seedStore)(this.store);
        this.logger.log('Demo data seeded successfully');
        for (const account of seed_data_1.DEMO_ACCOUNTS) {
            this.logger.log(`DEMO ${account.role.padEnd(10)} ${account.email}`);
        }
    }
};
exports.SeedService = SeedService;
exports.SeedService = SeedService = SeedService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, common_1.Inject)(storage_tokens_1.FIXFLOW_STORE)),
    __metadata("design:paramtypes", [Object])
], SeedService);
//# sourceMappingURL=seed.service.js.map