import crypto from 'node:crypto';
import {
  DEFAULT_EDITORIAL,
  DEFAULT_ORDERS,
  DEFAULT_REVIEWS,
  DEFAULT_STAFF,
} from '../lib/catalog-data';
import type {
  AdminRole,
  AuditLogEntry,
  EditorialMetaobject,
  OrderRecord,
  ReviewItem,
  StaffMember,
  StoreSettings,
} from '../lib/commerce';
import { computeShopifyReadiness } from '../lib/commerce';
import { hashPasswordScrypt, verifyPasswordScrypt } from '../lib/security';

const SESSION_SIGNING_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

interface AdminCredential {
  hash: string;
  salt: string;
  email: string;
  role: AdminRole;
}

interface CustomerUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  passwordSalt: string;
  wishlistHandles: string[];
  addresses: Array<{ id: string; label: string; city: string; country: string; street: string }>;
}

// Server-authoritative state store
let claimedAdminCredential: AdminCredential | null = null;
let editorialState: EditorialMetaobject = structuredClone(DEFAULT_EDITORIAL);
let reviewsState: ReviewItem[] = structuredClone(DEFAULT_REVIEWS);
let ordersState: OrderRecord[] = structuredClone(DEFAULT_ORDERS);
let staffState: StaffMember[] = structuredClone(DEFAULT_STAFF);
let auditLogsState: AuditLogEntry[] = [
  {
    id: 'audit-001',
    actorEmail: 'khalid773254276@gmail.com',
    actorRole: 'SUPER_ADMIN',
    action: 'SYSTEM_INIT',
    target: 'AL-MADAR Flagship',
    details: 'Initialized flagship editorial metaobjects and RBAC matrix.',
    createdAt: new Date().toISOString(),
  },
];

const customerUsers = new Map<string, CustomerUser>();
const newsletterSubscribers = new Set<string>();

// Pre-seed a preview customer account matching default order history (no hardcoded admin secrets!)
const defaultCustomer = hashPasswordScrypt('AlMadarPatron2026!');
customerUsers.set('khalid773254276@gmail.com', {
  id: 'cust-1001',
  name: 'Khalid Al-Saud',
  email: 'khalid773254276@gmail.com',
  phone: '+966501112233',
  passwordHash: defaultCustomer.hash,
  passwordSalt: defaultCustomer.salt,
  wishlistHandles: ['monolith-obsidian-oud-vessel', 'sahara-draped-cashmere-coat'],
  addresses: [
    {
      id: 'addr-1',
      label: 'Riyadh Residence',
      city: 'Riyadh',
      country: 'Saudi Arabia',
      street: 'Al Olaya District, Diplomatic Quarter Axis 14',
    },
  ],
});

let storeSettings: StoreSettings = {
  freeShippingThresholdSar: 1000,
  standardShippingFeeSar: 45,
  expressShippingFeeSar: 85,
  vatRate: 0.15,
  whatsappConciergeNumber: process.env.WHATSAPP_CONCIERGE_NUMBER?.trim() || '966500000000',
  madarIntelligenceEnabled: true,
  maintenanceMode: false,
  shopifyDomainConfigured: Boolean(process.env.SHOPIFY_STORE_DOMAIN?.trim()),
  shopifyStorefrontConfigured: Boolean(process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN?.trim()),
  shopifyAdminConfigured: Boolean(process.env.SHOPIFY_ADMIN_ACCESS_TOKEN?.trim()),
  geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
};

export function getPublicStoreConfig(): StoreSettings {
  const shopifyDomainConfigured = Boolean(process.env.SHOPIFY_STORE_DOMAIN?.trim());
  const shopifyStorefrontConfigured = Boolean(process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN?.trim());
  const shopifyAdminConfigured = Boolean(process.env.SHOPIFY_ADMIN_ACCESS_TOKEN?.trim());
  const readiness = computeShopifyReadiness({
    shopifyDomainConfigured,
    shopifyStorefrontConfigured,
    shopifyAdminConfigured,
  });
  return {
    ...storeSettings,
    shopifyDomainConfigured,
    shopifyStorefrontConfigured,
    shopifyAdminConfigured,
    shopifyPreviewMode: readiness.previewMode,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  };
}

