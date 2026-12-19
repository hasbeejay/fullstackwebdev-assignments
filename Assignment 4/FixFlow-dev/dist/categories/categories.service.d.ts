import { CategoryRecord } from '../storage/entities';
import { FixFlowStore } from '../storage/storage.contract';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
export declare class CategoriesService {
    private readonly store;
    constructor(store: FixFlowStore);
    listActive(): Promise<CategoryRecord[]>;
    create(dto: CreateCategoryDto): Promise<CategoryRecord>;
    update(id: number, dto: UpdateCategoryDto): Promise<CategoryRecord>;
}
