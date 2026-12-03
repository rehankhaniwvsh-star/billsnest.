import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';

/**
 * Self-contained Vercel Serverless Function for Navobill Billing, Razorpay Checkout,
 * Webhooks, Plans, and Auth routes.
 *
 * Intentionally uses ONLY Node built-ins (`crypto`, `fetch`) with ZERO relative imports
 * and ZERO Express middleware so Vercel's Node ESM runtime ("type": "module") can never
 * fail with ERR_MODULE_NOT_FOUND or body-stream hangs.
 */

type SubscriptionPlanId = 'free' | 'pro' | 'business';
type BillingCycle = 'monthly' | 'annual';
type PlanCurrency = 'INR' | 'USD';
type PaymentMode = 'subscription' | 'one_time';

interface VercelLikeRequest extends IncomingMessage {
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface VercelLikeResponse extends ServerResponse {
  status?: (code: number) => VercelLikeResponse;
  json?: (payload: unknown) => void;
}

interface PlanRecord {
  id: SubscriptionPlanId;
  name: string;
  audience: string;
  badge?: string;
  ctaLabel: string;
  monthlyPriceInr: number;
  yearlyPriceInr: number;
  monthlyPriceUsd: number;
  yearlyPriceUsd: number;
  trialDays: number;
  active: boolean;
  sortOrder: number;
  limits: {
    maxInvoicesPerMonth: number;
    maxSavedClientsAndItems: number;
    cloudHistoryDays: number;
    maxBusinesses: number;
    maxTeamUsers: number;
    templateAccess: 'basic_3' | 'all' | 'all_custom_branding';
  };
  features: {
    watermark: boolean;
    watermarkText: string;
    logo: boolean;
    signature: boolean;
    customColors: boolean;
    customBranding: boolean;
    gstInvoice: 'basic' | 'full';
    upiQr: boolean;
    paymentLinks: boolean;
    recurringInvoices: 'none' | 'basic' | 'advanced';
    reminders: 'none' | 'basic' | 'advanced';
    whatsappEmailSharing: 'manual' | 'one_click';
    reportsAndExport: 'none' | 'basic_csv' | 'full_csv_excel';
    support: 'faq_community' | 'email' | 'priority';
  };
  highlights: string[];
  updatedAt: string;
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  isOwnerAdmin: boolean;
}

interface WarmUserState {
  planId: SubscriptionPlanId;
  subscriptionStatus: 'active' | 'trialing';
  billingCycle: BillingCycle;
  paymentMode: PaymentMode;
  currentPeriodEnd?: string;
  trialUsed: boolean;
  trialEndsAt?: string;
  receipts: Record<string, unknown>[];
}

const OWNER_ADMIN_EMAIL = 'uzafa.shop@gmail.com';
const GST_RATE = 18;
const PRICES_INCLUSIVE_OF_GST = true;
const USD_TO_INR_RATE = 84;
const SELLER_NAME = 'Navobill';
const SELLER_EMAIL = 'invobills@gmail.com';
const SELLER_LOCATION = 'Hyderabad, Telangana, India';
const RECEIPT_PREFIX = 'INVB-RCPT';

const DEFAULT_PLAN_RECORDS: PlanRecord[] = [
  {
    id: 'free',
    name: 'Free',
    audience: 'For solo freelancers & occasional bills',
    ctaLabel: 'Start Free',
    monthlyPriceInr: 0,
    yearlyPriceInr: 0,
    monthlyPriceUsd: 0,
    yearlyPriceUsd: 0,
    trialDays: 0,
    active: true,
    sortOrder: 1,
    limits: {
      maxInvoicesPerMonth: 15,
      maxSavedClientsAndItems: 10,
      cloudHistoryDays: 30,
      maxBusinesses: 1,
      maxTeamUsers: 1,
      templateAccess: 'basic_3',
    },
    features: {
      watermark: true,
      watermarkText: 'Made with Navobill',
      logo: true,
      signature: false,
      customColors: false,
      customBranding: false,
      gstInvoice: 'basic',
      upiQr: false,
      paymentLinks: false,
      recurringInvoices: 'none',
      reminders: 'none',
      whatsappEmailSharing: 'manual',
      reportsAndExport: 'none',
      support: 'faq_community',
    },
    highlights: [
      'Up to 15 invoices / month',
      '3 basic templates',
      'Small "Made with Navobill" PDF footer',
      'Logo upload only (no signature or custom colours)',
      'Basic GST invoices (no HSN/SAC codes)',
      'Save up to 10 clients & items · 30-day cloud history',
      'Manual WhatsApp/email sharing · FAQ & community support',
    ],
    updatedAt: '2026-11-29T00:00:00.000Z',
  },
  {
    id: 'pro',
    name: 'Pro',
    audience: 'For active freelancers & independent creators',
    badge: 'Most Popular',
    ctaLabel: 'Upgrade to Pro',
    monthlyPriceInr: 149,
    yearlyPriceInr: 1499,
    monthlyPriceUsd: 2.99,
    yearlyPriceUsd: 29,
    trialDays: 7,
    active: true,
    sortOrder: 2,
    limits: {
      maxInvoicesPerMonth: 50,
      maxSavedClientsAndItems: -1,
      cloudHistoryDays: -1,
      maxBusinesses: 1,
      maxTeamUsers: 1,
      templateAccess: 'all',
    },
    features: {
      watermark: false,
      watermarkText: '',
      logo: true,
      signature: true,
      customColors: true,
      customBranding: false,
      gstInvoice: 'full',
      upiQr: true,
      paymentLinks: true,
      recurringInvoices: 'basic',
      reminders: 'basic',
      whatsappEmailSharing: 'one_click',
      reportsAndExport: 'basic_csv',
      support: 'email',
    },
    highlights: [
      'Up to 50 invoices / month',
      'All invoice templates & no PDF watermark',
      'Full branding (logo, signature, custom colours)',
      'Full GST invoices (CGST/SGST/IGST + HSN/SAC codes)',
      'Scannable UPI QR codes & payment links',
      'Unlimited saved clients, items & cloud history',
      'Basic recurring/reminders · One-click sharing · Basic CSV · Email support',
    ],
    updatedAt: '2026-11-29T00:00:00.000Z',
  },
  {
    id: 'business',
    name: 'Business',
    audience: 'For studios, shops & growing teams',
    badge: 'Unlimited',
    ctaLabel: 'Upgrade to Business',
    monthlyPriceInr: 499,
    yearlyPriceInr: 4999,
    monthlyPriceUsd: 8.99,
    yearlyPriceUsd: 89,
    trialDays: 0,
    active: true,
    sortOrder: 3,
    limits: {
      maxInvoicesPerMonth: -1,
      maxSavedClientsAndItems: -1,
      cloudHistoryDays: -1,
      maxBusinesses: 3,
      maxTeamUsers: 3,
      templateAccess: 'all_custom_branding',
    },
    features: {
      watermark: false,
      watermarkText: '',
      logo: true,
      signature: true,
      customColors: true,
      customBranding: true,
      gstInvoice: 'full',
      upiQr: true,
      paymentLinks: true,
      recurringInvoices: 'advanced',
      reminders: 'advanced',
      whatsappEmailSharing: 'one_click',
      reportsAndExport: 'full_csv_excel',
      support: 'priority',
    },
    highlights: [
      'Unlimited invoices / month',
      'All templates + custom branding & no PDF watermark',
      'Full GST invoices (CGST/SGST/IGST + HSN/SAC codes)',
      'Scannable UPI QR codes & payment links',
      'Up to 3 businesses & up to 3 team users',
      'Advanced recurring invoices & reminders',
      'Full reports & CSV/Excel export · Priority support',
    ],
    updatedAt: '2026-11-29T00:00:00.000Z',
  },
];

// Warm-instance caches (Firestore remains primary persistent source of truth on the client)
let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;
const warmUserBilling = new Map<string, WarmUserState>();
const adminPinTokens = new Map<string, number>();

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function getPlanRecord(planId: SubscriptionPlanId): PlanRecord {
  return DEFAULT_PLAN_RECORDS.find((p) => p.id === planId) || DEFAULT_PLAN_RECORDS[0];
}

function getPlanMajorPrice(
  plan: PlanRecord,
  currency: PlanCurrency,
  cycle: BillingCycle
): number {
  if (currency === 'USD') {
    return cycle === 'annual' ? plan.yearlyPriceUsd : plan.monthlyPriceUsd;
  }
  return cycle === 'annual' ? plan.yearlyPriceInr : plan.monthlyPriceInr;
}

function computePricing(
  planId: 'pro' | 'business',
  billingCycle: BillingCycle,
  currency: PlanCurrency
) {
  const plan = getPlanRecord(planId);
  const baseAmount = getPlanMajorPrice(plan, currency, billingCycle);
  const discountAmount = 0;
  const finalTotal = round2(Math.max(0, baseAmount - discountAmount));
  const taxableAmount = PRICES_INCLUSIVE_OF_GST
    ? round2(finalTotal / (1 + GST_RATE / 100))
    : finalTotal;
  const gstAmount = round2(finalTotal - taxableAmount);

  return {
    plan,
    baseAmount,
    discountAmount,
    taxableAmount,
    gstRate: GST_RATE,
    gstAmount,
    finalTotal,
    appliedCoupon: null,
    appliedLaunchOffer: null,
    discountLabel: null,
  };
}

function buildEntitlements(planId: SubscriptionPlanId, state?: WarmUserState) {
  const plan = getPlanRecord(planId);
  const proPlan = getPlanRecord('pro');
  const trialUsed = Boolean(state?.trialUsed);
  return {
    effectivePlanId: plan.id,
    planName: plan.name,
    subscriptionStatus: state?.subscriptionStatus || 'active',
    billingCycle: state?.billingCycle || 'monthly',
    paymentMode: state?.paymentMode || 'one_time',
    currentPeriodEnd: state?.currentPeriodEnd,
    trialUsed,
    trialEligible: plan.id === 'free' && !trialUsed,
    trialDays: proPlan.trialDays || 7,
    trialEndsAt: state?.trialEndsAt,
    isOverridden: false,
    maxInvoicesPerMonth: plan.limits.maxInvoicesPerMonth,
    invoicesUsedThisMonth: 0,
    usagePercent: 0,
    warning80: false,
    blocked: false,
    limits: { ...plan.limits },
    features: { ...plan.features },
  };
}

function sendJson(res: VercelLikeResponse, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function getHeaderString(req: VercelLikeRequest, name: string): string {
  const val = req.headers[name.toLowerCase()];
  if (Array.isArray(val)) return String(val[0] || '').trim();
  return typeof val === 'string' ? val.trim() : '';
}

function resolveRoutePath(req: VercelLikeRequest): string {
  const queryRoute = req.query?.__route;
  if (typeof queryRoute === 'string' && queryRoute.startsWith('/api/')) {
    return queryRoute.replace(/\/+$/, '');
  }
  if (Array.isArray(queryRoute) && queryRoute[0]?.startsWith('/api/')) {
    return queryRoute[0].replace(/\/+$/, '');
  }

  try {
    const parsed = new URL(req.url || '/', 'http://localhost');
    const qsRoute = parsed.searchParams.get('__route');
    if (qsRoute && qsRoute.startsWith('/api/')) {
      return qsRoute.replace(/\/+$/, '');
    }
    if (parsed.pathname && parsed.pathname !== '/api/index') {
      return parsed.pathname.replace(/\/+$/, '');
    }
  } catch {
    // Fallback to headers
  }

  const originalHeader =
    getHeaderString(req, 'x-vercel-original-url') || getHeaderString(req, 'x-forwarded-uri');
  if (originalHeader && originalHeader.startsWith('/api/')) {
    try {
      const parsedOrig = new URL(originalHeader, 'http://localhost');
      return parsedOrig.pathname.replace(/\/+$/, '');
    } catch {
      return originalHeader.split('?')[0].replace(/\/+$/, '');
    }
  }

  return (req.url || '/').split('?')[0].replace(/\/+$/, '');
}

async function readBodyPayload(
  req: VercelLikeRequest
): Promise<{ body: Record<string, any>; rawBody: Buffer; parseError?: string }> {
  // Case 1: Vercel already parsed req.body
  if (req.body !== undefined && req.body !== null) {
    if (Buffer.isBuffer(req.body)) {
      const rawText = req.body.toString('utf8').trim();
      if (!rawText) return { body: {}, rawBody: req.body };
      try {
        return { body: JSON.parse(rawText), rawBody: req.body };
      } catch {
        return { body: {}, rawBody: req.body, parseError: 'Malformed JSON payload.' };
      }
    }
    if (typeof req.body === 'string') {
      const buf = Buffer.from(req.body, 'utf8');
      if (!req.body.trim()) return { body: {}, rawBody: buf };
      try {
        return { body: JSON.parse(req.body), rawBody: buf };
      } catch {
        return { body: {}, rawBody: buf, parseError: 'Malformed JSON payload.' };
      }
    }
    if (typeof req.body === 'object') {
      const obj = req.body as Record<string, any>;
      return { body: obj, rawBody: Buffer.from(JSON.stringify(obj), 'utf8') };
    }
  }

  // Case 2: Unconsumed stream (local Node server or raw HTTP invocation)
  if (req.readableEnded) {
    return { body: {}, rawBody: Buffer.alloc(0) };
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  const maxBytes = 2 * 1024 * 1024;

  await new Promise<void>((resolve, reject) => {
    req.on('data', (chunk: Buffer | string) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes <= maxBytes) {
        chunks.push(buf);
      }
    });
    req.on('end', () => resolve());
    req.on('error', (err) => reject(err));
  });

  const rawBody = Buffer.concat(chunks);
  const text = rawBody.toString('utf8').trim();
  if (!text) return { body: {}, rawBody };

  try {
    return { body: JSON.parse(text), rawBody };
  } catch {
    return { body: {}, rawBody, parseError: 'Malformed JSON payload.' };
  }
}

function base64UrlDecode(str: string): Buffer {
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64');
}

async function getGoogleFirebaseCerts(): Promise<Record<string, string>> {
  if (cachedCerts && Date.now() < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }

  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase public keys (HTTP ${res.status})`);
  }

  const certs = (await res.json()) as Record<string, string>;
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.min(Number(maxAgeMatch[1]), 3600) : 1800;

  cachedCerts = {
    certs,
    expiresAt: Date.now() + maxAgeSec * 1000,
  };
  return certs;
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseUser | null> {
  try {
    const parts = idToken.split('.');
    if (parts.length !== 3) return null;

    const header = JSON.parse(base64UrlDecode(parts[0]).toString('utf8'));
    const payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf8'));
    if (header.alg !== 'RS256' || !header.kid) return null;

    const projectId = (
      process.env.FIREBASE_PROJECT_ID ||
      process.env.VITE_FIREBASE_PROJECT_ID ||
      'quaint-arcade-9fs6l'
    ).trim();
    const nowSec = Math.floor(Date.now() / 1000);

    if (payload.aud !== projectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
    if (typeof payload.sub !== 'string' || !payload.sub) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec - 30) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;

    const certs = await getGoogleFirebaseCerts();
    const certPem = certs[header.kid];
    if (!certPem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();

    const sigBuf = base64UrlDecode(parts[2]);
    if (!verifier.verify(certPem, sigBuf)) return null;

    const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
    const emailVerified = Boolean(payload.email_verified);
    const name =
      typeof payload.name === 'string' && payload.name.trim()
        ? payload.name.trim()
        : email
        ? email.split('@')[0]
        : 'Navobill User';

    return {
      uid: payload.sub,
      email,
      emailVerified,
      name,
      isOwnerAdmin: email === OWNER_ADMIN_EMAIL && emailVerified,
    };
  } catch {
    return null;
  }
}

async function extractRequestUser(req: VercelLikeRequest): Promise<VerifiedFirebaseUser | null> {
  const customToken = getHeaderString(req, 'x-firebase-auth');
  if (customToken) {
    return verifyFirebaseIdToken(customToken);
  }
  const authHeader = getHeaderString(req, 'authorization');
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) {
      return verifyFirebaseIdToken(token);
    }
  }
  return null;
}

function getRazorpayCredentials(): { keyId: string; keySecret: string } | null {
  const keyId = (process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

async function callRazorpayApi<T = Record<string, any>>(
  endpoint: string,
  payload: Record<string, unknown>,
  creds: { keyId: string; keySecret: string }
): Promise<T> {
  const basicAuth = Buffer.from(`${creds.keyId}:${creds.keySecret}`, 'utf8').toString('base64');
  const response = await fetch(`https://api.razorpay.com/v1${endpoint}`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const text = await response.text();
  let parsed: any = {};
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = {};
  }

