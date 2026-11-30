import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ResponseEnvelopeInterceptor } from './common/interceptors/response-envelope.interceptor';

/**
 * Applies the same HTTP configuration used by main.ts and the e2e tests so that
 * the documented behaviour (prefix, validation, response envelope) is identical
 * in every environment.
 */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      transformOptions: {
        // Numeric query/body values are converted explicitly with @ToStrictInt()
        // so fractions and malformed strings are rejected instead of coerced.
        enableImplicitConversion: false,
      },
    }),
  );

  app.useGlobalInterceptors(new ResponseEnvelopeInterceptor());
}
