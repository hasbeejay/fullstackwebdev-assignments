import { Transform } from 'class-transformer';

/**
 * Trims leading and trailing whitespace on string inputs before validation.
 * Non-string values are passed through unchanged so type validators can reject them.
 */
export function Trim(): PropertyDecorator {
  return Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
}

/**
 * Converts a strict non-negative integer string (e.g. "12") into a number.
 * Fractions ("1.5"), negative signs, spaces, or non-digits remain as-is so @IsInt() rejects them.
 */
export function ToStrictInt(): PropertyDecorator {
  return Transform(({ value }) => {
    if (typeof value === 'number') {
      return value;
    }
    if (typeof value === 'string' && /^\d+$/.test(value)) {
      return Number(value);
    }
    return value;
  });
}
