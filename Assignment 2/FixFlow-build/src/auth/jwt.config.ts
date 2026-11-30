export function jwtSecret(): string {
  return process.env.JWT_SECRET || 'fixflow-insecure-development-secret';
}

export function jwtExpiresIn(): string {
  return process.env.JWT_EXPIRES_IN || '1h';
}
