import { z } from 'zod';

/**
 * Server-side environment access. Values are read lazily so tests and the
 * offline launcher can change process.env after import. Client code must keep
 * reading NEXT_PUBLIC_* directly so Next.js can inline them.
 */
const read = (name: string) => process.env[name]?.trim() || undefined;

export const env = {
  get isProduction() {
    return process.env.NODE_ENV === 'production';
  },
  get isOffline() {
    return process.env.OFFLINE_MODE === 'true';
  },
  get databaseUrl() {
    return read('DATABASE_URL');
  },
  get backendUrl() {
    return read('BACKEND_URL');
  },
  get authSecret() {
    return read('AUTH_SECRET');
  },
  get hasGoogleAuth() {
    return !!read('AUTH_GOOGLE_ID');
  },
  get mapsKeyEncryptionSecret() {
    return read('MAPS_KEY_ENCRYPTION_SECRET');
  },
  get googleMapsApiKey() {
    return (
      read('GOOGLE_MAPS_API_KEY') ?? read('NEXT_PUBLIC_GOOGLE_MAPS_API_KEY')
    );
  },
  get vapidPublicKey() {
    return read('NEXT_PUBLIC_VAPID_PUBLIC_KEY');
  },
  get vapidPrivateKey() {
    return read('VAPID_PRIVATE_KEY');
  },
};

const requiredSchema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
});

const recommendedSchema = z.object({
  AUTH_SECRET: z.string().min(1, 'AUTH_SECRET is required for sessions'),
  BACKEND_URL: z.string().url('BACKEND_URL must be a valid URL'),
  VAPID_PRIVATE_KEY: z.string().min(1),
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.string().min(1),
});

export interface EnvReport {
  errors: string[];
  warnings: string[];
}

/** Checks the process environment once at startup instead of at first use. */
export function checkEnv(source: NodeJS.ProcessEnv = process.env): EnvReport {
  const collect = (schema: z.ZodType) => {
    const result = schema.safeParse(source);
    return result.success
      ? []
      : result.error.issues.map(
          (i) => `${i.path.join('.') || 'env'}: ${i.message}`
        );
  };
  return {
    errors: collect(requiredSchema),
    warnings: collect(recommendedSchema),
  };
}
