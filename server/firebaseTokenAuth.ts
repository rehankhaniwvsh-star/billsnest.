import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type express from 'express';

export const OWNER_ADMIN_EMAIL = 'uzafa.shop@gmail.com';

interface CachedCerts {
  certs: Record<string, string>;
  expiresAt: number;
}

let cachedCerts: CachedCerts | null = null;

function resolveFirebaseProjectId(): string {
  try {
    const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      if (parsed?.projectId) return String(parsed.projectId);
    }
  } catch {
    // Fallback below
  }
  return process.env.FIREBASE_PROJECT_ID || 'quaint-arcade-9fs6l';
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

function base64UrlDecode(str: string): Buffer {
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64');
}

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  isOwnerAdmin: boolean;
}

/**
 * Cryptographically verifies a Firebase Auth ID token using Google's public X.509 certificates.
 * Works on all Firebase projects (including Starter Tier) without requiring GCP service-account IAM.
 */
export async function verifyFirebaseIdToken(
  idToken: string
): Promise<VerifiedFirebaseUser | null> {
  try {
    const parts = idToken.split('.');
    if (parts.length !== 3) return null;

    const header = JSON.parse(base64UrlDecode(parts[0]).toString('utf8'));
    const payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf8'));

    if (header.alg !== 'RS256' || !header.kid) return null;

    const projectId = resolveFirebaseProjectId();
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
    const valid = verifier.verify(certPem, sigBuf);
    if (!valid) return null;

    const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
    const emailVerified = Boolean(payload.email_verified);
    const name =
      typeof payload.name === 'string' && payload.name.trim()
        ? payload.name.trim()
        : email
        ? email.split('@')[0]
        : 'Invobill User';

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

// Active PIN-verified admin session tokens (short-lived in-memory set)
const activeAdminPinTokens = new Map<string, { issuedAt: number; expiresAt: number }>();

export function registerAdminPinSession(token: string, ttlMs = 12 * 60 * 60 * 1000): void {
  const now = Date.now();
  activeAdminPinTokens.set(token, { issuedAt: now, expiresAt: now + ttlMs });
}

export function isValidAdminPinSession(token?: string | null): boolean {
  if (!token) return false;
  const record = activeAdminPinTokens.get(token);
  if (!record) return false;
  if (Date.now() > record.expiresAt) {
    activeAdminPinTokens.delete(token);
    return false;
  }
  return true;
}

export async function extractRequestUser(
  req: express.Request
): Promise<VerifiedFirebaseUser | null> {
  // Prefer custom X-Firebase-Auth header so Cloud Run / IAP proxies never intercept
  // standard Authorization: Bearer headers and reject Firebase JWTs with HTTP 403.
  const customToken = String(req.headers['x-firebase-auth'] || '').trim();
  if (customToken) {
    return await verifyFirebaseIdToken(customToken);
  }

  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) {
      return await verifyFirebaseIdToken(token);
    }
  }
  return null;
}

export async function extractAdminActor(
  req: express.Request
): Promise<{ authorized: boolean; actorEmail: string }> {
  const fbUser = await extractRequestUser(req);
  if (fbUser?.isOwnerAdmin) {
    return { authorized: true, actorEmail: fbUser.email };
  }

  const adminToken = (req.headers['x-admin-token'] as string | undefined)?.trim();
  if (isValidAdminPinSession(adminToken)) {
    return { authorized: true, actorEmail: fbUser?.email || OWNER_ADMIN_EMAIL };
  }

  return { authorized: false, actorEmail: '' };
}

/**
 * Privacy-safe server-side guest fingerprint for enforcing Free monthly quotas on unauthenticated visitors.
 */
export function buildGuestFingerprint(req: express.Request): string {
  const clientKey = String(req.headers['x-guest-session'] || '').trim();
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = forwarded || req.ip || 'unknown';
  const ua = String(req.headers['user-agent'] || '').slice(0, 120);
  const salt = process.env.ADMIN_PIN || 'invobill-guest-quota-v1';
  const hash = crypto
    .createHmac('sha256', salt)
    .update(`${ip}|${clientKey || ua}`)
    .digest('hex')
    .slice(0, 20);
  return `guest_${hash}`;
}
