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
exports.CategoriesService = void 0;
const common_1 = require("@nestjs/common");
const storage_tokens_1 = require("../storage/storage.tokens");
let CategoriesService = class CategoriesService {
    constructor(store) {
        this.store = store;
    }
    async listActive() {
        return this.store.listCategories(true);
    }
    async create(dto) {
        return this.store.withTransaction(async (tx) => {
            if (await tx.findCategoryByName(dto.name)) {
                throw new common_1.ConflictException('A category with this name already exists');
            }
            return tx.createCategory({
                name: dto.name,
                description: dto.description,
                active: dto.active ?? true,
            });
        });
    }
    async update(id, dto) {
        return this.store.withTransaction(async (tx) => {
            const category = await tx.findCategoryById(id);
            if (!category)
                throw new common_1.NotFoundException('Category not found');
            if (Object.keys(dto).length === 0) {
                throw new common_1.BadRequestException('Update body must contain at least one field');
            }
            if (dto.name !== undefined) {
                const existing = await tx.findCategoryByName(dto.name);
                if (existing && existing.id !== id) {
                    throw new common_1.ConflictException('A category with this name already exists');
                }
            }
            return tx.updateCategory(id, {
                ...(dto.name !== undefined ? { name: dto.name } : {}),
                ...(dto.description !== undefined ? { description: dto.description } : {}),
                ...(dto.active !== undefined ? { active: dto.active } : {}),
            });
        });
    }
};
exports.CategoriesService = CategoriesService;
exports.CategoriesService = CategoriesService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, common_1.Inject)(storage_tokens_1.FIXFLOW_STORE)),
    __metadata("design:paramtypes", [Object])
], CategoriesService);
//# sourceMappingURL=categories.service.js.map