export function updateStoreSettings(patch: Partial<StoreSettings>, actorEmail: string, actorRole: AdminRole) {
  storeSettings = {
    ...storeSettings,
    freeShippingThresholdSar: patch.freeShippingThresholdSar ?? storeSettings.freeShippingThresholdSar,
    standardShippingFeeSar: patch.standardShippingFeeSar ?? storeSettings.standardShippingFeeSar,
    expressShippingFeeSar: patch.expressShippingFeeSar ?? storeSettings.expressShippingFeeSar,
    whatsappConciergeNumber: patch.whatsappConciergeNumber ?? storeSettings.whatsappConciergeNumber,
    madarIntelligenceEnabled: patch.madarIntelligenceEnabled ?? storeSettings.madarIntelligenceEnabled,
    maintenanceMode: patch.maintenanceMode ?? storeSettings.maintenanceMode,
  };
  appendAuditLog(actorEmail, actorRole, 'SETTINGS_UPDATED', 'storeSettings', JSON.stringify(patch));
  return getPublicStoreConfig();
}

export function getEditorial(): EditorialMetaobject {
  return editorialState;
}

export function updateEditorial(
  next: Partial<EditorialMetaobject>,
  actorEmail: string,
  actorRole: AdminRole
): EditorialMetaobject {
  editorialState = { ...editorialState, ...next };
  appendAuditLog(actorEmail, actorRole, 'EDITORIAL_UPDATED', 'homepageMetaobjects', Object.keys(next).join(', '));
  return editorialState;
}

export function getReviews(includeUnapproved = false): ReviewItem[] {
  return includeUnapproved ? reviewsState : reviewsState.filter((r) => r.status === 'APPROVED');
}

export function submitReview(input: {
  productHandle: string;
  productTitle: { en: string; ar: string };
  authorName: string;
  authorEmail: string;
  rating: number;
  title: string;
  comment: string;
  photoUrl?: string;
}): ReviewItem {
  const emailLower = input.authorEmail.trim().toLowerCase();
  const duplicate = reviewsState.find(
    (r) => r.productHandle === input.productHandle && r.authorEmail.toLowerCase() === emailLower
  );
  if (duplicate) {
    throw new Error('DUPLICATE_REVIEW');
  }

  const verifiedPurchase = ordersState.some(
    (o) =>
      o.customerEmail.toLowerCase() === emailLower &&
      o.status !== 'CANCELLED' &&
      o.lines.some((l) => l.title.en === input.productTitle.en)
  );

  const item: ReviewItem = {
    id: `rev-${Date.now()}`,
    productHandle: input.productHandle,
    productTitle: input.productTitle,
    authorName: input.authorName.trim(),
    authorEmail: emailLower,
    rating: input.rating,
    title: input.title.trim(),
    comment: input.comment.trim(),
    photoUrl: input.photoUrl,
    verifiedPurchase,
    status: 'PENDING',
    createdAt: new Date().toISOString(),
  };
  reviewsState = [item, ...reviewsState];
  return item;
}

export function moderateReview(
  id: string,
  status: 'APPROVED' | 'REJECTED',
  actorEmail: string,
  actorRole: AdminRole
): ReviewItem | null {
  const target = reviewsState.find((r) => r.id === id);
  if (!target) return null;
  target.status = status;
  appendAuditLog(actorEmail, actorRole, 'REVIEW_MODERATED', id, `Status set to ${status}`);
  return target;
}

export function getAllOrders(): OrderRecord[] {
  return ordersState;
}

export function getOrdersByEmail(email: string): OrderRecord[] {
  const norm = email.trim().toLowerCase();
  return ordersState.filter((o) => o.customerEmail.toLowerCase() === norm);
}

