import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class ReopenRequestDto {
  @Transform(trim)
  @IsString()
  @Length(10, 500)
  reason: string;
}
