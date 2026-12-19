import { Injectable, UnauthorizedException } from '@nestjs/common';
import { compare } from 'bcryptjs';
import { toPublicUser } from '../storage/entities';
import { UsersService } from '../users/users.service';
import { AuthTokenService } from './auth-token.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly tokens: AuthTokenService,
  ) {}

  register(dto: RegisterDto) {
    return this.usersService.createRequester(dto);
  }

  async login(dto: LoginDto) {
    const user = await this.usersService.findRecordByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const matches = await compare(dto.password, user.passwordHash);
    if (!matches) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.tokens.issue(user);
  }

  async me(userId: number) {
    return toPublicUser(await this.usersService.getRecordById(userId));
  }
}
