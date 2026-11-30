import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class ResolveRequestDto {
  @Transform(trim)
  @IsString()
  @Length(20, 1000)
  resolutionNote: string;
}
