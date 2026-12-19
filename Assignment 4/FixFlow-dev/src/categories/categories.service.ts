import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CategoryRecord } from '../storage/entities';
import { FixFlowStore } from '../storage/storage.contract';
import { FIXFLOW_STORE } from '../storage/storage.tokens';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}

  async listActive(): Promise<CategoryRecord[]> {
    return this.store.listCategories(true);
  }

  async create(dto: CreateCategoryDto): Promise<CategoryRecord> {
    return this.store.withTransaction(async (tx) => {
      if (await tx.findCategoryByName(dto.name)) {
        throw new ConflictException('A category with this name already exists');
      }
      return tx.createCategory({
        name: dto.name,
        description: dto.description,
        active: dto.active ?? true,
      });
    });
  }

  async update(id: number, dto: UpdateCategoryDto): Promise<CategoryRecord> {
    return this.store.withTransaction(async (tx) => {
      const category = await tx.findCategoryById(id);
      if (!category) throw new NotFoundException('Category not found');
      if (Object.keys(dto).length === 0) {
        throw new BadRequestException('Update body must contain at least one field');
      }
      if (dto.name !== undefined) {
        const existing = await tx.findCategoryByName(dto.name);
        if (existing && existing.id !== id) {
          throw new ConflictException('A category with this name already exists');
        }
      }
      return tx.updateCategory(id, {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.active !== undefined ? { active: dto.active } : {}),
      });
    });
  }
}
