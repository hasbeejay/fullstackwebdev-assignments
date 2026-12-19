import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { toPublicUser, UserRecord } from '../storage/entities';
import { AuthUser } from './auth-user.interface';

@Injectable()
export class AuthTokenService {
  constructor(private readonly jwtService: JwtService) {}

  issue(user: UserRecord): {
    accessToken: string;
    user: ReturnType<typeof toPublicUser>;
  } {
    const payload: AuthUser = {
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    };
    const accessToken = this.jwtService.sign({
      sub: payload.userId,
      email: payload.email,
      name: payload.fullName,
      role: payload.role,
    });
    return { accessToken, user: toPublicUser(user) };
  }
}
