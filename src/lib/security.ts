// src/lib/security.ts
import crypto from 'crypto';
import { z } from 'zod';

export type AdminRole = 'super_admin' | 'stylist' | 'atelier_manager' | 'logistics_lead';

export type AdminPermission =
  | 'view_overview'
  | 'manage_products'
  | 'delete_products'
  | 'manage_orders'
  | 'view_clients'
  | 'manage_clients'
  | 'manage_appointments'
  | 'manage_cms'
  | 'view_audit'
  | 'unmask_pii'
  | 'unmask_logistics';

export const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: 'Super Admin',
  stylist: 'Personal Stylist',
  atelier_manager: 'Atelier Manager',
  logistics_lead: 'Logistics Lead',
};

export const ROLE_PERMISSIONS: Record<AdminRole, AdminPermission[]> = {
  super_admin: [
    'view_overview',
    'manage_products',
    'delete_products',
    'manage_orders',
    'view_clients',
    'manage_clients',
    'manage_appointments',
    'manage_cms',
    'view_audit',
    'unmask_pii',
    'unmask_logistics',
  ],
  stylist: [
    'view_overview',
    'view_clients',
    'manage_clients',
    'manage_appointments',
  ],
  atelier_manager: [
    'view_overview',
    'manage_products',
    'manage_orders',
    'view_audit',
  ],
  logistics_lead: [
    'view_overview',
    'manage_orders',
    'unmask_logistics',
    'view_audit',
  ],
};

