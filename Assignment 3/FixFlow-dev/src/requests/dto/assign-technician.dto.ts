import { Transform } from 'class-transformer';
import { IsInt, Min } from 'class-validator';
import { toInteger } from '../../common/transformers/to-integer.transform';

export class AssignTechnicianDto {
  @Transform(toInteger)
  @IsInt()
  @Min(1)
  technicianId: number;
}
