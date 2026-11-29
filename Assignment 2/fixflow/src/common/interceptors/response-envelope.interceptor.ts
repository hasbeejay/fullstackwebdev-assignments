import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { RequestWithContext } from '../guards/jwt-auth.guard';

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  requestId: string;
}

@Injectable()
export class ResponseEnvelopeInterceptor<T>
  implements NestInterceptor<T, ApiSuccessResponse<T> | T>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiSuccessResponse<T> | T> {
    const request = context.switchToHttp().getRequest<RequestWithContext>();
    const requestId = request.requestId ?? 'unknown';

    return next.handle().pipe(
      map((data) => {
        if (
          data !== null &&
          typeof data === 'object' &&
          'success' in data &&
          'requestId' in data &&
          (data as Record<string, unknown>).success === true
        ) {
          return data;
        }

        return {
          success: true,
          data,
          requestId,
        };
      }),
    );
  }
}
