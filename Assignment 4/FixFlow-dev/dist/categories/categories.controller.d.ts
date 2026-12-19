import { CategoriesService } from './categories.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
export declare class CategoriesController {
    private readonly categoriesService;
    constructor(categoriesService: CategoriesService);
    listActive(): Promise<import("../storage/entities").CategoryRecord[]>;
    create(dto: CreateCategoryDto): Promise<import("../storage/entities").CategoryRecord>;
    update(id: number, dto: UpdateCategoryDto): Promise<import("../storage/entities").CategoryRecord>;
}
