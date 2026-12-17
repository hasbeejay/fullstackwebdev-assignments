import { Priority } from '../../storage/entities';
export declare class UpdateRequestDto {
    title?: string;
    description?: string;
    categoryId?: number;
    building?: string;
    room?: string;
    priority?: Priority;
}