export function hasPermission(role: AdminRole, permission: AdminPermission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function sanitizeText(input: string, maxLength = 500): string {
  return input
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeSafeImageUrl(url: string): string {
  const trimmed = url.trim();
  if (trimmed.startsWith('/images/') || trimmed.startsWith('/assets/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // fallback below
  }
  return '/images/aura_bag_obsidian_croc_1796968914688.jpg';
}

// VIP Data Masking utilities
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\s+/g, ' ').trim();
  if (digits.length <= 4) return '••••';
  const last4 = digits.slice(-4);
  const prefix = digits.startsWith('+') ? digits.slice(0, 3) : '+1';
  return `${prefix} ••• ••• ${last4}`;
}

export function maskAddress(address: string): string {
  const parts = address.split(',').map((p) => p.trim());
  if (parts.length >= 2) {
    return `••• ${parts[parts.length - 1]}`;
  }
  return '••• Private Vault Address';
}

export function maskPaymentRef(ref: string): string {
  if (ref.length <= 4) return '••••';
  return `${ref.slice(0, 4)}-••••-${ref.slice(-4)}`;
}

// Server-side scrypt passcode hashing & timing-safe comparison
export function timingSafeCompare(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasscode(passcode: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(passcode, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

// In-memory HMAC signing secret & ephemeral 2FA challenge store
declare global {
  var _auraSessionSecret: string | undefined;
  var _auraChallenges:
    | Map<string, { code: string | null; email: string; role: AdminRole; expiresAt: number }>
    | undefined;
}

function getSigningSecret(): string {
  const configured = process.env['ADMIN_SESSION_SECRET']?.trim();
  if (configured) {
    return configured;
  }
  if (!global._auraSessionSecret) {
    global._auraSessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return global._auraSessionSecret;
}

function getChallengeStore() {
  if (!global._auraChallenges) {
    global._auraChallenges = new Map();
  }
  return global._auraChallenges;
}

export function createTwoFactorChallenge(
  email: string,
  role: AdminRole,
): { challengeId: string; previewCode: string | null; usesEnvCode: boolean; expiresInSeconds: number } {
  const store = getChallengeStore();
  // Prune expired
  const now = Date.now();
  for (const [k, v] of store.entries()) {
    if (v.expiresAt < now) store.delete(k);
  }
  const challengeId = crypto.randomBytes(16).toString('hex');
  const env2faCode = process.env['ADMIN_2FA_CODE']?.trim();
  const usesEnvCode = Boolean(env2faCode && /^\d{6}$/.test(env2faCode));
  const ephemeralCode = usesEnvCode ? null : String(crypto.randomInt(100000, 999999));

  store.set(challengeId, {
    code: ephemeralCode,
    email,
    role,
    expiresAt: now + 5 * 60 * 1000,
  });

  if (!usesEnvCode && ephemeralCode && process.env['NODE_ENV'] === 'production') {
    console.info(`[AURA Executive 2FA] One-time verification code for ${email}: ${ephemeralCode}`);
  }

  return {
    challengeId,
    previewCode: process.env['NODE_ENV'] !== 'production' ? ephemeralCode : null,
    usesEnvCode,
    expiresInSeconds: 300,
  };
}

export function verifyTwoFactorChallenge(challengeId: string, code: string): { email: string; role: AdminRole } | null {
  const store = getChallengeStore();
  const entry = store.get(challengeId);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(challengeId);
    return null;
  }

  const provided = code.trim();
  const env2faCode = process.env['ADMIN_2FA_CODE']?.trim();
  const expected = entry.code ?? (env2faCode && /^\d{6}$/.test(env2faCode) ? env2faCode : null);

  if (!expected || !timingSafeCompare(provided, expected)) {
    return null;
  }

  store.delete(challengeId);
  return { email: entry.email, role: entry.role };
}

export interface ExecutiveSessionPayload {
  email: string;
  role: AdminRole;
  baseRole: AdminRole;
  csrfToken: string;
  iat: number;
  exp: number;
}

export function signExecutiveToken(
  email: string,
  role: AdminRole,
  baseRole: AdminRole = role,
): { token: string; csrfToken: string; expiresAt: number } {
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const now = Math.floor(Date.now() / 1000);
  const exp = now + 60 * 60 * 4; // 4 hours
  const payload: ExecutiveSessionPayload = { email, role, baseRole, csrfToken, iat: now, exp };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
  return { token: `${encoded}.${sig}`, csrfToken, expiresAt: exp * 1000 };
}

export function verifyExecutiveToken(token: string): ExecutiveSessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as ExecutiveSessionPayload;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    if (!parsed.baseRole) {
      parsed.baseRole = parsed.role;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function generateCertificateId(): string {
  const randomDigits = crypto.randomInt(1000, 9999);
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `AURA-CERT-${randomDigits}-${suffix}`;
}

export function generateNfcHash(certId: string): string {
  return '0x' + crypto.createHash('sha256').update(`${certId}:${Date.now()}`).digest('hex').slice(0, 40);
}

// Strict Zod Validation Schemas
export const productSchema = z.object({
  name: z.string().min(2).max(120),
  maison: z.string().min(2).max(80),
  category: z.enum(['HIGH JEWELRY', 'HAUTE COUTURE', 'LEATHER GOODS', 'HOROLOGY', 'AURA ARCHIVE']),
  collection: z.enum(['Curated Exclusives', 'High Jewelry', 'Maison Archives', 'New Arrivals']),
  material: z.string().min(2).max(120),
  price: z.number().int().min(500).max(50000000),
  stock: z.number().int().min(0).max(500),
  editionLabel: z.string().min(2).max(60).default('Limited Edition'),
  badge: z.enum(['NEW SEASON', 'ARCHIVE']).nullable().optional(),
  availability: z.enum(['In Atelier', 'Made to Order', 'Private Vault']).default('In Atelier'),
  provenance: z.string().min(5).max(300),
  artisanName: z.string().min(2).max(80),
  originAtelier: z.string().min(2).max(100),
  craftingHours: z.number().int().min(1).max(5000).default(140),
  description: z.string().min(10).max(1200),
  craftsmanshipDetails: z.string().min(10).max(1200),
  sizingDetails: z.string().min(5).max(800),
  deliveryDetails: z.string().min(5).max(800),
  imageUrl: z.string().min(1).max(500),
  featured: z.boolean().default(true),
});

export const orderCreateSchema = z.object({
  clientName: z.string().min(2).max(100),
  clientEmail: z.string().email().max(120),
  clientPhone: z.string().min(6).max(40),
  deliveryAddress: z.string().min(8).max(300),
  paymentMethod: z.enum(['Private Bank Wire', 'Centurion Concierge', 'Escrow Settlement']),
  packagingOption: z.enum(['Obsidian Velvet Box', 'Heritage Walnut Trunk']),
  waxSealNote: z.string().max(400).optional().default(''),
  insuredCourier: z.enum(['Ferrari Group Armored', 'Malca-Amit White Glove']),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(10),
      }),
    )
    .min(1)
    .max(20),
});

export const appointmentCreateSchema = z.object({
  clientName: z.string().min(2).max(100),
  clientEmail: z.string().email().max(120),
  clientPhone: z.string().min(6).max(40),
  salonType: z.enum(['Virtual Video Salon', 'In-Person Boutique Viewing']),
  boutiqueLocation: z.string().min(2).max(120),
  preferredDate: z.string().min(6).max(30),
  preferredTime: z.string().min(3).max(30),
  productName: z.string().max(150).optional().default('General Winter Edit Private Viewing'),
  stylingNotes: z.string().max(600).optional().default(''),
});

export const cmsUpdateSchema = z.object({
  heroEyebrow: z.string().min(1).max(60),
  heroHeadline: z.string().min(3).max(100),
  heroSubtitle: z.string().min(2).max(80),
  heroDescription: z.string().min(10).max(400),
  heroPrimaryCta: z.string().min(2).max(40),
  heroSecondaryCta: z.string().min(2).max(50),
  announcementText: z.string().min(5).max(200),
  featuredCollections: z.array(z.string().min(2).max(60)).min(1).max(6),
});

export const orderStatusSchema = z.object({
  status: z.enum(['Order Verified', 'Atelier Crafting', 'Quality Inspection', 'Insured Dispatch', 'Delivered']),
});

export const appointmentUpdateSchema = z.object({
  status: z.enum(['Pending', 'Approved', 'Rescheduled', 'Completed']),
  preferredDate: z.string().min(6).max(30).optional(),
  preferredTime: z.string().min(3).max(30).optional(),
  assignedStylist: z.string().min(2).max(80).optional(),
});
