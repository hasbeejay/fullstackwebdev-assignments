import { ArgumentMetadata, BadRequestException, Injectable, Logger, ParseIntPipe } from '@nestjs/common';

/**
 * Validates that route :id parameters are strictly positive integers (>= 1).
 * Rejects non-numeric strings, decimals, zero, and negative numbers before controller execution.
 */
@Injectable()
export class PositiveIntPipe extends ParseIntPipe {
  private readonly logger = new Logger('Lifecycle:PositiveIntPipe');

  async transform(value: string, metadata: ArgumentMetadata): Promise<number> {
    if (!/^\d+$/.test(value)) {
      this.logger.warn(`Pipe rejected malformed route parameter "${metadata.data}": "${value}"`);
      throw new BadRequestException(`Parameter "${metadata.data ?? 'id'}" must be a positive integer`);
    }
    const parsed = await super.transform(value, metadata);
    if (parsed < 1) {
      this.logger.warn(`Pipe rejected non-positive route parameter "${metadata.data}": ${parsed}`);
      throw new BadRequestException(`Parameter "${metadata.data ?? 'id'}" must be at least 1`);
    }
    return parsed;
  }
}
