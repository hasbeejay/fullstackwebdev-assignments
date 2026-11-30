import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class UpdateCategoryDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(3, 50)
  name?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(10, 300)
  description?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
