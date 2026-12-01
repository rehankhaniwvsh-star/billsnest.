import { doc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { AnalyticsEventName } from '../types/adminOps';

const CONSENT_KEY = 'invobill_analytics_consent_v1';
const VISITOR_KEY = 'invobill_anon_visitor_v1';
const SESSION_KEY = 'invobill_anon_session_v1';
const SESSION_STARTED_KEY = 'invobill_session_started_v1';

export type ConsentState = 'granted' | 'denied' | 'unset';

export function isDoNotTrackEnabled(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const dnt =
    navigator.doNotTrack ||
    (window as any).doNotTrack ||
    (navigator as any).msDoNotTrack ||
    (navigator as any).globalPrivacyControl;
  return dnt === '1' || dnt === 'yes' || dnt === true;
}

export function getAnalyticsConsent(): ConsentState {
  if (typeof window === 'undefined') return 'unset';
  if (isDoNotTrackEnabled()) return 'denied';
  try {
    const val = localStorage.getItem(CONSENT_KEY);
    if (val === 'granted' || val === 'denied') return val;
  } catch {
    // ignore
  }
  return 'unset';
}

export function setAnalyticsConsent(state: 'granted' | 'denied'): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CONSENT_KEY, state);
  } catch {
    // ignore
  }
}

function getOrCreateAnonId(storage: Storage, key: string, prefix: string): string {
  try {
    let val = storage.getItem(key);
    if (!val) {
      const rand =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
          : Date.now().toString(36);
      val = `${prefix}_${Date.now().toString(36)}_${rand}`;
      storage.setItem(key, val);
    }
    return val;
  } catch {
    return `${prefix}_anon`;
  }
}

function detectClientEnv() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { device: 'desktop' as const, browser: 'Unknown', os: 'Unknown', screenSize: '1440x900', language: 'en-IN' };
  }
  const ua = navigator.userAgent || '';
  const isTablet = /iPad|Tablet|PlayBook/i.test(ua) || (window.innerWidth >= 768 && window.innerWidth < 1024 && 'ontouchend' in window);
  const isMobile = !isTablet && (/Mobi|Android|iPhone|iPod/i.test(ua) || window.innerWidth < 768);
  const device: 'desktop' | 'mobile' | 'tablet' = isTablet ? 'tablet' : isMobile ? 'mobile' : 'desktop';

  let browser = 'Other';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = isMobile ? 'Chrome Mobile' : 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = isMobile ? 'Safari Mobile' : 'Safari';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';

  let os = 'Other';
  if (/iPhone|iPad|iPod/i.test(ua)) os = isTablet ? 'iPadOS' : 'iOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Mac OS X/i.test(ua)) os = 'macOS';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return {
    device,
    browser,
    os,
    screenSize: `${window.screen?.width || window.innerWidth}x${window.screen?.height || window.innerHeight}`,
    language: navigator.language || 'en-IN',
  };
}

function parseUtmParams() {
  if (typeof window === 'undefined') return { utmSource: '', utmMedium: '', utmCampaign: '' };
  const params = new URLSearchParams(window.location.search);
  const ref = document.referrer || '';
  let inferredSource = params.get('utm_source') || '';
  if (!inferredSource && ref) {
    try {
      const host = new URL(ref).hostname.toLowerCase();
      if (host.includes('google.')) inferredSource = 'google';
      else if (host.includes('instagram.')) inferredSource = 'instagram';
      else if (host.includes('youtube.') || host.includes('youtu.be')) inferredSource = 'youtube';
      else if (host !== window.location.hostname) inferredSource = 'referral';
    } catch {
      // ignore invalid referrer
    }
  }
  return {
    utmSource: inferredSource || 'direct',
    utmMedium: params.get('utm_medium') || (inferredSource && inferredSource !== 'direct' ? 'referral' : 'none'),
    utmCampaign: params.get('utm_campaign') || '',
  };
}

let pageEnteredAt = typeof Date !== 'undefined' ? Date.now() : 0;

export async function trackEvent(
  eventName: AnalyticsEventName,
  metadata?: Record<string, string | number | boolean>,
  explicitPath?: string
): Promise<void> {
  if (typeof window === 'undefined') return;
  if (window.location.pathname.startsWith('/admin')) return;
  if (isDoNotTrackEnabled()) return;
  if (getAnalyticsConsent() !== 'granted') return;

  const visitorId = getOrCreateAnonId(localStorage, VISITOR_KEY, 'vis');
  const sessionId = getOrCreateAnonId(sessionStorage, SESSION_KEY, 'sess');
  const env = detectClientEnv();
  const utm = parseUtmParams();
  const timeOnPageSec =
    eventName === 'page_view' || eventName === 'session_start'
      ? 0
      : Math.max(0, Math.round((Date.now() - pageEnteredAt) / 1000));

  const payload = {
    sessionId,
    visitorId,
    eventName,
    path: explicitPath || window.location.pathname || '/',
    referrer: document.referrer || '',
    ...utm,
    ...env,
    timeOnPageSec,
    metadata,
  };

  try {
    const res = await fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.onlineSession?.sessionId) {
      // Persist live 30-second heartbeat presence document to Firestore online_sessions
      setDoc(doc(db, 'online_sessions', data.onlineSession.sessionId), data.onlineSession).catch(() => {
        // non-blocking best-effort write
      });
    }
    if (res.ok && data?.event?.id && eventName !== 'heartbeat') {
      // Persist sanitized, IP-hashed, geo-enriched event directly into Firestore analytics_events
      setDoc(doc(db, 'analytics_events', data.event.id), data.event).catch(() => {
        // non-blocking best-effort write
      });
    }
  } catch {
    // Non-blocking telemetry
  }
}

export function trackPageView(path?: string): void {
  pageEnteredAt = Date.now();
  try {
    if (typeof sessionStorage !== 'undefined' && !sessionStorage.getItem(SESSION_STARTED_KEY)) {
      sessionStorage.setItem(SESSION_STARTED_KEY, '1');
      void trackEvent('session_start', undefined, path);
    }
  } catch {
    // ignore storage errors
  }
  void trackEvent('page_view', undefined, path);
}

/**
 * Starts a 30-second heartbeat loop while the visitor tab is visible so the Admin Panel
 * accurately counts "Users Online Now" (heartbeat within the last 60 seconds).
 * Returns a cleanup function to stop the interval on unmount.
 */
export function startAnalyticsHeartbeat(getCurrentPath: () => string): () => void {
  if (typeof window === 'undefined') return () => {};

  const sendBeat = () => {
    if (document.visibilityState === 'hidden') return;
    const currentPath = getCurrentPath();
    if (currentPath.startsWith('/admin')) return;
    void trackEvent('heartbeat', undefined, currentPath);
  };

  const timer = window.setInterval(sendBeat, 30_000);
  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      sendBeat();
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisibilityChange);
  };
}
