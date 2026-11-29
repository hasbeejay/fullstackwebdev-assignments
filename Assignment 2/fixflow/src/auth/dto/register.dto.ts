import { IsEmail, IsNotEmpty, IsString, Length, Matches } from 'class-validator';
import { Trim } from '../../common/decorators/trim.decorator';

export class RegisterDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'fullName must not be empty or whitespace-only' })
  @Length(3, 80)
  fullName!: string;

  @Trim()
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  // Do not trim or silently alter passwords
  @IsString()
  @Length(8, 72)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'password must contain at least one letter and one digit',
  })
  password!: string;
}