  if (!response.ok) {
    const err = new Error(
      parsed?.error?.description ||
        parsed?.error?.reason ||
        `Razorpay API error (HTTP ${response.status})`
    ) as Error & { statusCode?: number };
    err.statusCode = response.status;
    throw err;
  }

  return parsed as T;
}

function verifyHmacSha256Hex(secret: string, payload: string | Buffer, signature: string): boolean {
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(String(signature || '').trim(), 'utf8');
  return expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export default async function handler(req: VercelLikeRequest, res: VercelLikeResponse) {
  try {
    const method = (req.method || 'GET').toUpperCase();
    const routePath = resolveRoutePath(req);

    if (method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    // ------------------------------------------------------------------
    // 1. PUBLIC PLANS CATALOG
    // ------------------------------------------------------------------
    if (method === 'GET' && routePath === '/api/plans') {
      return sendJson(res, 200, {
        success: true,
        plans: DEFAULT_PLAN_RECORDS,
        activeLaunchOffer: null,
        gst: {
          rate: GST_RATE,
          pricesInclusiveOfGst: PRICES_INCLUSIVE_OF_GST,
        },
      });
    }

    // ------------------------------------------------------------------
    // 2. CURRENT USER ENTITLEMENTS & RECEIPTS
    // ------------------------------------------------------------------
    if (method === 'GET' && routePath === '/api/billing/me') {
      const fbUser = await extractRequestUser(req);
      const warmState = fbUser ? warmUserBilling.get(fbUser.uid) : undefined;
      const entitlements = buildEntitlements(warmState?.planId || 'free', warmState);
      return sendJson(res, 200, {
        success: true,
        isGuest: !fbUser,
        entitlements,
        receipts: warmState?.receipts || [],
      });
    }

    // ------------------------------------------------------------------
    // 3. AUTHORIZE PDF EXPORT
    // ------------------------------------------------------------------
    if (method === 'POST' && routePath === '/api/billing/authorize-export') {
      const fbUser = await extractRequestUser(req);
      const warmState = fbUser ? warmUserBilling.get(fbUser.uid) : undefined;
      const entitlements = buildEntitlements(warmState?.planId || 'free', warmState);
      return sendJson(res, 200, {
        success: true,
        allowed: true,
        warning: null,
        entitlements,
      });
    }

    // ------------------------------------------------------------------
    // 4. START 7-DAY FREE PRO TRIAL
    // ------------------------------------------------------------------
    if (method === 'POST' && routePath === '/api/billing/start-trial') {
      const fbUser = await extractRequestUser(req);
      if (!fbUser) {
        return sendJson(res, 401, {
          success: false,
          code: 'AUTH_REQUIRED',
          error: 'Please sign in with Google or email to start your 7-day free Pro trial.',
        });
      }

      const existing = warmUserBilling.get(fbUser.uid);
      if (existing?.trialUsed) {
        return sendJson(res, 400, {
          success: false,
          error: 'Free Pro trial has already been used on this account.',
        });
      }

      const trialDays = getPlanRecord('pro').trialDays || 7;
      const trialEndsAt = new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000).toISOString();
      const nextState: WarmUserState = {
        planId: 'pro',
        subscriptionStatus: 'trialing',
        billingCycle: 'monthly',
        paymentMode: 'one_time',
        currentPeriodEnd: trialEndsAt,
        trialUsed: true,
        trialEndsAt,
        receipts: existing?.receipts || [],
      };
      warmUserBilling.set(fbUser.uid, nextState);
      const entitlements = buildEntitlements('pro', nextState);

      return sendJson(res, 200, {
        success: true,
        message: `Your ${trialDays}-day free Pro trial is now active — no card required!`,
        entitlements,
      });
    }

    // Parse body once for remaining POST/PUT/PATCH endpoints
    const { body, rawBody, parseError } =
      method === 'GET' || method === 'HEAD'
        ? { body: {}, rawBody: Buffer.alloc(0), parseError: undefined }
        : await readBodyPayload(req);

    if (parseError && routePath !== '/api/razorpay-webhook') {
      return sendJson(res, 400, {
        success: false,
        code: 'INVALID_JSON_SYNTAX',
        error: parseError,
      });
    }

    // ------------------------------------------------------------------
    // 5. COUPON & PRICING PREVIEW
    // ------------------------------------------------------------------
    if (method === 'POST' && routePath === '/api/billing/validate-coupon') {
      const planId = body?.planId;
      if (planId !== 'pro' && planId !== 'business') {
        return sendJson(res, 400, {
          success: false,
          error: 'Please choose Pro or Business plan.',
        });
      }

      const couponCode = typeof body?.couponCode === 'string' ? body.couponCode.trim() : '';
      if (couponCode) {
        return sendJson(res, 400, {
          success: false,
          code: 'INVALID_COUPON',
          error: 'Coupon code is invalid or expired.',
        });
      }

      const cleanCycle: BillingCycle = body?.billingCycle === 'annual' ? 'annual' : 'monthly';
      const cleanCurrency: PlanCurrency = body?.currency === 'USD' ? 'USD' : 'INR';
      const pricing = computePricing(planId, cleanCycle, cleanCurrency);

      return sendJson(res, 200, {
        success: true,
        pricing: {
          baseAmount: pricing.baseAmount,
          discountAmount: pricing.discountAmount,
          taxableAmount: pricing.taxableAmount,
          gstRate: pricing.gstRate,
          gstAmount: pricing.gstAmount,
          finalTotal: pricing.finalTotal,
          appliedCoupon: null,
          appliedLaunchOffer: null,
          discountLabel: null,
        },
      });
    }

    // ------------------------------------------------------------------
    // 6. RAZORPAY CREATE CHECKOUT (ONE-TIME ORDER OR AUTO-RENEW SUBSCRIPTION)
    // ------------------------------------------------------------------
    if (method === 'POST' && routePath === '/api/billing/create-checkout') {
      const creds = getRazorpayCredentials();
      if (!creds) {
        const missing = [
          !(process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || '').trim()
            ? 'RAZORPAY_KEY_ID'
            : null,
          !(process.env.RAZORPAY_KEY_SECRET || '').trim() ? 'RAZORPAY_KEY_SECRET' : null,
        ].filter(Boolean);

        return sendJson(res, 503, {
          success: false,
          code: 'RAZORPAY_AUTH_MISSING',
          error: `Razorpay credentials are not configured on the server (missing: ${missing.join(', ')}). Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in your Vercel Environment Variables and redeploy.`,
        });
      }

      const planId = body?.planId;
      if (planId !== 'pro' && planId !== 'business') {
        return sendJson(res, 400, {
          success: false,
          error: 'Only Pro and Business plans require payment.',
        });
      }

      const couponCode = typeof body?.couponCode === 'string' ? body.couponCode.trim() : '';
      if (couponCode) {
        return sendJson(res, 400, {
          success: false,
          code: 'INVALID_COUPON',
          error: 'Coupon code is invalid or expired.',
        });
      }

      const fbUser = await extractRequestUser(req);
      const cleanCycle: BillingCycle = body?.billingCycle === 'annual' ? 'annual' : 'monthly';
      const cleanCurrency: PlanCurrency = body?.currency === 'USD' ? 'USD' : 'INR';
      const cleanMode: PaymentMode =
        body?.paymentMode === 'subscription' ? 'subscription' : 'one_time';

      const pricing = computePricing(planId, cleanCycle, cleanCurrency);
      const amountMinor = Math.max(100, Math.round(pricing.finalTotal * 100));

      const notes = {
        type: 'invobill_plan',
        planId,
        billingCycle: cleanCycle,
        paymentMode: cleanMode,
        userId: fbUser?.uid || 'guest',
        userEmail: fbUser?.email || String(body?.customerEmail || ''),
        userName: fbUser?.name || String(body?.customerName || ''),
      };

      const pricingResponse = {
        baseAmount: pricing.baseAmount,
        discountAmount: pricing.discountAmount,
        taxableAmount: pricing.taxableAmount,
        gstRate: pricing.gstRate,
        gstAmount: pricing.gstAmount,
        finalTotal: pricing.finalTotal,
        appliedCoupon: null,
        appliedLaunchOffer: null,
        discountLabel: null,
      };

      try {
        if (cleanMode === 'subscription') {
          const rzpPlan = await callRazorpayApi<{ id: string }>(
            '/plans',
            {
              period: cleanCycle === 'annual' ? 'yearly' : 'monthly',
              interval: 1,
              item: {
                name: `Navobill ${pricing.plan.name} (${cleanCycle === 'annual' ? 'Annual' : 'Monthly'})`,
                amount: amountMinor,
                currency: cleanCurrency,
                description: `Navobill ${pricing.plan.name} auto-renewing subscription`,
              },
              notes,
            },
            creds
          );

          const rzpSub = await callRazorpayApi<{ id: string }>(
            '/subscriptions',
            {
              plan_id: rzpPlan.id,
              total_count: cleanCycle === 'annual' ? 5 : 60,
              quantity: 1,
              customer_notify: 1,
              notes,
            },
            creds
          );

          return sendJson(res, 200, {
            success: true,
            mode: 'subscription',
            subscription_id: rzpSub.id,
            razorpay_plan_id: rzpPlan.id,
            amount: amountMinor,
            currency: cleanCurrency,
            key_id: creds.keyId,
            pricing: pricingResponse,
          });
        }

        const receiptRef = `sub_${planId}_${cleanCycle}_${Date.now()}`.slice(0, 38);
        const order = await callRazorpayApi<{ id: string; amount: number; currency: string }>(
          '/orders',
          {
            amount: amountMinor,
            currency: cleanCurrency,
            receipt: receiptRef,
            notes,
          },
          creds
        );

        return sendJson(res, 200, {
          success: true,
          mode: 'one_time',
          order_id: order.id,
          amount: order.amount,
          currency: order.currency,
          key_id: creds.keyId,
          pricing: pricingResponse,
        });
      } catch (err: any) {
        const status = err?.statusCode === 401 ? 401 : 400;
        const rawErrMsg = String(err?.message || '');
        const keyMode = creds.keyId.startsWith('rzp_live_')
          ? 'live (rzp_live_)'
          : creds.keyId.startsWith('rzp_test_')
          ? 'test (rzp_test_)'
          : 'custom';
        let message = rawErrMsg || 'Unable to create Razorpay checkout session.';
        if (status === 401) {
          message = `Razorpay rejected your ${keyMode} API keys (HTTP 401). Double-check RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Vercel Environment Variables and trigger a Redeploy.`;
        } else if (rawErrMsg.toLowerCase().includes('access denied')) {
          message = `Razorpay returned "Access Denied" for your ${keyMode} key. Check that your Razorpay account KYC/Live Payments are activated (or test with rzp_test_ keys), that the key pair is active and not restricted by IP, and that you triggered a Vercel Redeploy after updating env vars.`;
        }
        return sendJson(res, status, {
          success: false,
          code: status === 401 ? 'RAZORPAY_AUTH_FAILED' : 'RAZORPAY_CHECKOUT_FAILED',
          error: message,
        });
      }
    }

    // ------------------------------------------------------------------
    // 7. RAZORPAY VERIFY CHECKOUT (STRICT HMAC-SHA256)
    // ------------------------------------------------------------------
    if (method === 'POST' && routePath === '/api/billing/verify-checkout') {
      const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
      if (!keySecret) {
        return sendJson(res, 503, {
          success: false,
          code: 'RAZORPAY_AUTH_MISSING',
          error: 'Razorpay secret key is not configured on the server.',
        });
      }

      const paymentMode: PaymentMode =
        body?.paymentMode === 'subscription' ? 'subscription' : 'one_time';
      const razorpayPaymentId = String(body?.razorpay_payment_id || '').trim();
      const razorpayOrderId = String(body?.razorpay_order_id || '').trim();
      const razorpaySubscriptionId = String(body?.razorpay_subscription_id || '').trim();
      const razorpaySignature = String(body?.razorpay_signature || '').trim();

      if (!razorpayPaymentId || !razorpaySignature) {
        return sendJson(res, 400, {
          success: false,
          verified: false,
          error: 'Missing Razorpay payment verification parameters.',
        });
      }

      if (paymentMode === 'subscription' && !razorpaySubscriptionId) {
        return sendJson(res, 400, {
          success: false,
          verified: false,
          error: 'Missing Razorpay subscription ID for signature verification.',
        });
      }

      if (paymentMode === 'one_time' && !razorpayOrderId) {
        return sendJson(res, 400, {
          success: false,
          verified: false,
          error: 'Missing Razorpay order ID for signature verification.',
        });
      }

      const payloadToSign =
        paymentMode === 'subscription'
          ? `${razorpayPaymentId}|${razorpaySubscriptionId}`
          : `${razorpayOrderId}|${razorpayPaymentId}`;

      if (!verifyHmacSha256Hex(keySecret, payloadToSign, razorpaySignature)) {
        return sendJson(res, 400, {
          success: false,
          verified: false,
          code: 'SIGNATURE_MISMATCH',
          error: 'Payment signature verification failed. Payment not confirmed.',
        });
      }

      const fbUser = await extractRequestUser(req);
      const planId: 'pro' | 'business' = body?.planId === 'business' ? 'business' : 'pro';
      const billingCycle: BillingCycle = body?.billingCycle === 'annual' ? 'annual' : 'monthly';
      const currency: PlanCurrency = body?.currency === 'USD' ? 'USD' : 'INR';
      const pricing = computePricing(planId, billingCycle, currency);

      const nowIso = new Date().toISOString();
      const durationDays = billingCycle === 'annual' ? 365 : 30;
      const periodEndIso = new Date(
        Date.now() + durationDays * 24 * 60 * 60 * 1000
      ).toISOString();

      const userId = fbUser?.uid || `cust_${razorpayPaymentId}`;
      const userEmail = fbUser?.email || String(body?.customerEmail || '');
      const userName = fbUser?.name || String(body?.customerName || 'Navobill Customer');

      const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
      const datePart = nowIso.slice(0, 10).replace(/-/g, '');
      const receiptNumber = `${RECEIPT_PREFIX}-${datePart}-${suffix}`;
      const txId = `tx_${crypto.randomBytes(6).toString('hex')}`;
      const receiptId = `rcpt_${crypto.randomBytes(6).toString('hex')}`;

      const totalInrEquivalent =
        currency === 'USD' ? round2(pricing.finalTotal * USD_TO_INR_RATE) : pricing.finalTotal;

      const receipt = {
        id: receiptId,
        receiptNumber,
        transactionId: txId,
        paymentId: razorpayPaymentId,
        userId,
        userEmail,
        userName,
        planId,
        planName: pricing.plan.name,
        billingCycle,
        currency,
        subtotal: pricing.baseAmount,
        discount: pricing.discountAmount,
        taxableAmount: pricing.taxableAmount,
        gstRate: pricing.gstRate,
        gstAmount: pricing.gstAmount,
        total: pricing.finalTotal,
        issuedAt: nowIso,
        emailStatus: 'logged_local' as const,
        sellerName: SELLER_NAME,
        sellerEmail: SELLER_EMAIL,
        sellerLocation: SELLER_LOCATION,
      };

      const transaction = {
        id: txId,
        paymentId: razorpayPaymentId,
        orderId: razorpayOrderId || undefined,
        subscriptionId: razorpaySubscriptionId || undefined,
        userId,
        userEmail,
        userName,
        planId,
        billingCycle,
        paymentMode,
        currency,
        isRenewal: false,
        subtotal: pricing.baseAmount,
        discount: pricing.discountAmount,
        taxableAmount: pricing.taxableAmount,
        gstRate: pricing.gstRate,
        gstAmount: pricing.gstAmount,
        total: pricing.finalTotal,
        totalInrEquivalent,
        status: 'captured' as const,
        receiptNumber,
        receiptId,
        receiptEmailStatus: 'logged_local' as const,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const prevWarm = fbUser ? warmUserBilling.get(fbUser.uid) : undefined;
      const nextWarm: WarmUserState = {
        planId,
        subscriptionStatus: 'active',
        billingCycle,
        paymentMode,
        currentPeriodEnd: periodEndIso,
        trialUsed: prevWarm?.trialUsed || false,
        receipts: [receipt, ...(prevWarm?.receipts || [])].slice(0, 25),
      };
      if (fbUser) {
        warmUserBilling.set(fbUser.uid, nextWarm);
      }

      const entitlements = buildEntitlements(planId, nextWarm);

      return sendJson(res, 200, {
        success: true,
        verified: true,
        transaction,
        receipt,
        subscription: {
          userId,
          userEmail,
          userName,
          planId,
          billingCycle,
          paymentMode,
          currency,
          status: 'active',
          razorpaySubscriptionId: razorpaySubscriptionId || undefined,
          amountInr: totalInrEquivalent,
          currentPeriodStart: nowIso,
          currentPeriodEnd: periodEndIso,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        entitlements,
      });
    }

    // ------------------------------------------------------------------
    // 8. RAZORPAY WEBHOOK (STRICT HMAC-SHA256 VERIFICATION)
    // ------------------------------------------------------------------
    if (method === 'POST' && routePath === '/api/razorpay-webhook') {
      const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
      if (!webhookSecret) {
        return sendJson(res, 503, {
          success: false,
          error: 'RAZORPAY_WEBHOOK_SECRET is not configured in environment variables.',
        });
      }

      const signature = getHeaderString(req, 'x-razorpay-signature');
      if (!signature) {
        return sendJson(res, 400, {
          success: false,
          error: 'Missing x-razorpay-signature header.',
        });
      }

      const isValid = verifyHmacSha256Hex(webhookSecret, rawBody, signature);
      if (!isValid) {
        return sendJson(res, 400, {
          success: false,
          error: 'Invalid Razorpay webhook signature.',
        });
      }

      const event = typeof body?.event === 'string' ? body.event : 'unknown';
      return sendJson(res, 200, {
        success: true,
        received: true,
        event,
      });
    }

    // ------------------------------------------------------------------
    // 9. ADMIN PIN VERIFICATION (NO HARDCODED FALLBACK)
    // ------------------------------------------------------------------
    if (method === 'POST' && routePath === '/api/auth/verify-pin') {
      const masterAdminPin = (process.env.ADMIN_PIN || '').trim();
      if (!masterAdminPin) {
        return sendJson(res, 503, {
          success: false,
          error:
            'Admin PIN login is not configured on this deployment. Sign in with the owner Google account or set ADMIN_PIN in environment variables.',
        });
      }

      const pin = String(body?.pin || '').trim();
      if (!pin) {
        return sendJson(res, 400, {
          success: false,
          error: 'Security PIN is required.',
        });
      }

      const providedHash = crypto.createHash('sha256').update(pin).digest();
      const expectedHash = crypto.createHash('sha256').update(masterAdminPin).digest();
      if (crypto.timingSafeEqual(providedHash, expectedHash)) {
        const token = `admin-token-${Date.now()}-${crypto.randomBytes(16).toString('hex')}`;
        adminPinTokens.set(token, Date.now() + 12 * 60 * 60 * 1000);
        return sendJson(res, 200, {
          success: true,
          message: 'PIN verified successfully',
          token,
        });
      }

      return sendJson(res, 401, {
        success: false,
        error: 'Incorrect security PIN. Access denied.',
      });
    }

    // ------------------------------------------------------------------
    // 10. LIGHTWEIGHT TELEMETRY & USER SYNC ENDPOINTS
    // ------------------------------------------------------------------
    if (method === 'POST' && (routePath === '/api/public/user-sync' || routePath === '/api/track')) {
      return sendJson(res, 200, { success: true });
    }

    // ------------------------------------------------------------------
    // 11. CATCH-ALL 404 JSON
    // ------------------------------------------------------------------
    return sendJson(res, 404, {
      success: false,
      code: 'API_ROUTE_NOT_FOUND',
      error: `API route ${method} ${routePath} not found`,
    });
  } catch (err: any) {
    return sendJson(res, 500, {
      success: false,
      code: 'INTERNAL_SERVER_ERROR',
      error: err?.message || 'Unexpected server error while processing billing request.',
    });
  }
}
