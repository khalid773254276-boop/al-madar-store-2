import { Preferences } from '@capacitor/preferences';
import type { EditorialMetaobject, OrderRecord, StoreSettings } from './commerce';
import { normalizeSafeShopifyDomain } from './security-client';

export { normalizeSafeShopifyDomain };

export interface StoredShopifyCredentials {
  storeDomain: string;
  storefrontAccessToken: string;
  updatedAt?: string;
}

const KEY_SHOPIFY_CREDS = 'almadar_shopify_credentials_v1';
const KEY_PREVIEW_ORDERS = 'almadar_preview_orders_v1';
const KEY_EDITORIAL_OVERRIDES = 'almadar_editorial_overrides_v1';
const KEY_SETTINGS_OVERRIDES = 'almadar_settings_overrides_v1';

async function readPref<T>(key: string, fallback: T): Promise<T> {
  try {
    const { value } = await Preferences.get({ key });
    if (value) return JSON.parse(value) as T;
  } catch {
    // Fall back to browser localStorage
  }
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function writePref<T>(key: string, value: T): Promise<void> {
  const serialized = JSON.stringify(value);
  try {
    await Preferences.set({ key, value: serialized });
  } catch {
    // Fallback below
  }
  try {
    window.localStorage.setItem(key, serialized);
  } catch {
    // Ignore storage quota issues
  }
}

async function removePref(key: string): Promise<void> {
  try {
    await Preferences.remove({ key });
  } catch {
    // Fallback below
  }
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

export async function getStoredShopifyCredentials(): Promise<StoredShopifyCredentials | null> {
  const creds = await readPref<StoredShopifyCredentials | null>(KEY_SHOPIFY_CREDS, null);
  if (!creds?.storeDomain || !creds?.storefrontAccessToken) return null;
  const safeHost = normalizeSafeShopifyDomain(creds.storeDomain);
  if (!safeHost) return null;
  return {
    storeDomain: safeHost,
    storefrontAccessToken: creds.storefrontAccessToken.trim(),
    updatedAt: creds.updatedAt,
  };
}

export async function saveStoredShopifyCredentials(
  storeDomain: string,
  storefrontAccessToken: string
): Promise<StoredShopifyCredentials> {
  const safeHost = normalizeSafeShopifyDomain(storeDomain);
  if (!safeHost) {
    throw new Error('Enter a valid Shopify store domain (e.g. your-store.myshopify.com).');
  }
  const cleanToken = storefrontAccessToken.trim();
  if (cleanToken.length < 8) {
    throw new Error('Enter a valid Shopify Storefront Access Token.');
  }
  const record: StoredShopifyCredentials = {
    storeDomain: safeHost,
    storefrontAccessToken: cleanToken,
    updatedAt: new Date().toISOString(),
  };
  await writePref(KEY_SHOPIFY_CREDS, record);
  return record;
}

export async function clearStoredShopifyCredentials(): Promise<void> {
  await removePref(KEY_SHOPIFY_CREDS);
}

export async function getStoredPreviewOrders(): Promise<OrderRecord[]> {
  return readPref<OrderRecord[]>(KEY_PREVIEW_ORDERS, []);
}

export async function saveStoredPreviewOrder(order: OrderRecord): Promise<void> {
  const existing = await getStoredPreviewOrders();
  const next = [order, ...existing.filter((o) => o.orderNumber !== order.orderNumber)].slice(0, 50);
  await writePref(KEY_PREVIEW_ORDERS, next);
}

export async function getStoredEditorialOverrides(): Promise<Partial<EditorialMetaobject> | null> {
  return readPref<Partial<EditorialMetaobject> | null>(KEY_EDITORIAL_OVERRIDES, null);
}

export async function saveStoredEditorialOverrides(
  patch: Partial<EditorialMetaobject>
): Promise<void> {
  const existing = (await getStoredEditorialOverrides()) || {};
  await writePref(KEY_EDITORIAL_OVERRIDES, { ...existing, ...patch });
}

export async function getStoredSettingsOverrides(): Promise<Partial<StoreSettings> | null> {
  return readPref<Partial<StoreSettings> | null>(KEY_SETTINGS_OVERRIDES, null);
}

export async function saveStoredSettingsOverrides(
  patch: Partial<StoreSettings>
): Promise<void> {
  const existing = (await getStoredSettingsOverrides()) || {};
  await writePref(KEY_SETTINGS_OVERRIDES, { ...existing, ...patch });
}

// --- Offline Standalone APK Admin Credential (Salted SHA-256 via WebCrypto + Preferences) ---
const KEY_OFFLINE_ADMIN = 'almadar_offline_admin_cred_v1';

interface OfflineAdminRecord {
  email: string;
  saltHex: string;
  hashHex: string;
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hasOfflineAdminCredential(): Promise<boolean> {
  const rec = await readPref<OfflineAdminRecord | null>(KEY_OFFLINE_ADMIN, null);
  return Boolean(rec?.hashHex && rec?.saltHex);
}

export async function claimOfflineAdminPasscode(
  email: string,
  passcode: string
): Promise<{ email: string }> {
  const existing = await readPref<OfflineAdminRecord | null>(KEY_OFFLINE_ADMIN, null);
  if (existing?.hashHex) {
    throw new Error('Offline admin passcode already claimed.');
  }
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const saltHex = Array.from(saltBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const hashHex = await sha256Hex(`${saltHex}:${passcode}`);
  const cleanEmail = email.trim().toLowerCase();
  await writePref(KEY_OFFLINE_ADMIN, { email: cleanEmail, saltHex, hashHex });
  return { email: cleanEmail };
}

export async function verifyOfflineAdminPasscode(
  email: string,
  passcode: string
): Promise<{ email: string } | null> {
  const rec = await readPref<OfflineAdminRecord | null>(KEY_OFFLINE_ADMIN, null);
  if (!rec?.hashHex || !rec?.saltHex) return null;
  const candidate = await sha256Hex(`${rec.saltHex}:${passcode}`);
  if (candidate !== rec.hashHex) return null;
  return { email: email.trim().toLowerCase() || rec.email };
}

