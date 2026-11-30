import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { AuthUser, JwtPayload } from './auth-user.interface';
import { IS_PUBLIC_KEY } from '../common/decorators/public.decorator';
import { Role } from '../storage/entities';

/**
 * Global authentication guard. Rejects missing, malformed, invalid and
 * expired tokens with 401 before any pipe, controller or service runs.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const header = request.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or malformed bearer token');
    }
    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      throw new UnauthorizedException('Missing bearer token');
    }

    let payload: JwtPayload;
    try {
      payload = this.jwtService.verify<JwtPayload>(token);
    } catch {
      // Covers bad signature, malformed tokens and expiry without leaking details.
      throw new UnauthorizedException('Invalid or expired access token');
    }

    if (
      !payload ||
      typeof payload.sub !== 'number' ||
      !Object.values(Role).includes(payload.role)
    ) {
      throw new UnauthorizedException('Invalid access token payload');
    }

    const user: AuthUser = {
      userId: payload.sub,
      email: payload.email,
      fullName: payload.name,
      role: payload.role,
    };
    (request as Request & { user: AuthUser }).user = user;
    return true;
  }
}
