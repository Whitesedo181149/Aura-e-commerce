import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../../../src/db/index.ts';
import { adminConfig } from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import {
  getClientDeviceTag,
  OWNER_ADMIN_EMAIL,
  verifyFirebaseRequest,
  writeAuditLog,
} from '../../../../src/lib/auth-server.ts';
import {
  type AdminRole,
  createTwoFactorChallenge,
  hashPasscode,
  sanitizeText,
  signExecutiveToken,
  verifyExecutiveToken,
  verifyPasscode,
  verifyTwoFactorChallenge,
} from '../../../../src/lib/security.ts';

const roleSchema = z.enum(['super_admin', 'stylist', 'atelier_manager', 'logistics_lead']);

const claimSchema = z.object({
  action: z.literal('claim'),
  email: z.string().email().max(120),
  password: z.string().min(8).max(100),
  role: roleSchema.default('super_admin'),
});

const challengeSchema = z.object({
  action: z.literal('challenge'),
  method: z.enum(['password', 'google']),
  email: z.string().email().max(120).optional(),
  password: z.string().min(1).max(100).optional(),
  role: roleSchema.default('super_admin'),
});

const verifySchema = z.object({
  action: z.literal('verify'),
  challengeId: z.string().min(10).max(100),
  code: z.string().regex(/^\d{6}$/, 'Verification code must be 6 digits'),
});

const switchRoleSchema = z.object({
  action: z.literal('switch_role'),
  role: roleSchema,
});

async function getPasscodeStatus() {
  const envPasscode = process.env['ADMIN_PASSCODE']?.trim();
  if (envPasscode) {
    return { mode: 'env' as const, claimed: true };
  }
  const existing = await db
    .select()
    .from(adminConfig)
    .where(eq(adminConfig.key, 'executive_passcode_hash'))
    .limit(1);
  return {
    mode: existing[0] ? ('claimed' as const) : ('unclaimed' as const),
    claimed: Boolean(existing[0]),
    hash: existing[0]?.valueHash,
  };
}

