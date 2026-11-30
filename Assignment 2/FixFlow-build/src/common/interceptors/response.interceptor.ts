import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Request } from 'express';

/**
 * Wraps only successful JSON responses: { success: true, data, requestId }.
 * Exceptions bypass this interceptor entirely and keep Nest's standard
 * error shape, so errors are never converted into successes.
 */
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();

    const request = context
      .switchToHttp()
      .getRequest<Request & { requestId?: string }>();

    return next.handle().pipe(
      map((data: unknown) => ({
        success: true,
        data: data === undefined ? null : data,
        requestId: request.requestId ?? null,
      })),
    );
  }
}
