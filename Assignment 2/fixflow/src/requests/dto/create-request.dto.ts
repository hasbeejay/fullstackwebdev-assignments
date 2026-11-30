import { IsEnum, IsInt, IsNotEmpty, IsString, Length, Min } from 'class-validator';
import { RequestPriority } from '../../common/enums/request-priority.enum';
import { ToStrictInt, Trim } from '../../common/decorators/trim.decorator';

export class CreateRequestDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'title must not be empty or whitespace-only' })
  @Length(5, 100)
  title!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'description must not be empty or whitespace-only' })
  @Length(20, 1000)
  description!: string;

  @ToStrictInt()
  @IsInt({ message: 'categoryId must be an integer' })
  @Min(1, { message: 'categoryId must be a positive integer' })
  categoryId!: number;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'building must not be empty or whitespace-only' })
  @Length(2, 80)
  building!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'room must not be empty or whitespace-only' })
  @Length(1, 30)
  room!: string;

  @IsEnum(RequestPriority, { message: 'priority must be LOW, MEDIUM or HIGH' })
  priority!: RequestPriority;
}
