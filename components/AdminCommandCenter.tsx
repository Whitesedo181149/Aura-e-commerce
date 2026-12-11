'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Activity,
  ArrowLeft,
  Calendar,
  Check,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { getFirebaseIdToken, signInWithGoogle } from '../src/lib/firebase';
import { formatUsd, formatUtcTimestamp } from '../lib/utils';
import type {
  AdminAppointment,
  AdminClient,
  AdminOrder,
  AuditLogEntry,
  CmsSettings,
  Product,
} from '../src/types/aura';

type AdminRole = 'super_admin' | 'stylist' | 'atelier_manager' | 'logistics_lead';
type AdminTab = 'overview' | 'catalog' | 'orders' | 'clients' | 'appointments' | 'cms' | 'security';

const ROLE_OPTIONS: Array<{ id: AdminRole; label: string; summary: string }> = [
  { id: 'super_admin', label: 'Super Admin', summary: 'Full vault governance, CMS, pricing & VIP unmask' },
  { id: 'stylist', label: 'Personal Stylist', summary: 'VIP CRM & Private Salon calendar only' },
  { id: 'atelier_manager', label: 'Atelier Manager', summary: 'Catalog creation, editions & crafting stages' },
  { id: 'logistics_lead', label: 'Logistics Lead', summary: 'Insured dispatch stages & delivery unmask' },
];

const ORDER_STAGES = [
  'Order Verified',
  'Atelier Crafting',
  'Quality Inspection',
  'Insured Dispatch',
  'Delivered',
] as const;

const IMAGE_PRESETS = [
  { label: 'Obsidian Crocodile Bag', url: '/images/aura_bag_obsidian_croc_1796968914688.jpg' },
  { label: 'Colombian Emerald Collar', url: '/images/aura_jewelry_emerald_collar_1796968900661.jpg' },
  { label: 'Midnight Velvet Tuxedo', url: '/images/aura_couture_velvet_tuxedo_1796968900797.jpg' },
  { label: 'Champagne Gold Tourbillon', url: '/images/aura_watch_tourbillon_gold_1796968903378.jpg' },
  { label: 'Palais Royal Couture Gown', url: '/images/aura_hero_palace_couture_1796968920836.jpg' },
  { label: 'Atelier Emerald Ring', url: '/images/aura_atelier_craftsmanship_1796968897980.jpg' },
];

const COLLECTION_OPTIONS = [
  'Curated Exclusives',
  'High Jewelry',
  'Maison Archives',
  'New Arrivals',
];

interface DashboardData {
  actor: {
    email: string;
    role: AdminRole;
    permissions: string[];
  };
  kpis: {
    totalRevenue: number;
    aov: number;
    activeVipClients: number;
    pendingAppointments: number;
    totalOrders: number;
    catalogCount: number;
  };
  revenueSeries: Array<{ month: string; value: number }>;
  products: Product[];
  orders: AdminOrder[];
  clients: AdminClient[];
  appointments: AdminAppointment[];
  cms: CmsSettings | null;
  auditLogs: AuditLogEntry[];
}

interface ExecSession {
  token: string;
  csrfToken: string;
  email: string;
  role: AdminRole;
  baseRole: AdminRole;
  expiresAt: number;
}

