import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { RequestWithContext } from '../guards/jwt-auth.guard';

/**
 * Applied to an instrumented protected route to record interceptor entry,
 * normal return, and error pass-through in the NestJS request lifecycle.
 */
@Injectable()
export class LifecycleTraceInterceptor implements NestInterceptor {
  private readonly logger = new Logger('Lifecycle:Interceptor');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<RequestWithContext>();
    const reqId = request.requestId ?? 'no-id';

    this.logger.log(`[${reqId}] 3. Interceptor entry (${request.method} ${request.originalUrl})`);

    return next.handle().pipe(
      tap({
        next: () => {
          this.logger.log(`[${reqId}] 5. Interceptor exit (normal response wrapped)`);
        },
        error: (err: unknown) => {
          const message = err instanceof Error ? err.message : 'Unknown error';
          this.logger.warn(`[${reqId}] 5. Interceptor error pass-through (${message})`);
        },
      }),
    );
  }
}
