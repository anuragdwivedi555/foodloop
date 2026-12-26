import crypto from 'crypto';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRandomToken(): string {
  return crypto.randomBytes(24).toString('base64url');
}

export function generateShortCode(): string {
  const bytes = crypto.randomBytes(8);
  let raw = '';
  for (let i = 0; i < 8; i++) {
    raw += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `FL-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

export function normalizeShortCode(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function isValidObjectId(id?: string): boolean {
  return Boolean(id && /^[a-f\d]{24}$/i.test(id));
}