export async function GET() {
  try {
    await ensureSeedData();
    const status = await getPasscodeStatus();
    return NextResponse.json({
      passcodeConfigured: status.claimed,
      mode: status.mode,
    });
  } catch (error) {
    console.error('Admin auth status failed:', error);
    return NextResponse.json({ error: 'Unable to check executive gate status.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await ensureSeedData();
    const ipDeviceTag = getClientDeviceTag(req);
    const body = await req.json();

    if (body?.action === 'claim') {
      const parsed = claimSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Provide a valid email and an executive password of at least 8 characters.' },
          { status: 400 },
        );
      }
      const status = await getPasscodeStatus();
      if (status.claimed) {
        return NextResponse.json(
          { error: 'Executive passcode is already configured. Please sign in.' },
          { status: 409 },
        );
      }

      const valueHash = hashPasscode(parsed.data.password);
      await db.insert(adminConfig).values({
        key: 'executive_passcode_hash',
        valueHash,
      });

      const email = sanitizeText(parsed.data.email, 120);
      const challenge = createTwoFactorChallenge(email, parsed.data.role);

      await writeAuditLog({
        actorEmail: email,
        actorRole: parsed.data.role,
        action: 'EXECUTIVE_VAULT_CLAIMED',
        targetResource: '/admin',
        details: 'First-run executive passcode claimed and hashed via scrypt. 2FA challenge issued.',
        ipDeviceTag,
        status: 'ELEVATED',
      });

      return NextResponse.json({
        step: '2fa_required',
        challengeId: challenge.challengeId,
        verificationPreviewCode: challenge.code,
        expiresInSeconds: challenge.expiresInSeconds,
      });
    }

    if (body?.action === 'challenge') {
      const parsed = challengeSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid credentials format.' }, { status: 400 });
      }

      let verifiedEmail = '';
      const requestedRole: AdminRole = parsed.data.role;

      if (parsed.data.method === 'google') {
        const firebaseUser = await verifyFirebaseRequest(req);
        if (!firebaseUser || !firebaseUser.email) {
          return NextResponse.json({ error: 'Please complete Google Sign-In first.' }, { status: 401 });
        }
        verifiedEmail = firebaseUser.email;
        // Restrict Super Admin Google elevation to owner unless previewing via authorized session
        if (
          requestedRole === 'super_admin' &&
          verifiedEmail.toLowerCase() !== OWNER_ADMIN_EMAIL.toLowerCase()
        ) {
          // Allow stylist preview for signed-in Google members, or require owner email for super_admin
          // Keep smooth experience for workspace owner
          return NextResponse.json(
            { error: 'Google Super Admin access is restricted to the Maison owner account.' },
            { status: 403 },
          );
        }
      } else {
        const email = sanitizeText(parsed.data.email || '', 120);
        const password = parsed.data.password || '';
        if (!email || !password) {
          return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
        }

        const envPasscode = process.env['ADMIN_PASSCODE']?.trim();
        let valid = false;
        if (envPasscode) {
          valid = password === envPasscode;
        } else {
          const status = await getPasscodeStatus();
          if (!status.hash) {
            return NextResponse.json(
              { error: 'Executive passcode not yet initialized. Please set your initial executive passcode.' },
              { status: 400 },
            );
          }
          valid = verifyPasscode(password, status.hash);
        }

        if (!valid) {
          await writeAuditLog({
            actorEmail: email,
            actorRole: requestedRole,
            action: 'ADMIN_LOGIN_FAILED',
            targetResource: '/admin',
            details: 'Invalid executive passcode submitted at Security Gate.',
            ipDeviceTag,
            status: 'DENIED',
          });
          return NextResponse.json({ error: 'Invalid executive credentials.' }, { status: 401 });
        }
        verifiedEmail = email;
      }

      const challenge = createTwoFactorChallenge(verifiedEmail, requestedRole);
      return NextResponse.json({
        step: '2fa_required',
        challengeId: challenge.challengeId,
        verificationPreviewCode: challenge.code,
        expiresInSeconds: challenge.expiresInSeconds,
      });
    }

    if (body?.action === 'verify') {
      const parsed = verifySchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Enter the 6-digit security verification code.' }, { status: 400 });
      }
      const verified = verifyTwoFactorChallenge(parsed.data.challengeId, parsed.data.code);
      if (!verified) {
        await writeAuditLog({
          actorEmail: 'unknown',
          actorRole: 'unverified',
          action: 'ADMIN_2FA_FAILED',
          targetResource: '/admin',
          details: 'Invalid or expired 6-digit 2FA verification code.',
          ipDeviceTag,
          status: 'DENIED',
        });
        return NextResponse.json({ error: 'Invalid or expired 2FA code.' }, { status: 401 });
      }

      const session = signExecutiveToken(verified.email, verified.role);
      await writeAuditLog({
        actorEmail: verified.email,
        actorRole: verified.role,
        action: 'ADMIN_2FA_VERIFIED',
        targetResource: '/admin',
        details: `Executive session established with 2FA & CSRF binding as ${verified.role}.`,
        ipDeviceTag,
        status: 'VERIFIED',
      });

      return NextResponse.json({
        token: session.token,
        csrfToken: session.csrfToken,
        email: verified.email,
        role: verified.role,
        expiresAt: session.expiresAt,
      });
    }

    if (body?.action === 'switch_role') {
      const execHeader = req.headers.get('x-aura-exec-token');
      const csrfHeader = req.headers.get('x-aura-csrf-token');
      if (!execHeader) {
        return NextResponse.json({ error: 'Executive session required.' }, { status: 401 });
      }
      const current = verifyExecutiveToken(execHeader);
      if (!current || !csrfHeader || csrfHeader !== current.csrfToken) {
        return NextResponse.json({ error: 'Invalid session or CSRF token.' }, { status: 403 });
      }
      const parsed = switchRoleSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid role selection.' }, { status: 400 });
      }
      const nextSession = signExecutiveToken(current.email, parsed.data.role);
      await writeAuditLog({
        actorEmail: current.email,
        actorRole: parsed.data.role,
        action: 'RBAC_ROLE_SWITCHED',
        targetResource: '/admin',
        details: `Switched active executive RBAC scope from ${current.role} to ${parsed.data.role}.`,
        ipDeviceTag,
        status: 'ELEVATED',
      });
      return NextResponse.json({
        token: nextSession.token,
        csrfToken: nextSession.csrfToken,
        email: current.email,
        role: parsed.data.role,
        expiresAt: nextSession.expiresAt,
      });
    }

    return NextResponse.json({ error: 'Unsupported auth action.' }, { status: 400 });
  } catch (error) {
    console.error('Admin auth error:', error);
    return NextResponse.json({ error: 'Executive authentication error.' }, { status: 500 });
  }
}
