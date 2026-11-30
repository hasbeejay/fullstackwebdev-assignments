import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { RequestPriority } from '../../common/enums/request-priority.enum';
import { RequestStatus } from '../../common/enums/request-status.enum';
import { ToStrictInt, Trim } from '../../common/decorators/trim.decorator';

export class ListRequestsQueryDto {
  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ToStrictInt()
  @IsOptional()
  @IsInt({ message: 'categoryId must be an integer' })
  @Min(1, { message: 'categoryId must be a positive integer' })
  categoryId?: number;

  @IsOptional()
  @IsEnum(RequestStatus, { message: 'status must be a declared request status' })
  status?: RequestStatus;

  @IsOptional()
  @IsEnum(RequestPriority, { message: 'priority must be LOW, MEDIUM or HIGH' })
  priority?: RequestPriority;

  @ToStrictInt()
  @IsOptional()
  @IsInt({ message: 'page must be an integer' })
  @Min(1, { message: 'page must be at least 1' })
  page: number = 1;

  @ToStrictInt()
  @IsOptional()
  @IsInt({ message: 'limit must be an integer' })
  @Min(1, { message: 'limit must be at least 1' })
  @Max(50, { message: 'limit must not exceed 50' })
  limit: number = 10;
}
