import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { AuthenticatedUser } from '../decorators/current-user.decorator';
import { Role } from '../enums/role.enum';

interface JwtPayload {
  sub: number;
  email: string;
  fullName: string;
  role: Role;
}

export interface RequestWithContext extends Request {
  requestId?: string;
  user?: AuthenticatedUser;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly logger = new Logger('Lifecycle:JwtAuthGuard');

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithContext>();
    const reqId = request.requestId ?? 'no-id';
    const isInstrumented = request.originalUrl.startsWith('/api/requests');

    if (isInstrumented) {
      this.logger.log(`[${reqId}] 2. Guard (JwtAuthGuard) executing before pipes`);
    }

    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      if (isInstrumented) {
        this.logger.warn(`[${reqId}] 2. Guard rejected request (401 missing/malformed Bearer token)`);
      }
      throw new UnauthorizedException('Authentication token is missing or malformed');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      if (isInstrumented) {
        this.logger.warn(`[${reqId}] 2. Guard rejected request (401 empty token)`);
      }
      throw new UnauthorizedException('Authentication token is missing');
    }

    try {
      const secret = this.configService.get<string>('JWT_SECRET') ?? 'fixflow-dev-secret-change-me';
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, { secret });

      request.user = {
        id: payload.sub,
        email: payload.email,
        fullName: payload.fullName,
        role: payload.role,
      };
      return true;
    } catch {
      if (isInstrumented) {
        this.logger.warn(`[${reqId}] 2. Guard rejected request (401 invalid or expired token)`);
      }
      throw new UnauthorizedException('Invalid or expired authentication token');
    }
  }
}
