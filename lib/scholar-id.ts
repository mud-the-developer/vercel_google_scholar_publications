export const invalidScholarId = {
  error: 'Invalid scholar_id',
  errorType: 'INVALID_PROFILE',
} as const;

export function isScholarId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value);
}
