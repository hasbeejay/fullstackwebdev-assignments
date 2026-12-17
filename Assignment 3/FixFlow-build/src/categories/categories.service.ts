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

  listActive(): CategoryRecord[] {
    return this.store.listCategories(true);
  }

  create(dto: CreateCategoryDto): CategoryRecord {
    if (this.store.findCategoryByName(dto.name)) {
      throw new ConflictException('A category with this name already exists');
    }
    return this.store.createCategory({
      name: dto.name,
      description: dto.description,
      active: dto.active ?? true,
    });
  }

  update(id: number, dto: UpdateCategoryDto): CategoryRecord {
    const category = this.store.findCategoryById(id);
    if (!category) throw new NotFoundException('Category not found');
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('Update body must contain at least one field');
    }
    if (dto.name !== undefined) {
      const existing = this.store.findCategoryByName(dto.name);
      if (existing && existing.id !== id) {
        throw new ConflictException('A category with this name already exists');
      }
    }
    return this.store.updateCategory(id, {
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.description !== undefined ? { description: dto.description } : {}),
      ...(dto.active !== undefined ? { active: dto.active } : {}),
    });
  }
}
