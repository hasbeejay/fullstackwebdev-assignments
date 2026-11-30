import { IsInt, Min } from 'class-validator';
import { ToStrictInt } from '../../common/decorators/trim.decorator';

export class AssignTechnicianDto {
  @ToStrictInt()
  @IsInt({ message: 'technicianId must be an integer' })
  @Min(1, { message: 'technicianId must be a positive integer' })
  technicianId!: number;
}
