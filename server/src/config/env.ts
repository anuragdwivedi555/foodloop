import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const parseOrigins = (raw?: string): string[] => {
  if (!raw) return ['http://localhost:5173', 'http://127.0.0.1:5173'];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
};

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT || 5001),
  mongoUri: process.env.MONGODB_URI || '',
  mongoDbName: process.env.MONGODB_DB_NAME || 'foodloop',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-foodloop-fallback-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieSecure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
  cookieSameSite: (process.env.COOKIE_SAME_SITE || (process.env.NODE_ENV === 'production' ? 'none' : 'lax')) as
    | 'lax'
    | 'strict'
    | 'none',
  clientOrigins: parseOrigins(process.env.CLIENT_ORIGIN),
  qrTokenTtlMinutes: Math.max(5, Math.min(240, Number(process.env.QR_TOKEN_TTL_MINUTES || 60))),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    isConfigured: Boolean(
      process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET
    ),
  },
  geocoding: {
    apiUrl: process.env.GEOCODING_API_URL || '',
    apiKey: process.env.GEOCODING_API_KEY || '',
    isConfigured: Boolean(process.env.GEOCODING_API_URL),
  },
};

if (!env.mongoUri) {
  console.warn('[FoodLoop Warning] MONGODB_URI is not set in server/.env.');
}
if (env.isProd && env.jwtSecret.includes('dev-only')) {
  throw new Error('FATAL: Strong JWT_SECRET must be set in production.');
}
