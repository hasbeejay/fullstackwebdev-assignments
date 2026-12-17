import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsString,
  Length,
  MaxLength,
  Min,
} from 'class-validator';
import { Priority } from '../../storage/entities';
import { toInteger } from '../../common/transformers/to-integer.transform';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateRequestDto {
  @Transform(trim)
  @IsString()
  @Length(5, 100)
  title: string;

  @Transform(trim)
  @IsString()
  @Length(20, 1000)
  description: string;

  @Transform(toInteger)
  @IsInt()
  @Min(1)
  categoryId: number;

  @Transform(trim)
  @IsString()
  @Length(2, 80)
  building: string;

  @Transform(trim)
  @IsString()
  @Length(1, 30)
  room: string;

  @IsEnum(Priority)
  priority: Priority;
}
