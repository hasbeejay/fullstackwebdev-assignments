import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Min,
} from 'class-validator';
import { Priority } from '../../storage/entities';
import { toInteger } from '../../common/transformers/to-integer.transform';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/**
 * Only descriptive fields are editable. Status, requesterId,
 * assignedTechnicianId, timestamps and history are not declared, so the
 * global whitelist/forbidNonWhitelisted pipe rejects them with 400.
 */
export class UpdateRequestDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(5, 100)
  title?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(20, 1000)
  description?: string;

  @IsOptional()
  @Transform(toInteger)
  @IsInt()
  @Min(1)
  categoryId?: number;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 80)
  building?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 30)
  room?: string;

  @IsOptional()
  @IsEnum(Priority)
  priority?: Priority;
}
