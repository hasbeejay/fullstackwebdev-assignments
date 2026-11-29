import { IsBoolean, IsNotEmpty, IsOptional, IsString, Length } from 'class-validator';
import { Trim } from '../../common/decorators/trim.decorator';

export class UpdateCategoryDto {
  @Trim()
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'name must not be empty or whitespace-only' })
  @Length(3, 50)
  name?: string;

  @Trim()
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'description must not be empty or whitespace-only' })
  @Length(10, 300)
  description?: string;

  @IsOptional()
  @IsBoolean({ message: 'active must be a boolean' })
  active?: boolean;
}
