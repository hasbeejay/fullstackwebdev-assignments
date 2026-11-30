import { IsNotEmpty, IsString, Length } from 'class-validator';
import { Trim } from '../../common/decorators/trim.decorator';

export class ResolveRequestDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'resolutionNote must not be empty or whitespace-only' })
  @Length(20, 1000)
  resolutionNote!: string;
}
