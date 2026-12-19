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
Object.defineProperty(exports, "__esModule", { value: true });
exports.UsersService = void 0;
exports.normalizeEmail = normalizeEmail;
const common_1 = require("@nestjs/common");
const bcryptjs_1 = require("bcryptjs");
const entities_1 = require("../storage/entities");
const storage_tokens_1 = require("../storage/storage.tokens");
function normalizeEmail(email) {
    return email.trim().toLowerCase();
}
let UsersService = class UsersService {
    constructor(store) {
        this.store = store;
    }
    async createRequester(input) {
        const passwordHash = await (0, bcryptjs_1.hash)(input.password, 10);
        const email = normalizeEmail(input.email);
        return this.store.withTransaction(async (tx) => {
            if (await tx.findUserByEmail(email)) {
                throw new common_1.ConflictException('An account with this email already exists');
            }
            const user = await tx.createUser({
                fullName: input.fullName,
                email,
                passwordHash,
                role: entities_1.Role.REQUESTER,
                supportedCategoryIds: [],
            });
            return (0, entities_1.toPublicUser)(user);
        });
    }
    async findRecordByEmail(email) {
        return this.store.findUserByEmail(normalizeEmail(email));
    }
    async getRecordById(id) {
        const user = await this.store.findUserById(id);
        if (!user)
            throw new common_1.NotFoundException('User not found');
        return user;
    }
    async getPublicById(id) {
        return (0, entities_1.toPublicUser)(await this.getRecordById(id));
    }
    async listTechnicians() {
        const [categories, technicians] = await Promise.all([
            this.store.listCategories(),
            this.store.listTechnicians(),
        ]);
        const counts = await Promise.all(technicians.map((tech) => this.store.countActiveAssignmentsByTechnician(tech.id)));
        return technicians.map((tech, index) => ({
            ...(0, entities_1.toPublicUser)(tech),
            activeAssignmentCount: counts[index],
            supportedCategories: tech.supportedCategoryIds
                .map((id) => categories.find((category) => category.id === id)?.name)
                .filter((name) => Boolean(name)),
        }));
    }
};
exports.UsersService = UsersService;
exports.UsersService = UsersService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, common_1.Inject)(storage_tokens_1.FIXFLOW_STORE)),
    __metadata("design:paramtypes", [Object])
], UsersService);
//# sourceMappingURL=users.service.js.map