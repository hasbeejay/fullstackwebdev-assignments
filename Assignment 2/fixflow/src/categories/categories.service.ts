import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FIXFLOW_STORE } from '../storage/storage.constants';
import type { CategoryRecord, FixFlowStore } from '../storage/storage.types';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}

  listActive(): CategoryRecord[] {
    return this.store.listCategories(true).sort((a, b) => a.id - b.id);
  }

  async create(dto: CreateCategoryDto): Promise<CategoryRecord> {
    return this.store.runExclusive(() => {
      const existing = this.store.findCategoryByName(dto.name);
      if (existing) {
        throw new ConflictException(`Category "${dto.name}" already exists`);
      }
      return this.store.createCategory({
        name: dto.name,
        description: dto.description,
        active: dto.active ?? true,
      });
    });
  }

  async update(id: number, dto: UpdateCategoryDto): Promise<CategoryRecord> {
    if (dto.name === undefined && dto.description === undefined && dto.active === undefined) {
      throw new BadRequestException('Update body must contain at least one valid field');
    }

    return this.store.runExclusive(() => {
      const existing = this.store.findCategoryById(id);
      if (!existing) {
        throw new NotFoundException(`Category ${id} not found`);
      }

      if (dto.name !== undefined) {
        const byName = this.store.findCategoryByName(dto.name);
        if (byName && byName.id !== id) {
          throw new ConflictException(`Category "${dto.name}" already exists`);
        }
      }

      const updated = this.store.updateCategory(id, {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.active !== undefined ? { active: dto.active } : {}),
      });

      if (!updated) {
        throw new NotFoundException(`Category ${id} not found`);
      }
      return updated;
    });
  }
}
