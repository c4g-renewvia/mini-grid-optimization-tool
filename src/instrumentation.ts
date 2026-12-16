export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;

  const { checkEnv } = await import('@/lib/env');
  const { logger } = await import('@/lib/logger');
  const { errors, warnings } = checkEnv();

  warnings.forEach((w) => logger.warn(`[env] ${w}`));
  if (errors.length > 0 && process.env.NODE_ENV === 'production') {
    throw new Error(`Invalid environment: ${errors.join('; ')}`);
  }
  errors.forEach((e) => logger.warn(`[env] ${e}`));
}