export function findOrderForTracking(orderNumber: string, contact: string): OrderRecord | null {
  const num = orderNumber.trim().toUpperCase();
  const c = contact.trim().toLowerCase();
  return (
    ordersState.find(
      (o) =>
        o.orderNumber.toUpperCase() === num &&
        (o.customerEmail.toLowerCase() === c || o.customerPhone.toLowerCase() === c)
    ) ?? null
  );
}

export function createOrderRecord(order: OrderRecord): OrderRecord {
  ordersState = [order, ...ordersState];
  return order;
}

export function updateOrderStatus(
  id: string,
  status: OrderRecord['status'],
  actorEmail: string,
  actorRole: AdminRole
): OrderRecord | null {
  const order = ordersState.find((o) => o.id === id || o.orderNumber === id);
  if (!order) return null;
  order.status = status;
  if (status === 'DELIVERED') order.fulfillmentStatus = 'DELIVERED';
  else if (status === 'SHIPPED') order.fulfillmentStatus = 'IN_TRANSIT';
  else if (status === 'CANCELLED') order.fulfillmentStatus = 'CANCELLED';
  appendAuditLog(actorEmail, actorRole, 'ORDER_STATUS_UPDATED', order.orderNumber, `Status -> ${status}`);
  return order;
}

export function getStaff(): StaffMember[] {
  return staffState;
}

export function updateStaffRole(
  id: string,
  role: AdminRole,
  actorEmail: string,
  actorRole: AdminRole
): StaffMember | null {
  const member = staffState.find((s) => s.id === id);
  if (!member) return null;
  member.role = role;
  appendAuditLog(actorEmail, actorRole, 'STAFF_ROLE_UPDATED', member.email, `Role -> ${role}`);
  return member;
}

export function getAuditLogs(): AuditLogEntry[] {
  return auditLogsState;
}

