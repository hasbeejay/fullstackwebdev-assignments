import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { ToStrictInt, Trim } from '../../common/decorators/trim.decorator';

export class SubmitFeedbackDto {
  @ToStrictInt()
  @IsInt({ message: 'rating must be an integer' })
  @Min(1, { message: 'rating must be between 1 and 5' })
  @Max(5, { message: 'rating must be between 1 and 5' })
  rating!: number;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'comment must not exceed 500 characters' })
  comment?: string;
}
