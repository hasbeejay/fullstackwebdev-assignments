import { Priority, RequestStatus } from '../../storage/entities';
export declare class ListRequestsQueryDto {
    search?: string;
    categoryId?: number;
    status?: RequestStatus;
    priority?: Priority;
    page: number;
    limit: number;
}
