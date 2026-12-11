// src/lib/env.ts

declare global {
  var _auraEnvChecked: boolean | undefined;
}

export interface EnvAuditResult {
  missingRequired: string[];
  missingOptional: string[];
}

export interface CloudSqlEnvConfig {
  host: string;
  user: string;
  password: string;
  database: string;
}

export function getDatabaseUrl(): string | null {
  const url = process.env['DATABASE_URL']?.trim();
  return url && url.length > 0 ? url : null;
}

export function getCloudSqlConfig(): CloudSqlEnvConfig | null {
  const host = process.env['SQL_HOST']?.trim();
  const user = process.env['SQL_USER']?.trim();
  const password = process.env['SQL_PASSWORD']?.trim();
  const database = process.env['SQL_DB_NAME']?.trim();
  if (host && user && password && database) {
    return { host, user, password, database };
  }
  return null;
}

export function hasDatabaseConfig(): boolean {
  return Boolean(getDatabaseUrl() || getCloudSqlConfig());
}

export function getAdminPasscode(): string | null {
  const val = process.env['ADMIN_PASSCODE']?.trim();
  return val && val.length > 0 ? val : null;
}

export function getAdmin2faCode(): string | null {
  const val = process.env['ADMIN_2FA_CODE']?.trim();
  return val && val.length > 0 ? val : null;
}

export function getAdminOwnerEmails(): string[] {
  const raw = process.env['ADMIN_OWNER_EMAIL']?.trim();
  if (!raw) return [];
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isLocalHost(host: string): boolean {
  const normalized = host.trim().toLowerCase();
  return normalized === 'localhost' || normalized === '127.0.0.1' || normalized === '::1';
}

export function isLocalDatabaseUrl(urlString: string): boolean {
  try {
    const parsed = new URL(urlString);
    return isLocalHost(parsed.hostname);
  } catch {
    return false;
  }
}

export function validateStartupEnv(): EnvAuditResult {
  const missingRequired: string[] = [];
  const missingOptional: string[] = [];

  if (!hasDatabaseConfig()) {
    missingRequired.push('DATABASE_URL');
  }
  if (!getAdminPasscode() && getAdminOwnerEmails().length === 0) {
    missingRequired.push('ADMIN_PASSCODE (or ADMIN_OWNER_EMAIL)');
  }
  if (!process.env['ADMIN_SESSION_SECRET']?.trim()) {
    missingRequired.push('ADMIN_SESSION_SECRET');
  }

  if (!process.env['GEMINI_API_KEY']?.trim() || process.env['GEMINI_API_KEY'] === 'MY_GEMINI_API_KEY') {
    missingOptional.push('GEMINI_API_KEY');
  }
  if (!process.env['APP_URL']?.trim() || process.env['APP_URL'] === 'MY_APP_URL') {
    missingOptional.push('APP_URL');
  }
  if (!getAdmin2faCode()) {
    missingOptional.push('ADMIN_2FA_CODE');
  }

  if (!global._auraEnvChecked) {
    global._auraEnvChecked = true;
    if (missingRequired.length > 0) {
      console.warn(
        `[AURA Startup Check] Missing required environment variable(s): ${missingRequired.join(', ')}. ` +
          'Configure them in Render Environment Settings before serving production traffic.',
      );
    }
    if (missingOptional.length > 0) {
      console.warn(
        `[AURA Startup Check] Optional environment variable(s) not configured: ${missingOptional.join(', ')}.`,
      );
    }
  }

  return { missingRequired, missingOptional };
}