export function AdminCommandCenter({ initialTab = 'overview' }: { initialTab?: AdminTab }) {
  // In-memory executive session (never stored in localStorage for security)
  const [session, setSession] = useState<ExecSession | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [isLocked, setIsLocked] = useState(false);

  // Auth Gate state
  const [passcodeConfigured, setPasscodeConfigured] = useState<boolean | null>(null);
  const [googleOwnerConfigured, setGoogleOwnerConfigured] = useState<boolean>(false);
  const [usesEnv2faCode, setUsesEnv2faCode] = useState<boolean>(false);
  const [authStep, setAuthStep] = useState<'credentials' | '2fa'>('credentials');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState<AdminRole>('super_admin');
  const [challengeId, setChallengeId] = useState('');
  const [preview2faCode, setPreview2faCode] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Dashboard state
  const [data, setData] = useState<DashboardData | null>(null);
  const [loadingDash, setLoadingDash] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Unmasked overrides held strictly in memory for current view
  const [unmaskedClients, setUnmaskedClients] = useState<Record<number, { phone: string; address: string }>>({});
  const [unmaskedOrders, setUnmaskedOrders] = useState<
    Record<number, { clientPhone: string; deliveryAddress: string; paymentReference: string }>
  >({});

  // Product Manager Form state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newProd, setNewProd] = useState({
    name: '',
    maison: 'Maison Aurelia Paris',
    category: 'HIGH JEWELRY' as Product['category'],
    collection: 'Curated Exclusives',
    material: '18k Champagne Gold & Colombian Emeralds',
    price: 48000,
    stock: 2,
    editionLabel: 'Numbered Edition of 3',
    badge: 'NEW SEASON' as 'NEW SEASON' | 'ARCHIVE' | '',
    availability: 'In Atelier',
    provenance: 'Handcrafted in our Place Vendôme Parisian atelier with certified ethical sourcing.',
    artisanName: 'Maître Laurent Moreau',
    originAtelier: 'Paris — 12 Place Vendôme',
    craftingHours: 180,
    description: 'An extraordinary limited-edition creation designed exclusively for Aura Privé collectors.',
    craftsmanshipDetails: 'Hand-finished over 180 atelier hours using traditional Parisian haute joaillerie techniques.',
    sizingDetails: 'Bespoke complimentary fitting included via Paris salon or encrypted video consultation.',
    deliveryDetails: 'Delivered via insured Malca-Amit armored white-glove courier globally.',
    imageUrl: IMAGE_PRESETS[1].url,
  });

  // Inline product edit modal/row
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<{ price: number; stock: number; badge: string }>({
    price: 0,
    stock: 1,
    badge: '',
  });

  // CMS Form state
  const [cmsForm, setCmsForm] = useState<CmsSettings>({
    heroEyebrow: 'AURA',
    heroHeadline: 'DEFINING EXTRAORDINARY',
    heroSubtitle: 'THE WINTER EDIT',
    heroDescription:
      "Bespoke collections from the world's most venerable luxury houses, curated exclusively for Aura members.",
    heroPrimaryCta: 'DISCOVER THE EDIT',
    heroSecondaryCta: 'EXPLORE PRIVATE SALON',
    featuredCollections: ['Curated Exclusives', 'High Jewelry', 'Maison Archives', 'New Arrivals'],
    announcementText: 'AURA PRIVÉ  •  BESPOKE GLOBAL CONCIERGE  •  WORLDWIDE ATELIER DELIVERY',
  });

  // Audit filter
  const [auditSearch, setAuditSearch] = useState('');

  // Inactivity timer (5 min auto-lock)
  const inactivityRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resetInactivityTimer = useCallback(() => {
    if (!session) return;
    if (inactivityRef.current) clearTimeout(inactivityRef.current);
    inactivityRef.current = setTimeout(() => {
      setIsLocked(true);
    }, 5 * 60 * 1000);
  }, [session]);

  useEffect(() => {
    if (!session) return;
    resetInactivityTimer();
    const events = ['mousemove', 'keydown', 'click'];
    events.forEach((ev) => window.addEventListener(ev, resetInactivityTimer));
    return () => {
      if (inactivityRef.current) clearTimeout(inactivityRef.current);
      events.forEach((ev) => window.removeEventListener(ev, resetInactivityTimer));
    };
  }, [session, resetInactivityTimer]);

  // Check whether Executive Passcode / Google Owner auth is configured on mount
  useEffect(() => {
    fetch('/api/admin/auth')
      .then((r) => r.json())
      .then((d) => {
        setPasscodeConfigured(Boolean(d.passcodeConfigured));
        setGoogleOwnerConfigured(Boolean(d.googleOwnerConfigured));
      })
      .catch(() => {
        setPasscodeConfigured(false);
        setGoogleOwnerConfigured(false);
      });
  }, []);

  const execFetch = useCallback(
    async (url: string, init: RequestInit = {}, overrideSession?: ExecSession) => {
      const s = overrideSession || session;
      if (!s) throw new Error('No active executive session');
      const headers = new Headers(init.headers);
      headers.set('x-aura-exec-token', s.token);
      headers.set('x-aura-csrf-token', s.csrfToken);
      if (typeof init.body === 'string' && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      return fetch(url, { ...init, headers });
    },
    [session],
  );

  const loadDashboard = useCallback(
    async (overrideSession?: ExecSession) => {
      const s = overrideSession || session;
      if (!s) return;
      setLoadingDash(true);
      try {
        const res = await execFetch('/api/admin/dashboard', { cache: 'no-store' }, s);
        const payload = await res.json();
        if (!res.ok) {
          setBanner({ type: 'err', text: payload.error || 'Unable to load dashboard.' });
          return;
        }
        setData(payload);
        if (payload.cms) {
          setCmsForm(payload.cms);
        }
      } catch {
        setBanner({ type: 'err', text: 'Connection error loading executive command center.' });
      } finally {
        setLoadingDash(false);
      }
    },
    [execFetch, session],
  );

  const notify = (type: 'ok' | 'err', text: string) => {
    setBanner({ type, text });
    setTimeout(() => setBanner((cur) => (cur?.text === text ? null : cur)), 4500);
  };

  // Auth Gate Handlers
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'challenge',
          method: 'password',
          email: loginEmail,
          password: loginPassword,
          role: selectedRole,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setAuthError(payload.error || 'Authentication failed.');
        return;
      }
      setChallengeId(payload.challengeId);
      setUsesEnv2faCode(Boolean(payload.usesEnvCode));
      setPreview2faCode(payload.verificationPreviewCode || '');
      setCodeInput(payload.verificationPreviewCode || '');
      setAuthStep('2fa');
    } catch {
      setAuthError('Unable to reach Executive Security Gate.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleExecutiveLogin = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signInWithGoogle();
      const idToken = await getFirebaseIdToken();
      if (!idToken) {
        setAuthError('Unable to obtain verified Google ID token.');
        return;
      }
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          action: 'challenge',
          method: 'google',
          role: selectedRole,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setAuthError(payload.error || 'Google Executive authorization failed.');
        return;
      }
      setChallengeId(payload.challengeId);
      setUsesEnv2faCode(Boolean(payload.usesEnvCode));
      setPreview2faCode(payload.verificationPreviewCode || '');
      setCodeInput(payload.verificationPreviewCode || '');
      setAuthStep('2fa');
    } catch {
      setAuthError('Google Sign-In was cancelled or blocked.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerify2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify',
          challengeId,
          code: codeInput.trim(),
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setAuthError(payload.error || 'Invalid 2FA verification code.');
        return;
      }
      const nextSession: ExecSession = {
        token: payload.token,
        csrfToken: payload.csrfToken,
        email: payload.email,
        role: payload.role,
        baseRole: payload.baseRole || payload.role,
        expiresAt: payload.expiresAt,
      };
      setSession(nextSession);
      setIsLocked(false);
      setAuthStep('credentials');
      setLoginPassword('');
      await loadDashboard(nextSession);
    } catch {
      setAuthError('2FA verification failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSwitchRole = async (nextRole: AdminRole) => {
    if (!session || nextRole === session.role || session.baseRole !== 'super_admin') return;
    try {
      const res = await execFetch('/api/admin/auth', {
        method: 'POST',
        body: JSON.stringify({ action: 'switch_role', role: nextRole }),
      });
      const payload = await res.json();
      if (!res.ok) {
        notify('err', payload.error || 'Unable to switch RBAC role.');
        return;
      }
      const nextSession: ExecSession = {
        token: payload.token,
        csrfToken: payload.csrfToken,
        email: payload.email,
        role: payload.role,
        baseRole: payload.baseRole || session.baseRole,
        expiresAt: payload.expiresAt,
      };
      setSession(nextSession);
      setUnmaskedClients({});
      setUnmaskedOrders({});
      notify('ok', `Active RBAC scope switched to ${ROLE_OPTIONS.find((r) => r.id === nextRole)?.label}`);
      await loadDashboard(nextSession);
    } catch {
      notify('err', 'Failed to switch role.');
    }
  };

  // Product Actions
  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await execFetch('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          ...newProd,
          price: Number(newProd.price),
          stock: Number(newProd.stock),
          craftingHours: Number(newProd.craftingHours),
          badge: newProd.badge === '' ? null : newProd.badge,
          featured: true,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        notify('err', payload.error || 'Unable to create piece.');
        return;
      }
      setShowCreateForm(false);
      setNewProd((prev) => ({ ...prev, name: '' }));
      notify(
        'ok',
        `Piece registered with Authenticity Certificate ${payload.product.certificateId}`,
      );
      await loadDashboard();
    } catch {
      notify('err', 'Error creating catalog piece.');
    }
  };

  const handleSaveProductEdit = async (id: number) => {
    try {
      const res = await execFetch('/api/admin/products', {
        method: 'PATCH',
        body: JSON.stringify({
          id,
          price: Number(editDraft.price),
          stock: Number(editDraft.stock),
          badge: editDraft.badge === '' ? null : editDraft.badge,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        notify('err', payload.error || 'Unable to update piece.');
        return;
      }
      setEditingProductId(null);
      notify('ok', 'Catalog piece updated live on storefront.');
      await loadDashboard();
    } catch {
      notify('err', 'Error updating catalog piece.');
    }
  };

  const handleDeleteProduct = async (id: number, name: string) => {
    try {
      const res = await execFetch(`/api/admin/products?id=${id}`, { method: 'DELETE' });
      const payload = await res.json();
      if (!res.ok) {
        notify('err', payload.error || 'Unable to remove piece.');
        return;
      }
      notify('ok', `Removed "${name}" from active catalog.`);
      await loadDashboard();
    } catch {
      notify('err', 'Error removing catalog piece.');
    }
  };

  // Order Stage Action
  const handleOrderStageChange = async (orderId: number, status: string) => {
    try {
      const res = await execFetch('/api/admin/orders', {
        method: 'PATCH',
        body: JSON.stringify({ id: orderId, status }),
      });
      const payload = await res.json();
      if (!res.ok) {
        notify('err', payload.error || 'Unable to update bespoke production stage.');
        return;
      }
      notify('ok', `Order updated to "${status}" and logged to Security Audit Ledger.`);
      await loadDashboard();
    } catch {
      notify('err', 'Error updating order status.');
    }
  };

  // Appointment Update Action
  const handleAppointmentUpdate = async (
    id: number,
    status: 'Approved' | 'Rescheduled' | 'Completed',
    preferredDate?: string,
    preferredTime?: string,
  ) => {
    try {
      const res = await execFetch('/api/admin/appointments', {
        method: 'PATCH',
        body: JSON.stringify({ id, status, preferredDate, preferredTime }),
      });
      const payload = await res.json();
      if (!res.ok) {
        notify('err', payload.error || 'Unable to update appointment.');
        return;
      }
      notify('ok', `Appointment marked as ${status}.`);
      await loadDashboard();
    } catch {
      notify('err', 'Error updating appointment.');
    }
  };

  // CMS Live Publish
  const handlePublishCms = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await execFetch('/api/admin/cms', {
        method: 'PATCH',
        body: JSON.stringify(cmsForm),
      });
      const payload = await res.json();
      if (!res.ok) {
        notify('err', payload.error || 'Unable to publish homepage CMS.');
        return;
      }
      notify('ok', 'Homepage Hero & Collections published live to AURA Storefront.');
      await loadDashboard();
    } catch {
      notify('err', 'Error publishing homepage CMS.');
    }
  };

  // Authorized VIP Unmask
  const handleUnmask = async (entityType: 'client' | 'order', entityId: number) => {
    try {
      const res = await execFetch('/api/admin/unmask', {
        method: 'POST',
        body: JSON.stringify({ entityType, entityId }),
      });
      const payload = await res.json();
      if (!res.ok) {
        notify('err', payload.error || 'Unauthorized to unmask VIP data.');
        return;
      }
      if (entityType === 'client') {
        setUnmaskedClients((prev) => ({
          ...prev,
          [entityId]: { phone: payload.phone, address: payload.address },
        }));
      } else {
        setUnmaskedOrders((prev) => ({
          ...prev,
          [entityId]: {
            clientPhone: payload.clientPhone,
            deliveryAddress: payload.deliveryAddress,
            paymentReference: payload.paymentReference,
          },
        }));
      }
      notify('ok', 'Protected VIP details revealed and recorded in Security Audit Log.');
      await loadDashboard();
    } catch {
      notify('err', 'Failed to unmask protected details.');
    }
  };

  const perms = useMemo(() => new Set(data?.actor.permissions ?? []), [data]);

  const filteredAuditLogs = useMemo(() => {
    const logs = data?.auditLogs ?? [];
    const q = auditSearch.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        l.actorEmail.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q) ||
        l.actorRole.toLowerCase().includes(q),
    );
  }, [data, auditSearch]);

  // SVG Revenue Gold-Line Chart Path Helper
  const chartModel = useMemo(() => {
    const series = data?.revenueSeries ?? [];
    if (series.length === 0) return null;
    const width = 680;
    const height = 220;
    const padX = 40;
    const padY = 24;
    const maxVal = Math.max(...series.map((s) => s.value), 1) * 1.1;
    const points = series.map((s, idx) => {
      const x = padX + (idx / Math.max(series.length - 1, 1)) * (width - padX * 2);
      const y = height - padY - (s.value / maxVal) * (height - padY * 2);
      return { ...s, x, y };
    });
    const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
    const areaPath = `${linePath} L ${points[points.length - 1].x} ${height - padY} L ${points[0].x} ${height - padY} Z`;
    return { width, height, padY, points, linePath, areaPath };
  }, [data]);

  // 1. EXECUTIVE SECURITY GATE (Pre-Auth Screen)
  if (!session) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0E0E0E] px-5 py-12 text-[#F5EFE6]">
        <div className="mb-8 text-center">
          <Link href="/" className="inline-block">
            <div className="font-editorial text-4xl tracking-[0.26em] text-[#D4AF37]">AURA</div>
            <div className="mt-1 text-[9px] tracking-[0.34em] text-[#8C734B] uppercase">
              EXECUTIVE COMMAND CENTER
            </div>
          </Link>
        </div>

        <div className="w-full max-w-lg border border-[#8C734B]/40 bg-[#1A1A1A] p-7 shadow-2xl sm:p-9">
          <div className="flex items-center justify-between border-b border-[#8C734B]/20 pb-4">
            <div className="flex items-center gap-2.5 text-xs tracking-[0.18em] text-[#D4AF37] uppercase">
              <Shield className="h-4 w-4" strokeWidth={1.25} />
              <span>
                {authStep === 'credentials' ? 'Executive Security Gate' : '2FA Security Verification'}
              </span>
            </div>
            <Link
              href="/"
              className="text-[10px] tracking-[0.14em] text-[#A39E93] hover:text-[#D4AF37]"
            >
              STOREFRONT →
            </Link>
          </div>

          {authError && (
            <div className="mt-5 border border-red-500/40 bg-red-950/35 px-4 py-3 text-xs text-red-200">
              {authError}
            </div>
          )}

          {authStep === 'credentials' ? (
            <form onSubmit={handlePasswordSubmit} className="mt-6 space-y-5">
              {/* Role Preview Selector */}
              <div>
                <div className="text-[10px] tracking-[0.18em] text-[#8C734B] uppercase">
                  Executive Role Scope
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {ROLE_OPTIONS.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSelectedRole(r.id)}
                      className={`border p-3 text-left transition-colors ${
                        selectedRole === r.id
                          ? 'border-[#D4AF37] bg-[#D4AF37]/10'
                          : 'border-[#2A2A2A] bg-[#141414] hover:border-[#8C734B]/60'
                      }`}
                    >
                      <div className="text-xs font-medium text-[#F5EFE6]">{r.label}</div>
                      <div className="mt-0.5 text-[10px] leading-snug text-[#A39E93]">
                        {r.summary}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {passcodeConfigured === false && (
                <div className="border border-[#8C734B]/40 bg-[#141414] px-4 py-3 text-[11px] leading-relaxed text-[#A39E93]">
                  Executive password sign-in requires <span className="text-[#D4AF37]">ADMIN_PASSCODE</span> to be configured in server environment variables
                  {googleOwnerConfigured ? ', or sign in via Google Owner below.' : '.'}
                </div>
              )}

              <label className="block">
                <span className="text-[10px] tracking-[0.16em] text-[#A39E93] uppercase">
                  Executive Email
                </span>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="executive@aura-luxury.com"
                  className="mt-2 w-full border border-[#2A2A2A] bg-[#141414] px-4 py-3 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-[10px] tracking-[0.16em] text-[#A39E93] uppercase">
                  Executive Vault Password
                </span>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="mt-2 w-full border border-[#2A2A2A] bg-[#141414] px-4 py-3 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                />
              </label>

              <button
                type="submit"
                disabled={authBusy || passcodeConfigured === false}
                className="w-full bg-[#D4AF37] py-3.5 text-xs font-medium tracking-[0.2em] text-[#0E0E0E] uppercase transition-colors hover:bg-[#e1be4c] disabled:opacity-50"
              >
                {authBusy ? 'VERIFYING CREDENTIALS...' : 'CONTINUE TO 2FA VERIFICATION'}
              </button>

              {googleOwnerConfigured && (
                <>
                  <div className="relative py-2 text-center text-[10px] tracking-[0.2em] text-[#8C734B] uppercase">
                    <span className="bg-[#1A1A1A] px-3">OR VERIFY VIA FIREBASE AUTH</span>
                    <div className="absolute inset-x-0 top-1/2 -z-10 h-[1px] bg-[#8C734B]/20" />
                  </div>

                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={handleGoogleExecutiveLogin}
                    className="flex w-full items-center justify-center gap-2 border border-[#D4AF37]/60 py-3 text-[11px] tracking-[0.18em] text-[#D4AF37] uppercase transition-colors hover:bg-[#D4AF37] hover:text-[#0E0E0E]"
                  >
                    <KeyRound className="h-3.5 w-3.5" strokeWidth={1.25} />
                    <span>SIGN IN WITH GOOGLE (OWNER)</span>
                  </button>
                </>
              )}
            </form>
          ) : (
            <form onSubmit={handleVerify2fa} className="mt-6 space-y-5">
              <div className="border border-[#D4AF37]/40 bg-[#141414] p-4 text-xs">
                <div className="text-[10px] tracking-[0.18em] text-[#D4AF37] uppercase">
                  2FA Verification Challenge Issued
                </div>
                <p className="mt-1.5 leading-relaxed text-[#A39E93]">
                  {usesEnv2faCode
                    ? 'Enter your configured 6-digit executive 2FA security code to establish a CSRF-bound session.'
                    : preview2faCode
                      ? 'Enter the 6-digit verification code below to establish a CSRF-bound session.'
                      : 'Enter the ephemeral 6-digit verification code written to the server logs to establish a CSRF-bound session.'}
                </p>
                {preview2faCode && (
                  <div className="mt-3 flex items-center justify-between border-t border-[#8C734B]/20 pt-3">
                    <span className="text-[10px] tracking-[0.14em] text-[#8C734B] uppercase">
                      Vault Security Code (Dev)
                    </span>
                    <span className="font-luxury-mono text-base tracking-[0.3em] text-[#D4AF37]">
                      {preview2faCode}
                    </span>
                  </div>
                )}
              </div>

              <label className="block">
                <span className="text-[10px] tracking-[0.16em] text-[#A39E93] uppercase">
                  6-Digit 2FA Code
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="font-luxury-mono mt-2 w-full border border-[#D4AF37]/60 bg-[#141414] px-4 py-3.5 text-center text-xl tracking-[0.45em] text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                />
              </label>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setAuthStep('credentials');
                    setAuthError(null);
                  }}
                  className="border border-[#8C734B]/40 px-4 py-3 text-xs tracking-[0.14em] text-[#A39E93] hover:text-[#F5EFE6]"
                >
                  BACK
                </button>
                <button
                  type="submit"
                  disabled={authBusy || codeInput.length !== 6}
                  className="flex-1 bg-[#D4AF37] py-3.5 text-xs font-medium tracking-[0.2em] text-[#0E0E0E] uppercase hover:bg-[#e1be4c] disabled:opacity-50"
                >
                  {authBusy ? 'ESTABLISHING SESSION...' : 'ENTER EXECUTIVE CONSOLE'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  // 2. AUTHENTICATED EXECUTIVE COMMAND CENTER
  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Executive Overview', icon: <LayoutDashboard className="h-4 w-4" strokeWidth={1.25} /> },
    { id: 'catalog', label: 'Atelier & Catalog', icon: <Sparkles className="h-4 w-4" strokeWidth={1.25} /> },
    { id: 'orders', label: 'White-Glove Orders', icon: <Package className="h-4 w-4" strokeWidth={1.25} /> },
    { id: 'clients', label: 'Aura Privé CRM', icon: <Users className="h-4 w-4" strokeWidth={1.25} /> },
    { id: 'appointments', label: 'Private Salon Calendar', icon: <Calendar className="h-4 w-4" strokeWidth={1.25} /> },
    { id: 'cms', label: 'Homepage CMS', icon: <FileText className="h-4 w-4" strokeWidth={1.25} /> },
    { id: 'security', label: 'Security Audit Log', icon: <ShieldCheck className="h-4 w-4" strokeWidth={1.25} /> },
  ];

  return (
    <div className="flex min-h-screen bg-[#0E0E0E] text-[#F5EFE6]">
      {/* Automatic Inactivity Lock Overlay */}
      {isLocked && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0E0E0E]/92 backdrop-blur-lg p-6">
          <div className="w-full max-w-md border border-[#D4AF37]/50 bg-[#1A1A1A] p-8 text-center shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center border border-[#D4AF37] text-[#D4AF37]">
              <Lock className="h-5 w-5" strokeWidth={1.25} />
            </div>
            <h2 className="font-editorial mt-5 text-3xl tracking-[0.14em] uppercase">
              CONSOLE LOCKED
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#A39E93]">
              Executive session suspended for VIP client privacy protection ({session.email}).
            </p>
            <div className="mt-7 flex gap-3">
              <button
                type="button"
                onClick={() => setSession(null)}
                className="flex-1 border border-[#8C734B]/40 py-3 text-[11px] tracking-[0.16em] text-[#A39E93] uppercase hover:text-[#F5EFE6]"
              >
                Sign Out
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsLocked(false);
                  resetInactivityTimer();
                }}
                className="flex-1 bg-[#D4AF37] py-3 text-[11px] font-medium tracking-[0.16em] text-[#0E0E0E] uppercase hover:bg-[#e1be4c]"
              >
                Resume Session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Left Sidebar (260px) */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[#8C734B]/20 bg-[#121212] lg:flex">
        <div className="border-b border-[#8C734B]/20 px-6 py-6">
          <Link href="/" className="block">
            <div className="font-editorial text-2xl tracking-[0.24em] text-[#D4AF37]">AURA</div>
            <div className="mt-1 text-[9px] tracking-[0.28em] text-[#8C734B] uppercase">
              EXECUTIVE COMMAND
            </div>
          </Link>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex w-full items-center gap-3 px-4 py-3 text-left text-xs tracking-[0.1em] transition-colors ${
                activeTab === item.id
                  ? 'border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37]'
                  : 'border border-transparent text-[#A39E93] hover:bg-[#1A1A1A] hover:text-[#F5EFE6]'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="border-t border-[#8C734B]/20 p-4 space-y-3">
          <div className="bg-[#1A1A1A] p-3 text-[11px]">
            <div className="text-[9px] tracking-[0.18em] text-[#8C734B] uppercase">
              Active Executive
            </div>
            <div className="mt-1 truncate text-[#F5EFE6]">{session.email}</div>
            <div className="mt-1 text-[10px] tracking-[0.14em] text-[#D4AF37] uppercase">
              {ROLE_OPTIONS.find((r) => r.id === session.role)?.label}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setIsLocked(true)}
              className="flex flex-1 items-center justify-center gap-1.5 border border-[#2A2A2A] bg-[#1A1A1A] py-2 text-[10px] tracking-[0.14em] text-[#A39E93] hover:border-[#D4AF37]/50 hover:text-[#D4AF37]"
            >
              <Lock className="h-3 w-3" strokeWidth={1.25} />
              <span>LOCK</span>
            </button>
            <button
              type="button"
              onClick={() => setSession(null)}
              className="flex flex-1 items-center justify-center gap-1.5 border border-[#2A2A2A] bg-[#1A1A1A] py-2 text-[10px] tracking-[0.14em] text-[#A39E93] hover:border-red-500/50 hover:text-red-300"
            >
              <LogOut className="h-3 w-3" strokeWidth={1.25} />
              <span>EXIT</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-4 border-b border-[#8C734B]/20 bg-[#0E0E0E]/90 px-6 py-4 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="flex items-center gap-1.5 text-[11px] tracking-[0.14em] text-[#A39E93] hover:text-[#D4AF37]"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.25} />
              <span className="hidden sm:inline">LIVE STOREFRONT</span>
            </Link>
            <span className="text-[#8C734B]/40">/</span>
            <h1 className="font-editorial text-xl tracking-[0.12em] uppercase sm:text-2xl">
              {navItems.find((n) => n.id === activeTab)?.label}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Live RBAC Role Switcher (Super Admin only) */}
            {session.baseRole === 'super_admin' && (
              <label className="flex items-center gap-2 text-xs">
                <span className="hidden text-[10px] tracking-[0.14em] text-[#8C734B] uppercase md:inline">
                  RBAC Scope
                </span>
                <select
                  value={session.role}
                  onChange={(e) => handleSwitchRole(e.target.value as AdminRole)}
                  className="border border-[#D4AF37]/45 bg-[#1A1A1A] px-3 py-1.5 text-xs text-[#D4AF37] focus:border-[#D4AF37] focus:outline-none"
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r.id} value={r.id} className="bg-[#1A1A1A] text-[#F5EFE6]">
                      {r.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <button
              type="button"
              onClick={() => loadDashboard()}
              className="flex items-center gap-1.5 border border-[#2A2A2A] bg-[#1A1A1A] px-3 py-1.5 text-[11px] tracking-[0.12em] text-[#A39E93] hover:border-[#D4AF37]/60 hover:text-[#F5EFE6]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingDash ? 'animate-spin text-[#D4AF37]' : ''}`}
                strokeWidth={1.25}
              />
              <span className="hidden sm:inline">SYNC</span>
            </button>
          </div>
        </header>

        {/* Mobile Tab Strip */}
        <div className="flex gap-1 overflow-x-auto border-b border-[#8C734B]/20 bg-[#121212] px-4 py-2 lg:hidden">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`whitespace-nowrap px-3 py-2 text-[10px] tracking-[0.14em] uppercase ${
                activeTab === item.id
                  ? 'bg-[#D4AF37] text-[#0E0E0E] font-medium'
                  : 'text-[#A39E93]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Notification Banner */}
        {banner && (
          <div
            className={`mx-6 mt-5 flex items-center justify-between border px-4 py-3 text-xs lg:mx-8 ${
              banner.type === 'ok'
                ? 'border-[#D4AF37]/50 bg-[#D4AF37]/10 text-[#F5EFE6]'
                : 'border-red-500/50 bg-red-950/35 text-red-200'
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="ml-4 text-[10px] tracking-[0.14em] uppercase opacity-75 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Tab Workspace Content */}
        <main className="flex-1 p-6 lg:p-8">
          {/* 1. EXECUTIVE OVERVIEW */}
          {activeTab === 'overview' && data && (
            <div className="space-y-8">
              {/* KPI Grid */}
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
                <div className="border border-[#2A2A2A] bg-[#1A1A1A] p-6">
                  <div className="text-[10px] tracking-[0.18em] text-[#8C734B] uppercase">
                    Total Revenue
                  </div>
                  <div className="font-luxury-mono mt-3 text-3xl text-[#D4AF37]">
                    {formatUsd(data.kpis.totalRevenue)}
                  </div>
                  <div className="mt-2 text-[11px] text-[#A39E93]">
                    {data.kpis.totalOrders} verified bespoke acquisitions
                  </div>
                </div>

                <div className="border border-[#2A2A2A] bg-[#1A1A1A] p-6">
                  <div className="text-[10px] tracking-[0.18em] text-[#8C734B] uppercase">
                    Average Order Value (AOV)
                  </div>
                  <div className="font-luxury-mono mt-3 text-3xl text-[#F5EFE6]">
                    {formatUsd(data.kpis.aov)}
                  </div>
                  <div className="mt-2 text-[11px] text-[#A39E93]">
                    High-jewelry & couture composite
                  </div>
                </div>

                <div className="border border-[#2A2A2A] bg-[#1A1A1A] p-6">
                  <div className="text-[10px] tracking-[0.18em] text-[#8C734B] uppercase">
                    Active VIP Clients
                  </div>
                  <div className="font-luxury-mono mt-3 text-3xl text-[#F5EFE6]">
                    {data.kpis.activeVipClients}
                  </div>
                  <div className="mt-2 text-[11px] text-[#A39E93]">
                    Maison Noir & Privé Gold tiers
                  </div>
                </div>

                <div className="border border-[#2A2A2A] bg-[#1A1A1A] p-6">
                  <div className="text-[10px] tracking-[0.18em] text-[#8C734B] uppercase">
                    Pending Salon Appointments
                  </div>
                  <div className="font-luxury-mono mt-3 text-3xl text-[#D4AF37]">
                    {data.kpis.pendingAppointments}
                  </div>
                  <div className="mt-2 text-[11px] text-[#A39E93]">
                    Awaiting stylist confirmation
                  </div>
                </div>
              </div>

              {/* Minimalist Gold-Line Revenue Chart + Recent High-Value Orders */}
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div className="border border-[#2A2A2A] bg-[#1A1A1A] p-6 xl:col-span-7">
                  <div className="flex items-center justify-between border-b border-[#8C734B]/20 pb-4">
                    <div>
                      <div className="text-[10px] tracking-[0.18em] text-[#8C734B] uppercase">
                        MAISON PERFORMANCE
                      </div>
                      <h2 className="font-editorial mt-1 text-2xl tracking-[0.1em]">
                        6-MONTH REVENUE TRAJECTORY
                      </h2>
                    </div>
                    <span className="font-luxury-mono text-xs text-[#D4AF37]">USD</span>
                  </div>

                  {chartModel && (
                    <div className="mt-6">
                      <svg
                        viewBox={`0 0 ${chartModel.width} ${chartModel.height}`}
                        className="h-56 w-full overflow-visible"
                        role="img"
                        aria-label="Gold line revenue chart"
                      >
                        <defs>
                          <linearGradient id="auraGoldArea" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#D4AF37" stopOpacity="0.28" />
                            <stop offset="100%" stopColor="#D4AF37" stopOpacity="0.0" />
                          </linearGradient>
                        </defs>
                        {[0.25, 0.5, 0.75].map((ratio) => {
                          const y = chartModel.padY + ratio * (chartModel.height - chartModel.padY * 2);
                          return (
                            <line
                              key={ratio}
                              x1={40}
                              y1={y}
                              x2={chartModel.width - 40}
                              y2={y}
                              stroke="#8C734B"
                              strokeOpacity="0.18"
                              strokeDasharray="3 4"
                            />
                          );
                        })}
                        <path d={chartModel.areaPath} fill="url(#auraGoldArea)" />
                        <path
                          d={chartModel.linePath}
                          fill="none"
                          stroke="#D4AF37"
                          strokeWidth="2.2"
                        />
                        {chartModel.points.map((pt) => (
                          <g key={pt.month}>
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r="4"
                              fill="#0E0E0E"
                              stroke="#D4AF37"
                              strokeWidth="2"
                            />
                            <text
                              x={pt.x}
                              y={pt.y - 12}
                              textAnchor="middle"
                              fill="#F5EFE6"
                              fontSize="10"
                              className="font-luxury-mono"
                            >
                              ${Math.round(pt.value / 1000)}k
                            </text>
                            <text
                              x={pt.x}
                              y={chartModel.height - 4}
                              textAnchor="middle"
                              fill="#A39E93"
                              fontSize="10"
                            >
                              {pt.month}
                            </text>
                          </g>
                        ))}
                      </svg>
                    </div>
                  )}
                </div>

                {/* Recent High-Value Orders */}
                <div className="border border-[#2A2A2A] bg-[#1A1A1A] p-6 xl:col-span-5">
                  <div className="flex items-center justify-between border-b border-[#8C734B]/20 pb-4">
                    <div>
                      <div className="text-[10px] tracking-[0.18em] text-[#8C734B] uppercase">
                        HIGH-VALUE LEDGER
                      </div>
                      <h2 className="font-editorial mt-1 text-2xl tracking-[0.1em]">
                        RECENT ACQUISITIONS
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('orders')}
                      className="text-[10px] tracking-[0.16em] text-[#D4AF37] uppercase hover:underline"
                    >
                      MANAGE ALL →
                    </button>
                  </div>

                  <div className="mt-4 divide-y divide-[#8C734B]/15">
                    {data.orders.slice(0, 5).map((ord) => (
                      <div key={ord.id} className="flex items-center justify-between py-3.5 text-xs">
                        <div className="min-w-0 pr-3">
                          <div className="flex items-center gap-2">
                            <span className="font-luxury-mono text-[#D4AF37]">
                              {ord.orderNumber}
                            </span>
                            <span className="text-[#8C734B]">·</span>
                            <span className="truncate text-[#F5EFE6]">{ord.clientName}</span>
                          </div>
                          <div className="mt-1 text-[11px] text-[#A39E93]">
                            {ord.status} · {ord.insuredCourier}
                          </div>
                        </div>
                        <div className="font-luxury-mono shrink-0 text-sm text-[#F5EFE6]">
                          {formatUsd(ord.totalAmount)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. ATELIER & PRODUCT CATALOG MANAGER */}
          {activeTab === 'catalog' && data && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-[#A39E93]">
                    Every registered piece receives a unique cryptographic NFC hash and{' '}
                    <span className="font-luxury-mono text-[#D4AF37]">AURA-CERT-XXXX</span>{' '}
                    authenticity certificate reflected immediately on the live storefront.
                  </p>
                </div>
                {perms.has('manage_products') ? (
                  <button
                    type="button"
                    onClick={() => setShowCreateForm((v) => !v)}
                    className="flex items-center gap-2 bg-[#D4AF37] px-5 py-2.5 text-[11px] font-medium tracking-[0.16em] text-[#0E0E0E] uppercase hover:bg-[#e1be4c]"
                  >
                    <Plus className="h-4 w-4" strokeWidth={1.5} />
                    <span>{showCreateForm ? 'Close Creation Form' : 'Register New Piece'}</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2 border border-[#8C734B]/40 bg-[#1A1A1A] px-4 py-2 text-[11px] text-[#A39E93]">
                    <ShieldAlert className="h-3.5 w-3.5 text-[#D4AF37]" strokeWidth={1.25} />
                    <span>Read-only catalog scope for {ROLE_OPTIONS.find((r) => r.id === session.role)?.label}</span>
                  </div>
                )}
              </div>

              {showCreateForm && perms.has('manage_products') && (
                <form
                  onSubmit={handleCreateProduct}
                  className="border border-[#D4AF37]/40 bg-[#1A1A1A] p-6 space-y-5"
                >
                  <div className="border-b border-[#8C734B]/20 pb-3 font-editorial text-2xl tracking-[0.1em]">
                    NEW ATELIER CREATION
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <label className="block">
                      <span className="text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                        Piece Title
                      </span>
                      <input
                        type="text"
                        required
                        value={newProd.name}
                        onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
                        placeholder="Bracelet Lumière Vendôme"
                        className="mt-1.5 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                        Maison
                      </span>
                      <input
                        type="text"
                        required
                        value={newProd.maison}
                        onChange={(e) => setNewProd({ ...newProd, maison: e.target.value })}
                        className="mt-1.5 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                        Category
                      </span>
                      <select
                        value={newProd.category}
                        onChange={(e) => setNewProd({ ...newProd, category: e.target.value })}
                        className="mt-1.5 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                      >
                        <option value="HIGH JEWELRY">HIGH JEWELRY</option>
                        <option value="HAUTE COUTURE">HAUTE COUTURE</option>
                        <option value="LEATHER GOODS">LEATHER GOODS</option>
                        <option value="HOROLOGY">HOROLOGY</option>
                        <option value="AURA ARCHIVE">AURA ARCHIVE</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                    <label className="block">
                      <span className="text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                        Collection
                      </span>
                      <select
                        value={newProd.collection}
                        onChange={(e) => setNewProd({ ...newProd, collection: e.target.value })}
                        className="mt-1.5 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6]"
                      >
                        {COLLECTION_OPTIONS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                        Price (USD)
                      </span>
                      <input
                        type="number"
                        min={500}
                        required
                        value={newProd.price}
                        onChange={(e) => setNewProd({ ...newProd, price: Number(e.target.value) })}
                        className="font-luxury-mono mt-1.5 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                        Limited Stock
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={500}
                        required
                        value={newProd.stock}
                        onChange={(e) => setNewProd({ ...newProd, stock: Number(e.target.value) })}
                        className="font-luxury-mono mt-1.5 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                        Editorial Badge
                      </span>
                      <select
                        value={newProd.badge}
                        onChange={(e) =>
                          setNewProd({
                            ...newProd,
                            badge: e.target.value as 'NEW SEASON' | 'ARCHIVE' | '',
                          })
                        }
                        className="mt-1.5 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6]"
                      >
                        <option value="NEW SEASON">NEW SEASON</option>
                        <option value="ARCHIVE">ARCHIVE</option>
                        <option value="">None</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <label className="block">
                      <span className="text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                        Precious Material
                      </span>
                      <input
                        type="text"
                        required
                        value={newProd.material}
                        onChange={(e) => setNewProd({ ...newProd, material: e.target.value })}
                        className="mt-1.5 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                        Master Artisan
                      </span>
                      <input
                        type="text"
                        required
                        value={newProd.artisanName}
                        onChange={(e) => setNewProd({ ...newProd, artisanName: e.target.value })}
                        className="mt-1.5 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                        Atelier Photography Preset
                      </span>
                      <select
                        value={newProd.imageUrl}
                        onChange={(e) => setNewProd({ ...newProd, imageUrl: e.target.value })}
                        className="mt-1.5 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6]"
                      >
                        {IMAGE_PRESETS.map((img) => (
                          <option key={img.url} value={img.url}>
                            {img.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block">
                    <span className="text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                      Editorial Description
                    </span>
                    <textarea
                      rows={2}
                      required
                      value={newProd.description}
                      onChange={(e) => setNewProd({ ...newProd, description: e.target.value })}
                      className="mt-1.5 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6]"
                    />
                  </label>

                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setShowCreateForm(false)}
                      className="border border-[#8C734B]/40 px-5 py-2.5 text-xs tracking-[0.14em] text-[#A39E93]"
                    >
                      CANCEL
                    </button>
                    <button
                      type="submit"
                      className="bg-[#D4AF37] px-6 py-2.5 text-xs font-medium tracking-[0.16em] text-[#0E0E0E] uppercase hover:bg-[#e1be4c]"
                    >
                      MINT CERTIFICATE & PUBLISH PIECE
                    </button>
                  </div>
                </form>
              )}

              {/* Catalog Table */}
              <div className="overflow-x-auto border border-[#2A2A2A] bg-[#1A1A1A]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#8C734B]/20 bg-[#141414] text-[10px] tracking-[0.16em] text-[#8C734B] uppercase">
                    <tr>
                      <th className="px-5 py-3.5">Piece & Maison</th>
                      <th className="px-5 py-3.5">Certificate ID</th>
                      <th className="px-5 py-3.5">Badge</th>
                      <th className="px-5 py-3.5 text-right">Stock</th>
                      <th className="px-5 py-3.5 text-right">Price</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#8C734B]/15">
                    {data.products.map((p) => {
                      const isEditing = editingProductId === p.id;
                      return (
                        <tr key={p.id} className="hover:bg-[#202020]/60">
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3.5">
                              <div className="relative h-12 w-12 shrink-0 overflow-hidden border border-[#2A2A2A] bg-[#121212]">
                                <Image
                                  src={p.imageUrl}
                                  alt={p.name}
                                  fill
                                  sizes="48px"
                                  referrerPolicy="no-referrer"
                                  className="object-cover"
                                />
                              </div>
                              <div>
                                <div className="font-editorial text-base text-[#F5EFE6]">
                                  {p.name}
                                </div>
                                <div className="text-[11px] text-[#A39E93]">
                                  {p.maison} · {p.category}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <Link
                              href={`/verify?cert=${encodeURIComponent(p.certificateId)}`}
                              className="font-luxury-mono text-[11px] text-[#D4AF37] hover:underline"
                            >
                              {p.certificateId}
                            </Link>
                          </td>
                          <td className="px-5 py-4">
                            {isEditing ? (
                              <select
                                value={editDraft.badge}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, badge: e.target.value })
                                }
                                className="border border-[#D4AF37]/50 bg-[#141414] px-2 py-1 text-xs"
                              >
                                <option value="NEW SEASON">NEW SEASON</option>
                                <option value="ARCHIVE">ARCHIVE</option>
                                <option value="">None</option>
                              </select>
                            ) : (
                              <span className="text-[11px] tracking-[0.12em] text-[#A39E93]">
                                {p.badge || 'Standard'}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-4 text-right font-luxury-mono">
                            {isEditing ? (
                              <input
                                type="number"
                                min={0}
                                value={editDraft.stock}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, stock: Number(e.target.value) })
                                }
                                className="w-16 border border-[#D4AF37]/50 bg-[#141414] px-2 py-1 text-right text-xs"
                              />
                            ) : (
                              p.stock
                            )}
                          </td>
                          <td className="px-5 py-4 text-right font-luxury-mono text-[#D4AF37]">
                            {isEditing ? (
                              <input
                                type="number"
                                min={500}
                                value={editDraft.price}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, price: Number(e.target.value) })
                                }
                                className="w-28 border border-[#D4AF37]/50 bg-[#141414] px-2 py-1 text-right text-xs text-[#F5EFE6]"
                              />
                            ) : (
                              formatUsd(p.price)
                            )}
                          </td>
                          <td className="px-5 py-4 text-right">
                            {perms.has('manage_products') ? (
                              <div className="inline-flex items-center gap-2">
                                {isEditing ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleSaveProductEdit(p.id)}
                                      className="bg-[#D4AF37] px-2.5 py-1 text-[10px] font-medium text-[#0E0E0E]"
                                    >
                                      SAVE
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingProductId(null)}
                                      className="border border-[#8C734B]/40 px-2.5 py-1 text-[10px] text-[#A39E93]"
                                    >
                                      CANCEL
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingProductId(p.id);
                                        setEditDraft({
                                          price: p.price,
                                          stock: p.stock,
                                          badge: p.badge || '',
                                        });
                                      }}
                                      className="p-1.5 text-[#A39E93] hover:text-[#D4AF37]"
                                      aria-label={`Edit ${p.name}`}
                                    >
                                      <Edit3 className="h-3.5 w-3.5" strokeWidth={1.25} />
                                    </button>
                                    {perms.has('delete_products') && (
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteProduct(p.id, p.name)}
                                        className="p-1.5 text-[#A39E93] hover:text-red-400"
                                        aria-label={`Delete ${p.name}`}
                                      >
                                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.25} />
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            ) : (
                              <span className="text-[10px] text-[#8C734B]">Locked</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. WHITE-GLOVE ORDER & BESPOKE PRODUCTION TRACKER */}
          {activeTab === 'orders' && data && (
            <div className="space-y-5">
              {data.orders.map((ord) => {
                const unmasked = unmaskedOrders[ord.id];
                const canUnmask = perms.has('unmask_logistics');
                return (
                  <div
                    key={ord.id}
                    className="border border-[#2A2A2A] bg-[#1A1A1A] p-6"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#8C734B]/20 pb-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="font-luxury-mono text-sm text-[#D4AF37]">
                            {ord.orderNumber}
                          </span>
                          <span className="text-[#8C734B]">·</span>
                          <span className="font-editorial text-xl text-[#F5EFE6]">
                            {ord.clientName}
                          </span>
                          <span className="text-xs text-[#A39E93]">({ord.clientEmail})</span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-4 text-[11px] text-[#A39E93]">
                          <span>
                            Phone:{' '}
                            <strong className="font-luxury-mono text-[#F5EFE6]">
                              {unmasked ? unmasked.clientPhone : ord.clientPhone}
                            </strong>
                          </span>
                          <span>
                            Address:{' '}
                            <strong className="text-[#F5EFE6]">
                              {unmasked ? unmasked.deliveryAddress : ord.deliveryAddress}
                            </strong>
                          </span>
                          <span>
                            Ref:{' '}
                            <strong className="font-luxury-mono text-[#F5EFE6]">
                              {unmasked ? unmasked.paymentReference : ord.paymentReference}
                            </strong>
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <div className="font-luxury-mono text-lg text-[#D4AF37]">
                          {formatUsd(ord.totalAmount)}
                        </div>
                        {canUnmask && !unmasked && (
                          <button
                            type="button"
                            onClick={() => handleUnmask('order', ord.id)}
                            className="flex items-center gap-1.5 border border-[#D4AF37]/50 px-3 py-1.5 text-[10px] tracking-[0.14em] text-[#D4AF37] uppercase hover:bg-[#D4AF37] hover:text-[#0E0E0E]"
                          >
                            <Eye className="h-3.5 w-3.5" strokeWidth={1.25} />
                            <span>Reveal PII (Audited)</span>
                          </button>
                        )}
                        {unmasked && (
                          <button
                            type="button"
                            onClick={() =>
                              setUnmaskedOrders((prev) => {
                                const copy = { ...prev };
                                delete copy[ord.id];
                                return copy;
                              })
                            }
                            className="flex items-center gap-1.5 border border-[#8C734B]/40 px-3 py-1.5 text-[10px] tracking-[0.14em] text-[#A39E93] uppercase"
                          >
                            <EyeOff className="h-3.5 w-3.5" strokeWidth={1.25} />
                            <span>Mask PII</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12">
                      <div className="space-y-2 lg:col-span-5">
                        <div className="text-[10px] tracking-[0.16em] text-[#8C734B] uppercase">
                          Acquired Pieces
                        </div>
                        {ord.items.map((item, idx) => (
                          <div key={idx} className="text-xs text-[#F5EFE6]">
                            {item.quantity}× {item.name}{' '}
                            <span className="font-luxury-mono text-[10px] text-[#8C734B]">
                              ({item.certificateId})
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="space-y-1.5 text-xs lg:col-span-4">
                        <div className="text-[10px] tracking-[0.16em] text-[#8C734B] uppercase">
                          Gift Presentation & Courier
                        </div>
                        <div className="text-[#F5EFE6]">
                          {ord.packagingOption} · {ord.insuredCourier}
                        </div>
                        <div className="text-[#A39E93] italic">
                          Wax-Seal Note: {ord.waxSealNote ? `"${ord.waxSealNote}"` : 'None specified'}
                        </div>
                      </div>

                      <div className="lg:col-span-3">
                        <label className="block">
                          <span className="text-[10px] tracking-[0.16em] text-[#8C734B] uppercase">
                            Bespoke Production Stage
                          </span>
                          <select
                            disabled={!perms.has('manage_orders')}
                            value={ord.status}
                            onChange={(e) => handleOrderStageChange(ord.id, e.target.value)}
                            className="mt-2 w-full border border-[#D4AF37]/50 bg-[#141414] px-3 py-2 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none disabled:opacity-50"
                          >
                            {ORDER_STAGES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 4. AURA PRIVÉ VIP CLIENT CRM */}
          {activeTab === 'clients' && data && (
            <div className="space-y-4">
              {!perms.has('view_clients') ? (
                <div className="border border-[#8C734B]/30 bg-[#1A1A1A] p-8 text-center text-xs text-[#A39E93]">
                  VIP Client CRM is restricted for the {ROLE_OPTIONS.find((r) => r.id === session.role)?.label} role.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {data.clients.map((client) => {
                    const revealed = unmaskedClients[client.id];
                    return (
                      <div
                        key={client.id}
                        className="border border-[#2A2A2A] bg-[#1A1A1A] p-6"
                      >
                        <div className="flex items-start justify-between gap-3 border-b border-[#8C734B]/20 pb-4">
                          <div>
                            <div className="text-[10px] tracking-[0.2em] text-[#D4AF37] uppercase">
                              {client.vipTier}
                            </div>
                            <h3 className="font-editorial mt-1 text-2xl text-[#F5EFE6]">
                              {client.displayName}
                            </h3>
                            <div className="text-xs text-[#A39E93]">{client.email}</div>
                          </div>
                          <div className="text-right">
                            <div className="text-[10px] tracking-[0.14em] text-[#8C734B] uppercase">
                              Lifetime Spend
                            </div>
                            <div className="font-luxury-mono mt-1 text-lg text-[#D4AF37]">
                              {formatUsd(client.totalSpend)}
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 space-y-2 text-xs text-[#A39E93]">
                          <div className="flex justify-between">
                            <span>Assigned Stylist</span>
                            <span className="text-[#F5EFE6]">{client.assignedStylist}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Direct Phone</span>
                            <span className="font-luxury-mono text-[#F5EFE6]">
                              {revealed ? revealed.phone : client.phone}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="shrink-0">Residence</span>
                            <span className="text-right text-[#F5EFE6]">
                              {revealed ? revealed.address : client.address}
                            </span>
                          </div>
                        </div>

                        <div className="mt-4 border-t border-[#8C734B]/15 pt-3 text-xs leading-relaxed text-[#A39E93]">
                          <span className="text-[10px] tracking-[0.14em] text-[#8C734B] uppercase">
                            Private Stylist Dossier:{' '}
                          </span>
                          {client.privateNotes}
                        </div>

                        {perms.has('unmask_pii') && (
                          <div className="mt-4 flex justify-end">
                            {!revealed ? (
                              <button
                                type="button"
                                onClick={() => handleUnmask('client', client.id)}
                                className="flex items-center gap-1.5 border border-[#D4AF37]/50 px-3 py-1.5 text-[10px] tracking-[0.14em] text-[#D4AF37] uppercase hover:bg-[#D4AF37] hover:text-[#0E0E0E]"
                              >
                                <Eye className="h-3.5 w-3.5" strokeWidth={1.25} />
                                <span>Reveal Protected VIP PII</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setUnmaskedClients((prev) => {
                                    const copy = { ...prev };
                                    delete copy[client.id];
                                    return copy;
                                  })
                                }
                                className="flex items-center gap-1.5 border border-[#8C734B]/40 px-3 py-1.5 text-[10px] tracking-[0.14em] text-[#A39E93] uppercase"
                              >
                                <EyeOff className="h-3.5 w-3.5" strokeWidth={1.25} />
                                <span>Re-Mask Details</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 5. PRIVATE SALON & CONCIERGE CALENDAR */}
          {activeTab === 'appointments' && data && (
            <div className="space-y-4">
              {data.appointments.map((appt) => (
                <div
                  key={appt.id}
                  className="flex flex-col justify-between gap-4 border border-[#2A2A2A] bg-[#1A1A1A] p-6 lg:flex-row lg:items-center"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs">
                      <span className="font-luxury-mono text-[#D4AF37]">{appt.referenceCode}</span>
                      <span className="text-[#8C734B]">·</span>
                      <span className="font-medium text-[#F5EFE6]">{appt.salonType}</span>
                      <span className="text-[#8C734B]">·</span>
                      <span className="text-[#A39E93]">{appt.boutiqueLocation}</span>
                    </div>
                    <div className="font-editorial text-2xl text-[#F5EFE6]">
                      {appt.clientName} —{' '}
                      <span className="text-[#D4AF37]">{appt.productName}</span>
                    </div>
                    <div className="text-xs text-[#A39E93]">
                      <span className="font-luxury-mono text-[#F5EFE6]">
                        {appt.preferredDate} · {appt.preferredTime}
                      </span>{' '}
                      · Stylist: {appt.assignedStylist} · Status:{' '}
                      <strong className="text-[#D4AF37]">{appt.status}</strong>
                    </div>
                    {appt.stylingNotes && (
                      <p className="text-xs italic text-[#A39E93]">
                        &ldquo;{appt.stylingNotes}&rdquo;
                      </p>
                    )}
                  </div>

                  {perms.has('manage_appointments') ? (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleAppointmentUpdate(appt.id, 'Approved')}
                        className="flex items-center gap-1.5 bg-[#D4AF37] px-4 py-2 text-[10px] font-medium tracking-[0.16em] text-[#0E0E0E] uppercase hover:bg-[#e1be4c]"
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleAppointmentUpdate(
                            appt.id,
                            'Rescheduled',
                            '2026-12-24',
                            '15:30 CET',
                          )
                        }
                        className="border border-[#8C734B]/50 px-4 py-2 text-[10px] tracking-[0.16em] text-[#F5EFE6] uppercase hover:border-[#D4AF37] hover:text-[#D4AF37]"
                      >
                        Reschedule
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAppointmentUpdate(appt.id, 'Completed')}
                        className="border border-[#2A2A2A] px-4 py-2 text-[10px] tracking-[0.16em] text-[#A39E93] uppercase hover:text-[#F5EFE6]"
                      >
                        Complete
                      </button>
                    </div>
                  ) : (
                    <span className="text-[11px] text-[#8C734B]">View Only</span>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* 6. HOMEPAGE CMS CONTROLS */}
          {activeTab === 'cms' && (
            <div className="max-w-3xl">
              {!perms.has('manage_cms') ? (
                <div className="border border-[#8C734B]/30 bg-[#1A1A1A] p-8 text-center text-xs text-[#A39E93]">
                  Homepage Editorial CMS publishing is restricted to Super Admin scope.
                </div>
              ) : (
                <form
                  onSubmit={handlePublishCms}
                  className="space-y-5 border border-[#2A2A2A] bg-[#1A1A1A] p-6 sm:p-8"
                >
                  <div className="border-b border-[#8C734B]/20 pb-4">
                    <div className="text-[10px] tracking-[0.18em] text-[#8C734B] uppercase">
                      LIVE EDITORIAL PUBLISHING
                    </div>
                    <h2 className="font-editorial mt-1 text-2xl tracking-[0.1em]">
                      STOREFRONT HERO & SEASONAL EDIT
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block">
                      <span className="text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                        Hero Eyebrow
                      </span>
                      <input
                        type="text"
                        required
                        value={cmsForm.heroEyebrow}
                        onChange={(e) => setCmsForm({ ...cmsForm, heroEyebrow: e.target.value })}
                        className="mt-1.5 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                        Seasonal Edit Title
                      </span>
                      <input
                        type="text"
                        required
                        value={cmsForm.heroSubtitle}
                        onChange={(e) => setCmsForm({ ...cmsForm, heroSubtitle: e.target.value })}
                        className="mt-1.5 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                      />
                    </label>
                  </div>

                  <label className="block">
                    <span className="text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                      Hero Display Headline
                    </span>
                    <input
                      type="text"
                      required
                      value={cmsForm.heroHeadline}
                      onChange={(e) => setCmsForm({ ...cmsForm, heroHeadline: e.target.value })}
                      className="font-editorial mt-1.5 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-3 text-xl tracking-[0.1em] text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                      Editorial Description
                    </span>
                    <textarea
                      rows={3}
                      required
                      value={cmsForm.heroDescription}
                      onChange={(e) =>
                        setCmsForm({ ...cmsForm, heroDescription: e.target.value })
                      }
                      className="mt-1.5 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </label>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block">
                      <span className="text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                        Primary CTA Label
                      </span>
                      <input
                        type="text"
                        required
                        value={cmsForm.heroPrimaryCta}
                        onChange={(e) =>
                          setCmsForm({ ...cmsForm, heroPrimaryCta: e.target.value })
                        }
                        className="mt-1.5 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                        Secondary CTA Label
                      </span>
                      <input
                        type="text"
                        required
                        value={cmsForm.heroSecondaryCta}
                        onChange={(e) =>
                          setCmsForm({ ...cmsForm, heroSecondaryCta: e.target.value })
                        }
                        className="mt-1.5 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6]"
                      />
                    </label>
                  </div>

                  <label className="block">
                    <span className="text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                      Top Announcement Micro-Bar
                    </span>
                    <input
                      type="text"
                      required
                      value={cmsForm.announcementText}
                      onChange={(e) =>
                        setCmsForm({ ...cmsForm, announcementText: e.target.value })
                      }
                      className="mt-1.5 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6]"
                    />
                  </label>

                  <div>
                    <div className="text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                      Active Featured Collections on Carousel
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2.5">
                      {COLLECTION_OPTIONS.map((col) => {
                        const checked = cmsForm.featuredCollections.includes(col);
                        return (
                          <button
                            key={col}
                            type="button"
                            onClick={() => {
                              const next = checked
                                ? cmsForm.featuredCollections.filter((c) => c !== col)
                                : [...cmsForm.featuredCollections, col];
                              if (next.length > 0) {
                                setCmsForm({ ...cmsForm, featuredCollections: next });
                              }
                            }}
                            className={`border px-3.5 py-2 text-xs transition-colors ${
                              checked
                                ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]'
                                : 'border-[#2A2A2A] bg-[#141414] text-[#A39E93]'
                            }`}
                          >
                            {col}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-[#D4AF37] py-3.5 text-xs font-medium tracking-[0.2em] text-[#0E0E0E] uppercase hover:bg-[#e1be4c]"
                  >
                    PUBLISH LIVE TO STOREFRONT
                  </button>
                </form>
              )}
            </div>
          )}

          {/* 7. IMMUTABLE SECURITY AUDIT LOG (/admin/security) */}
          {activeTab === 'security' && data && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border border-[#8C734B]/30 bg-[#1A1A1A] p-5">
                <div className="flex items-center gap-3">
                  <Activity className="h-5 w-5 text-[#D4AF37]" strokeWidth={1.25} />
                  <div>
                    <div className="text-xs font-medium tracking-[0.14em] uppercase">
                      Immutable Security Audit Ledger (Read-Only)
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#A39E93]">
                      Records all 2FA verifications, RBAC transitions, catalog changes, order dispatch updates, and VIP PII unmasking events.
                    </p>
                  </div>
                </div>
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Filter by actor, role, or action..."
                  className="w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none sm:w-64"
                />
              </div>

              <div className="overflow-x-auto border border-[#2A2A2A] bg-[#1A1A1A]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#8C734B]/20 bg-[#141414] text-[10px] tracking-[0.16em] text-[#8C734B] uppercase">
                    <tr>
                      <th className="px-4 py-3">Timestamp</th>
                      <th className="px-4 py-3">Actor & Role</th>
                      <th className="px-4 py-3">Action</th>
                      <th className="px-4 py-3">Details</th>
                      <th className="px-4 py-3">IP / Device</th>
                      <th className="px-4 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#8C734B]/15">
                    {filteredAuditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-[#202020]/50">
                        <td className="font-luxury-mono whitespace-nowrap px-4 py-3 text-[11px] text-[#A39E93]">
                          {formatUtcTimestamp(log.createdAt)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-[#F5EFE6]">{log.actorEmail}</div>
                          <div className="text-[10px] tracking-[0.12em] text-[#8C734B] uppercase">
                            {log.actorRole}
                          </div>
                        </td>
                        <td className="font-luxury-mono whitespace-nowrap px-4 py-3 text-[11px] text-[#D4AF37]">
                          {log.action}
                        </td>
                        <td className="max-w-md px-4 py-3 text-[#A39E93]">{log.details}</td>
                        <td className="font-luxury-mono whitespace-nowrap px-4 py-3 text-[11px] text-[#A39E93]">
                          {log.ipDeviceTag}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span
                            className={`font-luxury-mono text-[10px] tracking-[0.12em] ${
                              log.status === 'DENIED'
                                ? 'text-red-400'
                                : log.status === 'ELEVATED'
                                  ? 'text-amber-300'
                                  : 'text-emerald-400'
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
