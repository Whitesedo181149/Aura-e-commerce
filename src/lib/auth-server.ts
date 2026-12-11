// src/lib/auth-server.ts
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from './firebase-admin.ts';
import { db } from '../db/index.ts';
import { auditLogs, users } from '../db/schema.ts';
import { getAdminOwnerEmails } from './env.ts';
import {
  type AdminPermission,
  type AdminRole,
  hasPermission,
  verifyExecutiveToken,
} from './security.ts';

export function isOwnerAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const allowed = getAdminOwnerEmails();
  return allowed.includes(normalized);
}

export async function verifyFirebaseRequest(req: Request): Promise<DecodedIdToken | null> {
  const authHeader = req.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;
  try {
    return await adminAuth.verifyIdToken(token);
  } catch {
    return null;
  }
}

export async function upsertFirebaseUser(decoded: DecodedIdToken) {
  const email = decoded.email ?? 'member@aura-luxury.com';
  const displayName = decoded.name ?? email.split('@')[0];
  const isOwner = isOwnerAdminEmail(email);
  try {
    const result = await db
      .insert(users)
      .values({
        uid: decoded.uid,
        email,
        displayName,
        role: isOwner ? 'super_admin' : 'client',
        vipTier: isOwner ? 'Maison Noir' : 'Privé Gold',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName,
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('User synchronization failed.', { cause: error });
  }
}

export interface VerifiedAdminContext {
  email: string;
  role: AdminRole;
  baseRole: AdminRole;
  ipDeviceTag: string;
}

export function getClientDeviceTag(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '10.42.0.18';
  const ua = req.headers.get('user-agent') || 'Executive Console';
  const browser = ua.includes('Chrome')
    ? 'Chrome'
    : ua.includes('Safari')
      ? 'Safari'
      : ua.includes('Firefox')
        ? 'Firefox'
        : 'Client';
  return `${forwarded} · ${browser}`;
}

export async function writeAuditLog(params: {
  actorEmail: string;
  actorRole: string;
  action: string;
  targetResource: string;
  details: string;
  ipDeviceTag: string;
  status?: 'VERIFIED' | 'DENIED' | 'ELEVATED';
}) {
  try {
    await db.insert(auditLogs).values({
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: params.action,
      targetResource: params.targetResource,
      details: params.details,
      ipDeviceTag: params.ipDeviceTag,
      status: params.status ?? 'VERIFIED',
    });
  } catch (err) {
    console.error('Audit log write failed:', err);
  }
}

export async function requireAdmin(
  req: Request,
  permission: AdminPermission,
): Promise<{ ok: true; ctx: VerifiedAdminContext } | { ok: false; status: number; error: string }> {
  const ipDeviceTag = getClientDeviceTag(req);
  const execHeader = req.headers.get('x-aura-exec-token');
  const csrfHeader = req.headers.get('x-aura-csrf-token');

  // 1. Check signed Executive Session Token (issued after Google Owner Auth or Executive Passcode + 2FA)
  if (execHeader) {
    const payload = verifyExecutiveToken(execHeader);
    if (!payload) {
      return { ok: false, status: 401, error: 'Executive session expired or invalid. Please re-authenticate.' };
    }
    if (req.method !== 'GET' && (!csrfHeader || csrfHeader !== payload.csrfToken)) {
      await writeAuditLog({
        actorEmail: payload.email,
        actorRole: payload.role,
        action: 'CSRF_VALIDATION_FAILED',
        targetResource: new URL(req.url).pathname,
        details: 'Missing or mismatched CSRF token on state-changing executive request.',
        ipDeviceTag,
        status: 'DENIED',
      });
      return { ok: false, status: 403, error: 'CSRF security token verification failed.' };
    }

    if (!hasPermission(payload.role, permission)) {
      await writeAuditLog({
        actorEmail: payload.email,
        actorRole: payload.role,
        action: 'RBAC_ACCESS_DENIED',
        targetResource: new URL(req.url).pathname,
        details: `Role ${payload.role} attempted unauthorized operation requiring ${permission}.`,
        ipDeviceTag,
        status: 'DENIED',
      });
      return {
        ok: false,
        status: 403,
        error: `Access denied: your active role does not have permission for this action.`,
      };
    }

    return {
      ok: true,
      ctx: {
        email: payload.email,
        role: payload.role,
        baseRole: payload.baseRole,
        ipDeviceTag,
      },
    };
  }

  // 2. Fallback: direct Firebase ID token strictly matching ADMIN_OWNER_EMAIL
  const firebaseUser = await verifyFirebaseRequest(req);
  if (firebaseUser && isOwnerAdminEmail(firebaseUser.email)) {
    const role: AdminRole = 'super_admin';
    if (!hasPermission(role, permission)) {
      return { ok: false, status: 403, error: 'Insufficient permissions.' };
    }
    return {
      ok: true,
      ctx: {
        email: firebaseUser.email!,
        role,
        baseRole: role,
        ipDeviceTag,
      },
    };
  }

  return { ok: false, status: 401, error: 'Unauthorized: Executive 2FA authentication required.' };
}
