import { ArgumentMetadata, BadRequestException, Injectable, Logger, ParseIntPipe } from '@nestjs/common';

/**
 * Validates that route :id parameters are strictly positive integers (>= 1).
 * Rejects non-numeric strings, decimals, zero, and negative numbers before controller execution.
 */
@Injectable()
export class PositiveIntPipe extends ParseIntPipe {
  private readonly logger = new Logger('Lifecycle:PositiveIntPipe');

  async transform(value: unknown, metadata: ArgumentMetadata): Promise<number> {
    if (typeof value !== 'string' || !/^\d+$/.test(value)) {
      this.logger.warn(`Pipe rejected malformed route parameter "${metadata.data}": "${String(value)}"`);
      throw new BadRequestException(`Parameter "${metadata.data ?? 'id'}" must be a positive integer`);
    }

    const parsed = await super.transform(value, metadata);
    if (parsed === null || parsed === undefined || parsed < 1) {
      this.logger.warn(`Pipe rejected non-positive route parameter "${metadata.data}": ${String(value)}`);
      throw new BadRequestException(`Parameter "${metadata.data ?? 'id'}" must be at least 1`);
    }
    return parsed;
  }
}
