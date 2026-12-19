import { Priority } from '../../storage/entities';
export declare class CreateRequestDto {
    title: string;
    description: string;
    categoryId: number;
    building: string;
    room: string;
    priority: Priority;
}
