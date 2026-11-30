import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, Length, Min } from 'class-validator';
import { RequestPriority } from '../../common/enums/request-priority.enum';
import { ToStrictInt, Trim } from '../../common/decorators/trim.decorator';

/**
 * Every field is optional so partial edits work, but at least one submitted
 * field is required (enforced by RequestsService). Status, ownership,
 * assignment and audit fields are not declared, so whitelist validation
 * rejects them.
 */
export class UpdateRequestDto {
  @Trim()
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'title must not be empty or whitespace-only' })
  @Length(5, 100)
  title?: string;

  @Trim()
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'description must not be empty or whitespace-only' })
  @Length(20, 1000)
  description?: string;

  @ToStrictInt()
  @IsOptional()
  @IsInt({ message: 'categoryId must be an integer' })
  @Min(1, { message: 'categoryId must be a positive integer' })
  categoryId?: number;

  @Trim()
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'building must not be empty or whitespace-only' })
  @Length(2, 80)
  building?: string;

  @Trim()
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'room must not be empty or whitespace-only' })
  @Length(1, 30)
  room?: string;

  @IsOptional()
  @IsEnum(RequestPriority, { message: 'priority must be LOW, MEDIUM or HIGH' })
  priority?: RequestPriority;
}
