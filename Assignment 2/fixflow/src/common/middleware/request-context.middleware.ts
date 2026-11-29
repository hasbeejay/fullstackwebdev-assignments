import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { NextFunction, Response } from 'express';
import { RequestWithContext } from '../guards/jwt-auth.guard';

@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: RequestWithContext, res: Response, next: NextFunction): void {
    const requestId = randomUUID();
    const startTime = Date.now();

    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);

    if (req.originalUrl.startsWith('/api/requests')) {
      this.logger.log(`[${requestId}] 1. Middleware assigned X-Request-Id for ${req.method} ${req.originalUrl}`);
    }

    res.on('finish', () => {
      const durationMs = Date.now() - startTime;
      // Never log passwords, tokens, or Authorization headers
      this.logger.log(
        `[${requestId}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${durationMs}ms)`,
      );
    });

    next();
  }
}
