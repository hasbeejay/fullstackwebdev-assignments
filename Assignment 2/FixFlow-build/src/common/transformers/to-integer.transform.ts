/**
 * Strict numeric transformer for integer IDs, pagination and ratings.
 * Accepts real numbers and plain integer strings ("12"). Rejects booleans,
 * fractions, arrays, empty strings, "1e2", "1.5" and other malformed values
 * by returning something that fails the following @IsInt() check.
 */
export const toInteger = ({ value }: { value: unknown }): unknown => {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) {
    return Number(value.trim());
  }
  return typeof value === 'string' ? Number.NaN : value;
};
