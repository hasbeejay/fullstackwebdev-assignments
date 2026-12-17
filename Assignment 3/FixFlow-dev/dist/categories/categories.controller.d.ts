import { CategoriesService } from './categories.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
export declare class CategoriesController {
    private readonly categoriesService;
    constructor(categoriesService: CategoriesService);
    listActive(): import("../storage/entities").CategoryRecord[];
    create(dto: CreateCategoryDto): import("../storage/entities").CategoryRecord;
    update(id: number, dto: UpdateCategoryDto): import("../storage/entities").CategoryRecord;
}
