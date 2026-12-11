import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getClientDeviceTag,
  isOwnerAdminEmail,
  verifyFirebaseRequest,
  writeAuditLog,
} from '../../../../src/lib/auth-server.ts';
import {
  getAdmin2faCode,
  getAdminOwnerEmails,
  getAdminPasscode,
} from '../../../../src/lib/env.ts';
import {
  type AdminRole,
  createTwoFactorChallenge,
  sanitizeText,
  signExecutiveToken,
  timingSafeCompare,
  verifyExecutiveToken,
  verifyTwoFactorChallenge,
} from '../../../../src/lib/security.ts';

export const dynamic = 'force-dynamic';

const roleSchema = z.enum(['super_admin', 'stylist', 'atelier_manager', 'logistics_lead']);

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

export async function GET() {
  const passcodeConfigured = Boolean(getAdminPasscode());
  const googleOwnerConfigured = getAdminOwnerEmails().length > 0;
  const twoFactorMode = getAdmin2faCode() ? 'env' : 'ephemeral';

  return NextResponse.json({
    passcodeConfigured,
    googleOwnerConfigured,
    twoFactorMode,
  });
}

export async function POST(req: Request) {
  try {
    const ipDeviceTag = getClientDeviceTag(req);
    const body = await req.json();

    if (body?.action === 'challenge') {
      const parsed = challengeSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid credentials format.' }, { status: 400 });
      }

      let verifiedEmail = '';
      const requestedRole: AdminRole = parsed.data.role;

      if (parsed.data.method === 'google') {
        if (getAdminOwnerEmails().length === 0) {
          return NextResponse.json(
            { error: 'Google Executive Sign-In is not configured. Set ADMIN_OWNER_EMAIL in environment variables.' },
            { status: 503 },
          );
        }
        const firebaseUser = await verifyFirebaseRequest(req);
        if (!firebaseUser || !firebaseUser.email) {
          return NextResponse.json({ error: 'Please complete Google Sign-In first.' }, { status: 401 });
        }
        verifiedEmail = firebaseUser.email;
        if (!isOwnerAdminEmail(verifiedEmail)) {
          await writeAuditLog({
            actorEmail: verifiedEmail,
            actorRole: requestedRole,
            action: 'ADMIN_GOOGLE_DENIED',
            targetResource: '/admin',
            details: 'Unauthorized Google account attempted Executive Security Gate login.',
            ipDeviceTag,
            status: 'DENIED',
          });
          return NextResponse.json(
            { error: 'Google Executive access is restricted to authorized Maison owner accounts.' },
            { status: 403 },
          );
        }
      } else {
        const envPasscode = getAdminPasscode();
        if (!envPasscode) {
          return NextResponse.json(
            {
              error:
                'Executive passcode authentication is not configured. Set ADMIN_PASSCODE in your server environment variables.',
            },
            { status: 503 },
          );
        }

        const email = sanitizeText(parsed.data.email || '', 120);
        const password = parsed.data.password || '';
        if (!email || !password) {
          return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
        }

        const valid = timingSafeCompare(password, envPasscode);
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
        usesEnvCode: challenge.usesEnvCode,
        ...(challenge.previewCode ? { verificationPreviewCode: challenge.previewCode } : {}),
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

      const session = signExecutiveToken(verified.email, verified.role, verified.role);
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
        baseRole: verified.role,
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
      if (current.baseRole !== 'super_admin') {
        await writeAuditLog({
          actorEmail: current.email,
          actorRole: current.role,
          action: 'RBAC_ESCALATION_BLOCKED',
          targetResource: '/admin',
          details: `Non-super-admin role ${current.baseRole} attempted to switch RBAC scope.`,
          ipDeviceTag,
          status: 'DENIED',
        });
        return NextResponse.json(
          { error: 'Only Super Admin sessions may preview alternate RBAC scopes.' },
          { status: 403 },
        );
      }
      const parsed = switchRoleSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid role selection.' }, { status: 400 });
      }
      const nextSession = signExecutiveToken(current.email, parsed.data.role, current.baseRole);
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
        baseRole: current.baseRole,
        expiresAt: nextSession.expiresAt,
      });
    }

    return NextResponse.json({ error: 'Unsupported auth action.' }, { status: 400 });
  } catch (error) {
    console.error('Admin auth error:', error);
    return NextResponse.json({ error: 'Executive authentication error.' }, { status: 500 });
  }
}