export function appendAuditLog(
  actorEmail: string,
  actorRole: AdminRole,
  action: string,
  target: string,
  details: string
): void {
  auditLogsState = [
    {
      id: `audit-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      actorEmail,
      actorRole,
      action,
      target,
      details,
      createdAt: new Date().toISOString(),
    },
    ...auditLogsState.slice(0, 199),
  ];
}

// --- Session Token Minting & Verification (HMAC-SHA256) ---
export interface SessionClaims {
  sub: string;
  email: string;
  name: string;
  kind: 'admin' | 'customer';
  role?: AdminRole;
  exp: number;
}

export function signSessionToken(claims: Omit<SessionClaims, 'exp'>, ttlSeconds = 60 * 60 * 12): string {
  const full: SessionClaims = {
    ...claims,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const payloadB64 = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SIGNING_SECRET).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionClaims | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SIGNING_SECRET).update(payloadB64).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const claims = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as SessionClaims;
    if (claims.exp < Math.floor(Date.now() / 1000)) return null;
    return claims;
  } catch {
    return null;
  }
}

// --- Admin Auth (Env Passcode OR First-Run Claimed Setup) ---
export function getAdminAuthState(): { needsSetup: boolean; envConfigured: boolean } {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    return { needsSetup: false, envConfigured: true };
  }
  return { needsSetup: !claimedAdminCredential, envConfigured: false };
}

export function claimFirstRunAdmin(email: string, password: string): { token: string; role: AdminRole; email: string } {
  if (process.env.ADMIN_PASSCODE?.trim()) {
    throw new Error('ENV_PASSCODE_ACTIVE');
  }
  if (claimedAdminCredential) {
    throw new Error('ALREADY_CLAIMED');
  }
  const { hash, salt } = hashPasswordScrypt(password);
  const cleanEmail = email.trim().toLowerCase();
  claimedAdminCredential = {
    hash,
    salt,
    email: cleanEmail,
    role: 'SUPER_ADMIN',
  };
  appendAuditLog(cleanEmail, 'SUPER_ADMIN', 'ADMIN_BOOTSTRAPPED', cleanEmail, 'First-run admin credential claimed.');
  const token = signSessionToken({
    sub: 'admin-super',
    email: cleanEmail,
    name: 'Super Admin',
    kind: 'admin',
    role: 'SUPER_ADMIN',
  });
  return { token, role: 'SUPER_ADMIN', email: cleanEmail };
}

export function authenticateAdmin(
  email: string,
  passcode: string,
  requestedRole?: AdminRole
): { token: string; role: AdminRole; email: string; name: string } | null {
  const cleanEmail = email.trim().toLowerCase();
  const envPass = process.env.ADMIN_PASSCODE?.trim();

  if (envPass) {
    const a = Buffer.from(passcode, 'utf8');
    const b = Buffer.from(envPass, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    const matchedStaff = staffState.find((s) => s.email.toLowerCase() === cleanEmail && s.active);
    const role: AdminRole = matchedStaff?.role ?? requestedRole ?? 'SUPER_ADMIN';
    const name = matchedStaff?.name ?? 'AL-MADAR Executive';
    const token = signSessionToken({
      sub: matchedStaff?.id ?? 'admin-env',
      email: cleanEmail,
      name,
      kind: 'admin',
      role,
    });
    appendAuditLog(cleanEmail, role, 'ADMIN_LOGIN', cleanEmail, 'Authenticated via server passcode.');
    return { token, role, email: cleanEmail, name };
  }

  if (!claimedAdminCredential) {
    return null;
  }

  if (!verifyPasswordScrypt(passcode, claimedAdminCredential.hash, claimedAdminCredential.salt)) {
    return null;
  }

  const matchedStaff = staffState.find((s) => s.email.toLowerCase() === cleanEmail && s.active);
  const role: AdminRole = matchedStaff?.role ?? claimedAdminCredential.role;
  const name = matchedStaff?.name ?? 'AL-MADAR Super Admin';
  const token = signSessionToken({
    sub: matchedStaff?.id ?? 'admin-claimed',
    email: cleanEmail,
    name,
    kind: 'admin',
    role,
  });
  appendAuditLog(cleanEmail, role, 'ADMIN_LOGIN', cleanEmail, 'Authenticated via claimed scrypt credential.');
  return { token, role, email: cleanEmail, name };
}

// --- Customer Auth & Profile ---
export function registerCustomer(input: { name: string; email: string; phone: string; password: string }) {
  const cleanEmail = input.email.trim().toLowerCase();
  if (customerUsers.has(cleanEmail)) {
    throw new Error('EMAIL_EXISTS');
  }
  const { hash, salt } = hashPasswordScrypt(input.password);
  const user: CustomerUser = {
    id: `cust-${Date.now()}`,
    name: input.name.trim(),
    email: cleanEmail,
    phone: input.phone.trim(),
    passwordHash: hash,
    passwordSalt: salt,
    wishlistHandles: [],
    addresses: [],
  };
  customerUsers.set(cleanEmail, user);
  const token = signSessionToken({
    sub: user.id,
    email: user.email,
    name: user.name,
    kind: 'customer',
  });
  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      wishlistHandles: user.wishlistHandles,
      addresses: user.addresses,
    },
  };
}

export function loginCustomer(email: string, password: string) {
  const cleanEmail = email.trim().toLowerCase();
  const user = customerUsers.get(cleanEmail);
  if (!user || !verifyPasswordScrypt(password, user.passwordHash, user.passwordSalt)) {
    return null;
  }
  const token = signSessionToken({
    sub: user.id,
    email: user.email,
    name: user.name,
    kind: 'customer',
  });
  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      wishlistHandles: user.wishlistHandles,
      addresses: user.addresses,
    },
  };
}

export function getCustomerProfile(email: string) {
  const user = customerUsers.get(email.toLowerCase());
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    wishlistHandles: user.wishlistHandles,
    addresses: user.addresses,
  };
}

export function syncCustomerWishlist(email: string, handles: string[]) {
  const user = customerUsers.get(email.toLowerCase());
  if (!user) return [];
  user.wishlistHandles = Array.from(new Set(handles));
  return user.wishlistHandles;
}

export function subscribeNewsletter(email: string) {
  newsletterSubscribers.add(email.trim().toLowerCase());
  return { subscribed: true, totalSubscribers: newsletterSubscribers.size };
}
