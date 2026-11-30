import { IsNotEmpty, IsString, Length } from 'class-validator';
import { Trim } from '../../common/decorators/trim.decorator';

export class ReopenRequestDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'reason must not be empty or whitespace-only' })
  @Length(10, 500)
  reason!: string;
}
