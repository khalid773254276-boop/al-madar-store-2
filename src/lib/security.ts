import crypto from 'node:crypto';
import type { AdminRole } from './commerce';

export type AdminPermission =
  | 'overview:read'
  | 'products:read'
  | 'products:write'
  | 'orders:read'
  | 'orders:write'
  | 'customers:read'
  | 'discounts:read'
  | 'discounts:write'
  | 'reviews:moderate'
  | 'editorial:write'
  | 'analytics:read'
  | 'reports:export'
  | 'staff:manage'
  | 'settings:write'
  | 'audit:read'
  | 'ai:copilot';

const ROLE_PERMISSIONS: Record<AdminRole, AdminPermission[]> = {
  SUPER_ADMIN: [
    'overview:read',
    'products:read',
    'products:write',
    'orders:read',
    'orders:write',
    'customers:read',
    'discounts:read',
    'discounts:write',
    'reviews:moderate',
    'editorial:write',
    'analytics:read',
    'reports:export',
    'staff:manage',
    'settings:write',
    'audit:read',
    'ai:copilot',
  ],
  STORE_MANAGER: [
    'overview:read',
    'products:read',
    'products:write',
    'orders:read',
    'orders:write',
    'customers:read',
    'discounts:read',
    'discounts:write',
    'reviews:moderate',
    'editorial:write',
    'analytics:read',
    'reports:export',
    'audit:read',
    'ai:copilot',
  ],
  PRODUCT_MANAGER: [
    'overview:read',
    'products:read',
    'products:write',
    'analytics:read',
    'ai:copilot',
  ],
  ORDER_MANAGER: [
    'overview:read',
    'orders:read',
    'orders:write',
    'customers:read',
    'analytics:read',
    'ai:copilot',
  ],
  CUSTOMER_SUPPORT: [
    'overview:read',
    'orders:read',
    'customers:read',
    'reviews:moderate',
    'ai:copilot',
  ],
  ANALYST: [
    'overview:read',
    'orders:read',
    'products:read',
    'analytics:read',
    'reports:export',
    'ai:copilot',
  ],
};

export function hasPermission(role: AdminRole, permission: AdminPermission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function verifyShopifyHmac(
  rawBody: Buffer | string,
  hmacHeader: string | undefined,
  secret: string
): boolean {
  if (!hmacHeader || !secret) return false;
  const bodyBuf = typeof rawBody === 'string' ? Buffer.from(rawBody, 'utf8') : rawBody;
  const expectedBase64 = crypto.createHmac('sha256', secret).update(bodyBuf).digest('base64');
  const expectedBuf = Buffer.from(expectedBase64, 'utf8');
  const receivedBuf = Buffer.from(hmacHeader.trim(), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

export function sanitizeSafeUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) {
    return trimmed.startsWith('//') ? null : trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function hashPasswordScrypt(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPasswordScrypt(password: string, storedHash: string, salt: string): boolean {
  const candidate = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(storedHash, 'hex');
  if (candidate.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(candidate, storedBuf);
}
