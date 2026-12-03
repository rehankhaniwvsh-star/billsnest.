import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { EventEmitter } from 'events';
import type express from 'express';
import {
  ROLE_PERMISSIONS,
  type AdminLiveNotification,
  type AdminLoginLogRecord,
  type AdminOpsDataset,
  type AdminOpsSettings,
  type AdminResource,
  type AdminRole,
  type AdminTeamMemberRecord,
  type AnalyticsEventRecord,
  type BroadcastEmailLog,
  type DailyMetricsCounter,
  type FeatureFlagsConfig,
  type LiveNotificationType,
  type ManagedInvoiceRecord,
  type ManagedSubscriberRecord,
  type ManagedTemplateRecord,
  type ManagedUserRecord,
  type MonthlyMetricsCounter,
  type NewsletterSubscriberRecord,
  type NotificationsConfig,
  type OnlineSessionRecord,
  type SeoGlobalConfig,
  type SeoPageRecord,
  type SupportInboxMessage,
} from '../src/types/adminOps';
import {
  buildDefaultFeatureFlags,
  buildDefaultNotifications,
  buildDefaultOpsSettings,
  buildDefaultSeoGlobal,
  buildDefaultSeoPages,
  buildDefaultTeam,
  buildDefaultTemplates,
  generateDemoAdminOpsDataset,
} from '../src/data/adminDemoSeed';
import { OWNER_ADMIN_EMAIL } from './firebaseTokenAuth';

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', '.invobill-data')
  : path.join(process.cwd(), '.invobill-data');
const OPS_DB_FILE = path.join(DATA_DIR, 'ops-db.json');

interface PersistedOpsDb {
  analyticsEvents: AnalyticsEventRecord[];
  dailyCounters: DailyMetricsCounter[];
  monthlyCounters: MonthlyMetricsCounter[];
  onlineSessions: OnlineSessionRecord[];
  liveNotifications: AdminLiveNotification[];
  opsSettings: AdminOpsSettings;
  subscribers: ManagedSubscriberRecord[];
  users: ManagedUserRecord[];
  invoices: ManagedInvoiceRecord[];
  newsletter: NewsletterSubscriberRecord[];
  inbox: SupportInboxMessage[];
  templates: ManagedTemplateRecord[];
  seoPages: SeoPageRecord[];
  seoGlobal: SeoGlobalConfig;
  notifications: NotificationsConfig;
  featureFlags: FeatureFlagsConfig;
  team: AdminTeamMemberRecord[];
  loginLogs: AdminLoginLogRecord[];
}

function createEmptyOpsDb(): PersistedOpsDb {
  return {
    analyticsEvents: [],
    dailyCounters: [],
    monthlyCounters: [],
    onlineSessions: [],
    liveNotifications: [],
    opsSettings: buildDefaultOpsSettings(),
    subscribers: [],
    users: [],
    invoices: [],
    newsletter: [],
    inbox: [],
    templates: buildDefaultTemplates(),
    seoPages: buildDefaultSeoPages(),
    seoGlobal: buildDefaultSeoGlobal(),
    notifications: buildDefaultNotifications(),
    featureFlags: buildDefaultFeatureFlags(),
    team: buildDefaultTeam(),
    loginLogs: [],
  };
}

// Per-IP sliding-window rate limiter specifically for /api/track (max 120 events/min per IP to allow 30s heartbeats + normal events)
const trackBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkTrackRateLimit(ip: string, limit = 120, windowMs = 60_000): boolean {
  const now = Date.now();
  const existing = trackBuckets.get(ip);
  if (!existing || now > existing.resetAt) {
    trackBuckets.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= limit) {
    return false;
  }
  existing.count += 1;
  return true;
}

export function hashClientIp(ip: string): string {
  const salt = process.env.ANALYTICS_IP_SALT || process.env.ADMIN_PIN || 'invobill-privacy-salt-v1';
  return `iph_${crypto.createHmac('sha256', salt).update(ip || 'unknown').digest('hex').slice(0, 14)}`;
}

export function extractRequestIp(req: express.Request): string {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || req.ip || 'unknown';
}

/**
 * Extracts real geographic location strictly from Vercel / Cloudflare / AppEngine edge headers.
 * Never invents fallback cities or countries when headers are absent.
 */
export function extractGeoFromHeaders(req: express.Request): { country: string; city: string } {
  const rawCountry = String(
    req.headers['x-vercel-ip-country'] ||
      req.headers['cf-ipcountry'] ||
      req.headers['x-appengine-country'] ||
      ''
  ).trim();
  const rawCity = String(
    req.headers['x-vercel-ip-city'] || req.headers['x-appengine-city'] || ''
  ).trim();

  const countryNames: Record<string, string> = {
    IN: 'India',
    US: 'United States',
    GB: 'United Kingdom',
    AE: 'United Arab Emirates',
    SG: 'Singapore',
    CA: 'Canada',
    AU: 'Australia',
    DE: 'Germany',
    FR: 'France',
    NL: 'Netherlands',
    JP: 'Japan',
  };

  let decodedCity = '';
  try {
    decodedCity = rawCity ? decodeURIComponent(rawCity) : '';
  } catch {
    decodedCity = rawCity;
  }

  return {
    country: countryNames[rawCountry.toUpperCase()] || rawCountry || 'Unknown',
    city: decodedCity || 'Unknown',
  };
}

export interface OpsStreamEvent {
  kind: 'snapshot_changed' | 'notification' | 'billing_changed';
  notification?: AdminLiveNotification;
  timestamp: string;
}

class AdminOpsStore {
  private db: PersistedOpsDb;
  public readonly events = new EventEmitter();

  constructor() {
    this.events.setMaxListeners(50);
    this.db = this.load();
  }

  private emitChange(kind: OpsStreamEvent['kind'] = 'snapshot_changed', notification?: AdminLiveNotification) {
    const payload: OpsStreamEvent = {
      kind,
      notification,
      timestamp: new Date().toISOString(),
    };
    this.events.emit('ops_update', payload);
  }

  private load(): PersistedOpsDb {
    try {
      if (fs.existsSync(OPS_DB_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(OPS_DB_FILE, 'utf-8')) as Partial<PersistedOpsDb>;
        const base = createEmptyOpsDb();
        return {
          analyticsEvents: Array.isArray(parsed.analyticsEvents) ? parsed.analyticsEvents : [],
          dailyCounters: Array.isArray(parsed.dailyCounters) ? parsed.dailyCounters : [],
          monthlyCounters: Array.isArray(parsed.monthlyCounters) ? parsed.monthlyCounters : [],
          onlineSessions: Array.isArray(parsed.onlineSessions) ? parsed.onlineSessions : [],
          liveNotifications: Array.isArray(parsed.liveNotifications) ? parsed.liveNotifications : [],
          opsSettings: parsed.opsSettings
            ? { ...base.opsSettings, ...parsed.opsSettings }
            : base.opsSettings,
          subscribers: Array.isArray(parsed.subscribers) ? parsed.subscribers : [],
          users: Array.isArray(parsed.users) ? parsed.users : [],
          invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
          newsletter: Array.isArray(parsed.newsletter) ? parsed.newsletter : [],
          inbox: Array.isArray(parsed.inbox) ? parsed.inbox : [],
          templates:
            Array.isArray(parsed.templates) && parsed.templates.length > 0
              ? parsed.templates
              : base.templates,
          seoPages:
            Array.isArray(parsed.seoPages) && parsed.seoPages.length > 0
              ? parsed.seoPages
              : base.seoPages,
          seoGlobal: parsed.seoGlobal ? { ...base.seoGlobal, ...parsed.seoGlobal } : base.seoGlobal,
          notifications: parsed.notifications
            ? { ...base.notifications, ...parsed.notifications }
            : base.notifications,
          featureFlags: parsed.featureFlags
            ? { ...base.featureFlags, ...parsed.featureFlags }
            : base.featureFlags,
          team: Array.isArray(parsed.team) && parsed.team.length > 0 ? parsed.team : base.team,
          loginLogs: Array.isArray(parsed.loginLogs) ? parsed.loginLogs : [],
        };
      }
    } catch (err) {
      console.warn('[AdminOpsStore] Failed to load ops-db.json, starting clean:', err);
    }
    const fresh = createEmptyOpsDb();
    this.persist(fresh);
    return fresh;
  }

  private persist(target: PersistedOpsDb = this.db): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmp = `${OPS_DB_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(target, null, 2), 'utf-8');
      fs.renameSync(tmp, OPS_DB_FILE);
    } catch (err) {
      console.warn('[AdminOpsStore] Persist warning:', err);
    }
  }

  private ensureDailyCounter(dateKey: string): DailyMetricsCounter {
    let rec = this.db.dailyCounters.find((d) => d.date === dateKey && !d.isDemo);
    if (!rec) {
      rec = {
        date: dateKey,
        visitors: 0,
        uniqueVisitorIds: [],
        uniqueVisitors: 0,
        pageViews: 0,
        sessions: 0,
        sessionIds: [],
        signups: 0,
        invoicesGenerated: 0,
        pdfsDownloaded: 0,
        newRevenueInr: 0,
        renewingRevenueInr: 0,
        failedPayments: 0,
        updatedAt: new Date().toISOString(),
      };
      this.db.dailyCounters.unshift(rec);
      this.db.dailyCounters.sort((a, b) => b.date.localeCompare(a.date));
      if (this.db.dailyCounters.length > 365) {
        this.db.dailyCounters.length = 365;
      }
    }
    return rec;
  }

  private ensureMonthlyCounter(monthKey: string): MonthlyMetricsCounter {
    let rec = this.db.monthlyCounters.find((m) => m.month === monthKey && !m.isDemo);
    if (!rec) {
      rec = {
        month: monthKey,
        mrrInr: 0,
        arrInr: 0,
        activePaidSubscribers: 0,
        churnedCount: 0,
        trialStarted: 0,
        trialConverted: 0,
        couponDiscountInr: 0,
        newRevenueInr: 0,
        renewingRevenueInr: 0,
        visitors: 0,
        pageViews: 0,
        invoicesGenerated: 0,
        updatedAt: new Date().toISOString(),
      };
      this.db.monthlyCounters.unshift(rec);
      this.db.monthlyCounters.sort((a, b) => b.month.localeCompare(a.month));
      if (this.db.monthlyCounters.length > 36) {
        this.db.monthlyCounters.length = 36;
      }
    }
    return rec;
  }

  private recomputeMonthlySubscriptionCounters(): void {
    const monthKey = new Date().toISOString().slice(0, 7);
    const mc = this.ensureMonthlyCounter(monthKey);
    const realSubs = this.db.subscribers.filter((s) => !s.isDemo);
    const activePaid = realSubs.filter((s) => s.status === 'active' && s.planId !== 'free');
    const mrr = activePaid.reduce((acc, s) => {
      const inr = s.currency === 'USD' ? s.amountPaid * 84 : s.amountPaid;
      return acc + (s.billingCycle === 'annual' ? Math.round(inr / 12) : inr);
    }, 0);
    mc.mrrInr = Math.round(mrr);
    mc.arrInr = Math.round(mrr * 12);
    mc.activePaidSubscribers = activePaid.length;
    mc.churnedCount = realSubs.filter((s) => s.status === 'cancelled' || s.status === 'expired').length;
    mc.trialStarted = realSubs.filter((s) => s.status === 'trial' || s.convertedFromTrial).length;
    mc.trialConverted = realSubs.filter((s) => s.convertedFromTrial).length;
    mc.updatedAt = new Date().toISOString();
  }

  public pushNotification(input: {
    type: LiveNotificationType;
    title: string;
    description: string;
    targetTab: string;
    isTest?: boolean;
    isDemo?: boolean;
  }): AdminLiveNotification {
    const notif: AdminLiveNotification = {
      id: `notif_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      type: input.type,
      title: input.title,
      description: input.description,
      targetTab: input.targetTab,
      createdAt: new Date().toISOString(),
      read: false,
      ...(input.isTest ? { isTest: true } : {}),
      ...(input.isDemo ? { isDemo: true } : {}),
    };
    this.db.liveNotifications.unshift(notif);
    if (this.db.liveNotifications.length > 80) {
      this.db.liveNotifications.length = 80;
    }
    this.persist();
    this.emitChange('notification', notif);
    return notif;
  }

  public markAllNotificationsRead(): void {
    for (const n of this.db.liveNotifications) {
      n.read = true;
    }
    this.persist();
    this.emitChange('snapshot_changed');
  }

  public resolveRoleForEmail(email: string): AdminRole | null {
    const clean = email.trim().toLowerCase();
    if (!clean) return null;
    if (clean === OWNER_ADMIN_EMAIL.toLowerCase()) return 'super_admin';
    const member = this.db.team.find((m) => m.email.toLowerCase() === clean && m.active);
    return member ? member.role : null;
  }

  public canRolePerform(role: AdminRole, resource: AdminResource, action: 'read' | 'write'): boolean {
    const perms = ROLE_PERMISSIONS[role];
    if (!perms) return false;
    return action === 'read' ? perms.read.includes(resource) : perms.write.includes(resource);
  }

  public recordLoginAttempt(entry: Omit<AdminLoginLogRecord, 'id' | 'createdAt'>): AdminLoginLogRecord {
    const rec: AdminLoginLogRecord = {
      ...entry,
      id: `alog_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      createdAt: new Date().toISOString(),
    };
    this.db.loginLogs.unshift(rec);
    if (this.db.loginLogs.length > 300) {
      this.db.loginLogs.length = 300;
    }
    const member = this.db.team.find((m) => m.email.toLowerCase() === entry.email.toLowerCase());
    if (member && entry.status === 'success') {
      member.lastActiveAt = rec.createdAt;
    }
    this.persist();
    this.emitChange('snapshot_changed');
    return rec;
  }

  public pruneStaleOnlineSessions(): void {
    const cutoff = Date.now() - 60_000;
    this.db.onlineSessions = this.db.onlineSessions.filter((s) => {
      if (s.isDemo && this.db.opsSettings.demoModeEnabled) return true;
      return new Date(s.lastHeartbeatAt).getTime() >= cutoff;
    });
  }

  public getSnapshot(): AdminOpsDataset {
    this.pruneStaleOnlineSessions();
    const includeDemo = Boolean(this.db.opsSettings.demoModeEnabled);
    const filterDemo = <T extends { isDemo?: boolean }>(arr: T[]): T[] =>
      includeDemo ? arr : arr.filter((item) => !item.isDemo);

    // Keep demo online sessions fresh when Demo Mode is active
    const sessions = filterDemo(this.db.onlineSessions).map((s) =>
      s.isDemo ? { ...s, lastHeartbeatAt: new Date(Date.now() - 15_000).toISOString() } : s
    );

    return {
      analyticsEvents: filterDemo(this.db.analyticsEvents),
      dailyCounters: filterDemo(this.db.dailyCounters),
      monthlyCounters: filterDemo(this.db.monthlyCounters),
      onlineSessions: sessions,
      liveNotifications: filterDemo(this.db.liveNotifications),
      opsSettings: this.db.opsSettings,
      subscribers: filterDemo(this.db.subscribers),
      users: filterDemo(this.db.users),
      invoices: filterDemo(this.db.invoices),
      newsletter: filterDemo(this.db.newsletter),
      inbox: filterDemo(this.db.inbox),
      templates: this.db.templates,
      seoPages: this.db.seoPages,
      seoGlobal: this.db.seoGlobal,
      notifications: this.db.notifications,
      featureFlags: this.db.featureFlags,
      team: filterDemo(this.db.team),
      loginLogs: filterDemo(this.db.loginLogs),
      dataSource: 'server_fallback',
    };
  }

  public getPublicRuntimeConfig() {
    return {
      banner: this.db.notifications.banner,
      maintenanceMode: this.db.featureFlags.maintenanceMode,
      maintenanceTitle: this.db.featureFlags.maintenanceTitle,
      maintenanceMessage: this.db.featureFlags.maintenanceMessage,
      maintenanceEta: this.db.featureFlags.maintenanceEta,
      flags: this.db.featureFlags.flags.reduce<Record<string, boolean>>((acc, f) => {
        acc[f.key] = f.enabled;
        return acc;
      }, {}),
      templates: this.db.templates.filter((t) => t.enabled).sort((a, b) => a.sortOrder - b.sortOrder),
      seoPages: this.db.seoPages,
      redirects: this.db.seoGlobal.redirects.filter((r) => r.active),
    };
  }

  public getRobotsTxt(): string {
    return this.db.seoGlobal.robotsTxt;
  }

  public recordAnalyticsEvent(event: AnalyticsEventRecord): {
    event: AnalyticsEventRecord;
    onlineSession: OnlineSessionRecord;
    dailyCounter: DailyMetricsCounter;
  } {
    // 1. Update live online_sessions heartbeat presence (60-second active window)
    const onlineSession: OnlineSessionRecord = {
      sessionId: event.sessionId,
      visitorId: event.visitorId,
      path: event.path,
      country: event.country,
      city: event.city,
      device: event.device,
      browser: event.browser,
      os: event.os,
      lastHeartbeatAt: event.timestamp,
      ...(event.isDemo ? { isDemo: true } : {}),
      ...(event.isTest ? { isTest: true } : {}),
    };
    const existingIdx = this.db.onlineSessions.findIndex((s) => s.sessionId === event.sessionId);
    if (existingIdx >= 0) {
      this.db.onlineSessions[existingIdx] = onlineSession;
    } else {
      this.db.onlineSessions.unshift(onlineSession);
    }
    this.pruneStaleOnlineSessions();

    // 2. Update pre-aggregated daily & monthly counters
    const dateKey = event.timestamp.slice(0, 10);
    const monthKey = event.timestamp.slice(0, 7);
    const dc = this.ensureDailyCounter(dateKey);
    const mc = this.ensureMonthlyCounter(monthKey);

    if (event.eventName !== 'heartbeat') {
      this.db.analyticsEvents.unshift(event);
      if (this.db.analyticsEvents.length > 2500) {
        this.db.analyticsEvents.length = 2500;
      }

      if (!dc.uniqueVisitorIds.includes(event.visitorId)) {
        dc.uniqueVisitorIds.push(event.visitorId);
        if (dc.uniqueVisitorIds.length > 5000) dc.uniqueVisitorIds = dc.uniqueVisitorIds.slice(-5000);
        dc.uniqueVisitors = dc.uniqueVisitorIds.length;
      }
      if (!dc.sessionIds.includes(event.sessionId)) {
        dc.sessionIds.push(event.sessionId);
        if (dc.sessionIds.length > 5000) dc.sessionIds = dc.sessionIds.slice(-5000);
        dc.sessions = dc.sessionIds.length;
        dc.visitors = dc.sessions;
        mc.visitors += 1;
      }
      if (event.eventName === 'page_view') {
        dc.pageViews += 1;
        mc.pageViews += 1;
      }
      if (event.eventName === 'invoice_generated') {
        dc.invoicesGenerated += 1;
        mc.invoicesGenerated += 1;
      }
      if (event.eventName === 'pdf_downloaded') {
        dc.pdfsDownloaded += 1;
      }
      dc.updatedAt = event.timestamp;
      mc.updatedAt = event.timestamp;
    }

    this.persist();
    this.emitChange('snapshot_changed');
    return { event, onlineSession, dailyCounter: dc };
  }

  /**
   * Called on real user signup/login so the Users table, daily signup counter,
   * and Live Notification Center update immediately.
   */
  public syncRealUserSignup(input: {
    id: string;
    email: string;
    name: string;
    country?: string;
    city?: string;
    device?: string;
    ipHash?: string;
    method?: string;
    isTest?: boolean;
  }): { user: ManagedUserRecord; isNew: boolean } {
    const now = new Date().toISOString();
    const cleanEmail = String(input.email || '').trim().toLowerCase();
    const existing = this.db.users.find(
      (u) => u.id === input.id || (cleanEmail && u.email.toLowerCase() === cleanEmail)
    );

    const loginEntry = {
      id: `lh_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      timestamp: now,
      ipHash: input.ipHash || 'iph_web',
      device: input.device || 'Web Browser',
      country: input.country || 'Unknown',
      method: input.method || 'Firebase Auth',
    };

    if (existing) {
      existing.lastLoginAt = now;
      existing.updatedAt = now;
      if (input.name && input.name !== 'User') existing.name = input.name;
      if (input.country && input.country !== 'Unknown') existing.country = input.country;
      if (input.city && input.city !== 'Unknown') existing.city = input.city;
      existing.loginHistory = [loginEntry, ...(existing.loginHistory || [])].slice(0, 25);
      this.persist();
      this.emitChange('snapshot_changed');
      return { user: existing, isNew: false };
    }

    const newUser: ManagedUserRecord = {
      id: input.id,
      name: input.name || cleanEmail.split('@')[0] || 'Invobill User',
      email: cleanEmail,
      signupDate: now,
      planId: 'free',
      invoicesThisMonth: 0,
      monthlyLimit: 15,
      lastLoginAt: now,
      country: input.country || 'Unknown',
      city: input.city || 'Unknown',
      status: 'active',
      role: cleanEmail === OWNER_ADMIN_EMAIL.toLowerCase() ? 'super_admin' : 'user',
      loginHistory: [loginEntry],
      updatedAt: now,
      ...(input.isTest ? { isTest: true } : {}),
    };
    this.db.users.unshift(newUser);

    const dc = this.ensureDailyCounter(now.slice(0, 10));
    dc.signups += 1;
    dc.updatedAt = now;

    this.persist();
    this.pushNotification({
      type: 'signup',
      title: `New signup: ${newUser.name}`,
      description: `${newUser.email} joined on Free plan (${newUser.country})`,
      targetTab: 'users',
      isTest: input.isTest,
    });
    return { user: newUser, isNew: true };
  }

  /**
   * Syncs real monthly invoice usage & triggers a live notification at >=80% or 100%.
   */
  public syncRealInvoiceUsage(input: {
    userId: string;
    userEmail: string;
    userName: string;
    planId: 'free' | 'pro' | 'business';
    used: number;
    limit: number;
    usagePercent: number;
    warning80: boolean;
    blocked: boolean;
    isGuest: boolean;
  }): void {
    const now = new Date().toISOString();
    const user = this.db.users.find(
      (u) => u.id === input.userId || (input.userEmail && u.email.toLowerCase() === input.userEmail.toLowerCase())
    );
    if (user) {
      user.invoicesThisMonth = input.used;
      user.monthlyLimit = input.limit;
      user.planId = input.planId;
      user.updatedAt = now;
    }

    const dc = this.ensureDailyCounter(now.slice(0, 10));
    const mc = this.ensureMonthlyCounter(now.slice(0, 7));
    dc.invoicesGenerated += 1;
    dc.updatedAt = now;
    mc.invoicesGenerated += 1;
    mc.updatedAt = now;

    this.persist();
    if (input.blocked || input.warning80) {
      this.pushNotification({
        type: 'usage_limit',
        title: input.blocked
          ? `Usage limit reached (100%): ${input.userName || input.userId}`
          : `Near usage limit (${input.usagePercent}%): ${input.userName || input.userId}`,
        description: `${input.used} / ${input.limit} monthly invoices on ${input.planId.toUpperCase()} plan.`,
        targetTab: 'usage',
      });
    } else {
      this.emitChange('billing_changed');
    }
  }

  /**
   * Syncs a real Razorpay verified payment or webhook renewal into Subscribers, Users,
   * Daily/Monthly counters, and Live Notifications.
   */
  public syncRealPayment(input: {
    userId: string;
    userEmail: string;
    userName: string;
    planId: 'free' | 'pro' | 'business';
    billingCycle: 'monthly' | 'annual';
    currency: 'INR' | 'USD';
    amountPaid: number;
    amountInr: number;
    discountInr?: number;
    paymentId: string;
    receiptNumber: string;
    couponCode?: string;
    paymentMethod?: string;
    utmSource?: string;
    isRenewal?: boolean;
    convertedFromTrial?: boolean;
    renewalDate?: string;
    isTest?: boolean;
  }): ManagedSubscriberRecord {
    const now = new Date().toISOString();
    const existing = this.db.subscribers.find(
      (s) => s.userId === input.userId || (input.userEmail && s.email.toLowerCase() === input.userEmail.toLowerCase())
    );

    const paymentEntry = {
      id: `pay_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      paymentId: input.paymentId,
      receiptNumber: input.receiptNumber,
      date: now,
      amount: input.amountPaid,
      currency: input.currency,
      status: 'captured' as const,
      paymentMethod: input.paymentMethod || 'Razorpay',
      ...(input.couponCode ? { couponUsed: input.couponCode } : {}),
    };

    let saved: ManagedSubscriberRecord;
    if (existing) {
      existing.planId = input.planId;
      existing.billingCycle = input.billingCycle;
      existing.status = 'active';
      existing.renewalDate = input.renewalDate || existing.renewalDate;
      existing.amountPaid = input.amountPaid;
      existing.currency = input.currency;
      existing.couponUsed = input.couponCode || existing.couponUsed;
      existing.paymentMethod = input.paymentMethod || existing.paymentMethod;
      existing.convertedFromTrial = Boolean(existing.convertedFromTrial || input.convertedFromTrial);
      existing.paymentHistory = [paymentEntry, ...(existing.paymentHistory || [])];
      existing.updatedAt = now;
      if (input.isTest) existing.isTest = true;
      saved = existing;
    } else {
      saved = {
        id: `sub_${input.userId}`,
        userId: input.userId,
        name: input.userName || input.userEmail.split('@')[0] || 'Subscriber',
        email: input.userEmail,
        phone: '',
        planId: input.planId,
        billingCycle: input.billingCycle,
        status: 'active',
        startDate: now,
        renewalDate:
          input.renewalDate ||
          new Date(Date.now() + (input.billingCycle === 'annual' ? 365 : 30) * 86_400_000).toISOString(),
        amountPaid: input.amountPaid,
        currency: input.currency,
        couponUsed: input.couponCode || '',
        utmSource: input.utmSource || 'direct',
        utmMedium: input.utmSource && input.utmSource !== 'direct' ? 'referral' : 'none',
        utmCampaign: '',
        paymentMethod: input.paymentMethod || 'Razorpay',
        convertedFromTrial: Boolean(input.convertedFromTrial),
        paymentHistory: [paymentEntry],
        updatedAt: now,
        ...(input.isTest ? { isTest: true } : {}),
      };
      this.db.subscribers.unshift(saved);
    }

    // Also update matching user plan if present
    const user = this.db.users.find(
      (u) => u.id === input.userId || (input.userEmail && u.email.toLowerCase() === input.userEmail.toLowerCase())
    );
    if (user) {
      user.planId = input.planId;
      user.monthlyLimit = input.planId === 'business' ? -1 : input.planId === 'pro' ? 50 : 15;
      user.updatedAt = now;
    }

    // Update daily & monthly pre-aggregated counters
    const dc = this.ensureDailyCounter(now.slice(0, 10));
    const mc = this.ensureMonthlyCounter(now.slice(0, 7));
    if (input.isRenewal) {
      dc.renewingRevenueInr += input.amountInr;
      mc.renewingRevenueInr += input.amountInr;
    } else {
      dc.newRevenueInr += input.amountInr;
      mc.newRevenueInr += input.amountInr;
    }
    if (input.discountInr && input.discountInr > 0) {
      mc.couponDiscountInr += input.discountInr;
    }
    dc.updatedAt = now;
    this.recomputeMonthlySubscriptionCounters();
    this.persist();

    this.pushNotification({
      type: 'paid_subscriber',
      title: input.isRenewal
        ? `Subscription renewed: ${saved.name}`
        : `New paid subscriber: ${saved.name}`,
      description: `${input.planId.toUpperCase()} (${input.billingCycle}) · ₹${Math.round(input.amountInr).toLocaleString('en-IN')} · ${input.paymentId}`,
      targetTab: 'subscribers',
      isTest: input.isTest,
    });

    this.emitChange('billing_changed');
    return saved;
  }

  public syncPaymentFailure(input: {
    paymentId?: string;
    userEmail?: string;
    userName?: string;
    reason: string;
    isTest?: boolean;
  }): void {
    const now = new Date().toISOString();
    const dc = this.ensureDailyCounter(now.slice(0, 10));
    dc.failedPayments += 1;
    dc.updatedAt = now;
    this.persist();

    this.pushNotification({
      type: 'failed_payment',
      title: `Payment failed${input.userName ? `: ${input.userName}` : ''}`,
      description: `${input.userEmail || input.paymentId || 'Checkout'} — ${input.reason}`,
      targetTab: 'transactions',
      isTest: input.isTest,
    });
    this.emitChange('billing_changed');
  }

  public syncSubscriptionCancellation(input: {
    userId: string;
    userEmail?: string;
    userName?: string;
    reason?: string;
  }): void {
    const now = new Date().toISOString();
    const sub = this.db.subscribers.find(
      (s) => s.userId === input.userId || (input.userEmail && s.email.toLowerCase() === input.userEmail.toLowerCase())
    );
    if (sub) {
      sub.status = 'cancelled';
      sub.updatedAt = now;
    }
    this.recomputeMonthlySubscriptionCounters();
    this.persist();

    this.pushNotification({
      type: 'cancelled_subscription',
      title: `Subscription cancelled: ${input.userName || sub?.name || input.userId}`,
      description: input.reason || `${input.userEmail || sub?.email || ''} cancelled their paid plan.`,
      targetTab: 'subscriptions',
    });
    this.emitChange('billing_changed');
  }

  public addNewsletterSubscriber(input: {
    email: string;
    name?: string;
    sourcePage?: string;
    tags?: string[];
  }): NewsletterSubscriberRecord {
    const email = String(input.email || '').trim().toLowerCase().slice(0, 256);
    if (!email || !email.includes('@')) {
      throw new Error('Valid email address is required.');
    }
    const existing = this.db.newsletter.find((n) => n.email.toLowerCase() === email);
    const now = new Date().toISOString();
    if (existing) {
      existing.status = 'subscribed';
      existing.updatedAt = now;
      if (input.name) existing.name = String(input.name).trim().slice(0, 100);
      this.persist();
      this.emitChange('snapshot_changed');
      return existing;
    }
    const rec: NewsletterSubscriberRecord = {
      id: `nl_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      email,
      name: input.name ? String(input.name).trim().slice(0, 100) : undefined,
      subscribedAt: now,
      sourcePage: String(input.sourcePage || '/').slice(0, 200),
      status: 'subscribed',
      tags: Array.isArray(input.tags) ? input.tags.slice(0, 8).map((t) => String(t).slice(0, 32)) : ['site'],
      updatedAt: now,
    };
    this.db.newsletter.unshift(rec);
    this.persist();
    this.emitChange('snapshot_changed');
    return rec;
  }

  public updateNewsletterSubscriber(
    id: string,
    updates: Partial<NewsletterSubscriberRecord>
  ): NewsletterSubscriberRecord {
    const rec = this.db.newsletter.find((n) => n.id === id);
    if (!rec) throw new Error('Newsletter subscriber not found.');
    if (updates.status === 'subscribed' || updates.status === 'unsubscribed') {
      rec.status = updates.status;
    }
    if (Array.isArray(updates.tags)) {
      rec.tags = updates.tags.slice(0, 10).map((t) => String(t).trim()).filter(Boolean);
    }
    rec.updatedAt = new Date().toISOString();
    this.persist();
    this.emitChange('snapshot_changed');
    return rec;
  }

  public deleteNewsletterSubscriber(id: string): void {
    this.db.newsletter = this.db.newsletter.filter((n) => n.id !== id);
    this.persist();
    this.emitChange('snapshot_changed');
  }

  public createSupportMessage(input: {
    name?: string;
    email: string;
    subject: string;
    message: string;
    priority?: 'critical' | 'high' | 'normal';
    tags?: string[];
    sourcePage?: string;
  }): SupportInboxMessage {
    const email = String(input.email || '').trim().toLowerCase().slice(0, 256);
    const subject = String(input.subject || '').trim().slice(0, 160);
    const message = String(input.message || '').trim().slice(0, 2000);
    if (!email.includes('@') || subject.length < 2 || message.length < 3) {
      throw new Error('Email, subject, and message are required.');
    }
    const now = new Date().toISOString();
    const rec: SupportInboxMessage = {
      id: `msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      ticketNumber: `TKT-${1050 + this.db.inbox.length}`,
      name: String(input.name || email.split('@')[0]).trim().slice(0, 120),
      email,
      subject,
      message,
      status: 'new',
      priority:
        input.priority === 'critical' || input.priority === 'high' ? input.priority : 'normal',
      tags: Array.isArray(input.tags) ? input.tags.slice(0, 8).map(String) : ['contact-form'],
      internalNotes: '',
      replies: [],
      sourcePage: input.sourcePage ? String(input.sourcePage).slice(0, 200) : '/contact',
      createdAt: now,
      updatedAt: now,
    };
    this.db.inbox.unshift(rec);
    this.persist();
    this.pushNotification({
      type: 'contact_message',
      title: `New message: ${rec.subject}`,
      description: `From ${rec.name} (${rec.email})`,
      targetTab: 'inbox',
    });
    return rec;
  }

  public updateSupportMessage(
    id: string,
    updates: {
      status?: 'new' | 'in_progress' | 'resolved';
      priority?: 'critical' | 'high' | 'normal';
      tags?: string[];
      internalNotes?: string;
      replyBody?: string;
    },
    actorEmail: string
  ): SupportInboxMessage {
    const msg = this.db.inbox.find((m) => m.id === id);
    if (!msg) throw new Error('Message not found.');
    const now = new Date().toISOString();
    if (updates.status && ['new', 'in_progress', 'resolved'].includes(updates.status)) {
      msg.status = updates.status;
    }
    if (updates.priority && ['critical', 'high', 'normal'].includes(updates.priority)) {
      msg.priority = updates.priority;
    }
    if (Array.isArray(updates.tags)) {
      msg.tags = updates.tags.slice(0, 10).map((t) => String(t).trim()).filter(Boolean);
    }
    if (typeof updates.internalNotes === 'string') {
      msg.internalNotes = updates.internalNotes.slice(0, 2000);
    }
    if (typeof updates.replyBody === 'string' && updates.replyBody.trim().length > 0) {
      msg.replies.push({
        id: `rep_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        senderEmail: actorEmail,
        body: updates.replyBody.trim().slice(0, 2000),
        sentAt: now,
        deliveryStatus: process.env.RESEND_API_KEY ? 'sent' : 'logged_local',
      });
      if (msg.status === 'new') msg.status = 'in_progress';
    }
    msg.updatedAt = now;
    this.persist();
    this.emitChange('snapshot_changed');
    return msg;
  }

  public saveSubscriber(sub: ManagedSubscriberRecord): ManagedSubscriberRecord {
    const idx = this.db.subscribers.findIndex((s) => s.id === sub.id);
    const updated = { ...sub, updatedAt: new Date().toISOString() };
    if (idx >= 0) this.db.subscribers[idx] = updated;
    else this.db.subscribers.unshift(updated);
    this.recomputeMonthlySubscriptionCounters();
    this.persist();
    this.emitChange('snapshot_changed');
    return updated;
  }

  public saveUser(user: ManagedUserRecord): ManagedUserRecord {
    const idx = this.db.users.findIndex((u) => u.id === user.id);
    const updated = { ...user, updatedAt: new Date().toISOString() };
    if (idx >= 0) this.db.users[idx] = updated;
    else this.db.users.unshift(updated);
    this.persist();
    this.emitChange('snapshot_changed');
    return updated;
  }

  public deleteUser(userId: string): void {
    this.db.users = this.db.users.filter((u) => u.id !== userId);
    this.persist();
    this.emitChange('snapshot_changed');
  }

  public deleteInvoice(invoiceId: string): void {
    this.db.invoices = this.db.invoices.filter((inv) => inv.id !== invoiceId);
    this.persist();
    this.emitChange('snapshot_changed');
  }

  public saveTemplates(templates: ManagedTemplateRecord[]): ManagedTemplateRecord[] {
    this.db.templates = templates;
    this.persist();
    this.emitChange('snapshot_changed');
    return this.db.templates;
  }

  public saveSeoPage(page: SeoPageRecord): SeoPageRecord[] {
    const idx = this.db.seoPages.findIndex((p) => p.id === page.id);
    const updated = { ...page, updatedAt: new Date().toISOString() };
    if (idx >= 0) this.db.seoPages[idx] = updated;
    else this.db.seoPages.push(updated);
    this.persist();
    this.emitChange('snapshot_changed');
    return this.db.seoPages;
  }

  public deleteSeoPage(id: string): SeoPageRecord[] {
    this.db.seoPages = this.db.seoPages.filter((p) => p.id !== id);
    this.persist();
    this.emitChange('snapshot_changed');
    return this.db.seoPages;
  }

  public saveSeoGlobal(globalCfg: SeoGlobalConfig): SeoGlobalConfig {
    this.db.seoGlobal = { ...globalCfg, id: 'seo_global', updatedAt: new Date().toISOString() };
    this.persist();
    this.emitChange('snapshot_changed');
    return this.db.seoGlobal;
  }

  public saveNotifications(cfg: NotificationsConfig): NotificationsConfig {
    this.db.notifications = { ...cfg, id: 'notifications', updatedAt: new Date().toISOString() };
    this.persist();
    this.emitChange('snapshot_changed');
    return this.db.notifications;
  }

  public async sendBroadcast(
    input: { segment: string; subject: string; body: string; recipientEmails?: string[] },
    actorEmail: string
  ): Promise<BroadcastEmailLog> {
    const subject = String(input.subject || '').trim().slice(0, 180);
    const body = String(input.body || '').trim().slice(0, 4000);
    if (subject.length < 3 || body.length < 5) {
      throw new Error('Subject and body are required for broadcast email.');
    }
    const activeSubs = this.db.newsletter.filter((n) => n.status === 'subscribed' && !n.isDemo);
    const recipientList =
      Array.isArray(input.recipientEmails) && input.recipientEmails.length > 0
        ? input.recipientEmails
        : activeSubs.map((s) => s.email);

    const log: BroadcastEmailLog = {
      id: `bc_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      segment: String(input.segment || 'All Subscribed').slice(0, 80),
      subject,
      body,
      recipientCount: recipientList.length,
      sentBy: actorEmail,
      deliveryMode: process.env.RESEND_API_KEY ? 'resend' : 'logged_local',
      sentAt: new Date().toISOString(),
    };
    this.db.notifications.broadcastHistory.unshift(log);
    this.db.notifications.updatedAt = log.sentAt;
    this.persist();
    this.emitChange('snapshot_changed');
    return log;
  }

  public saveFeatureFlags(cfg: FeatureFlagsConfig): FeatureFlagsConfig {
    this.db.featureFlags = { ...cfg, id: 'feature_flags', updatedAt: new Date().toISOString() };
    this.persist();
    this.emitChange('snapshot_changed');
    return this.db.featureFlags;
  }

  public saveTeamMember(member: AdminTeamMemberRecord): AdminTeamMemberRecord[] {
    const idx = this.db.team.findIndex((m) => m.id === member.id);
    if (idx >= 0) this.db.team[idx] = member;
    else this.db.team.push(member);
    this.persist();
    this.emitChange('snapshot_changed');
    return this.db.team;
  }

  public deleteTeamMember(id: string): AdminTeamMemberRecord[] {
    this.db.team = this.db.team.filter(
      (m) => m.id !== id || m.email.toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase()
    );
    this.persist();
    this.emitChange('snapshot_changed');
    return this.db.team;
  }

  // ------------------------------------------------------------------
  // DEMO MODE (STRICTLY OFF BY DEFAULT, ISOLATED BY isDemo: true)
  // ------------------------------------------------------------------
  public setSoundNotifications(enabled: boolean): AdminOpsSettings {
    this.db.opsSettings = {
      ...this.db.opsSettings,
      soundNotificationsEnabled: Boolean(enabled),
      updatedAt: new Date().toISOString(),
    };
    this.persist();
    this.emitChange('snapshot_changed');
    return this.db.opsSettings;
  }

  public setDemoMode(enabled: boolean): AdminOpsDataset {
    this.db.opsSettings = {
      ...this.db.opsSettings,
      demoModeEnabled: Boolean(enabled),
      updatedAt: new Date().toISOString(),
    };

    if (enabled) {
      const hasDemoAlready =
        this.db.analyticsEvents.some((e) => e.isDemo) ||
        this.db.subscribers.some((s) => s.isDemo);
      if (!hasDemoAlready) {
        const demo = generateDemoAdminOpsDataset();
        this.db.analyticsEvents = [...this.db.analyticsEvents, ...demo.analyticsEvents];
        this.db.dailyCounters = [...this.db.dailyCounters, ...demo.dailyCounters];
        this.db.monthlyCounters = [...this.db.monthlyCounters, ...demo.monthlyCounters];
        this.db.onlineSessions = [...this.db.onlineSessions, ...demo.onlineSessions];
        this.db.liveNotifications = [...this.db.liveNotifications, ...demo.liveNotifications];
        this.db.subscribers = [...this.db.subscribers, ...demo.subscribers];
        this.db.users = [...this.db.users, ...demo.users];
        this.db.invoices = [...this.db.invoices, ...demo.invoices];
        this.db.newsletter = [...this.db.newsletter, ...demo.newsletter];
        this.db.inbox = [...this.db.inbox, ...demo.inbox];
        this.db.loginLogs = [...this.db.loginLogs, ...demo.loginLogs];
      }
    }

    this.persist();
    this.emitChange('snapshot_changed');
    return this.getSnapshot();
  }

  public deleteDemoData(): { deletedCount: number; snapshot: AdminOpsDataset } {
    const beforeTotal =
      this.db.analyticsEvents.length +
      this.db.dailyCounters.length +
      this.db.monthlyCounters.length +
      this.db.onlineSessions.length +
      this.db.liveNotifications.length +
      this.db.subscribers.length +
      this.db.users.length +
      this.db.invoices.length +
      this.db.newsletter.length +
      this.db.inbox.length +
      this.db.loginLogs.length;

    this.db.analyticsEvents = this.db.analyticsEvents.filter((e) => !e.isDemo);
    this.db.dailyCounters = this.db.dailyCounters.filter((d) => !d.isDemo);
    this.db.monthlyCounters = this.db.monthlyCounters.filter((m) => !m.isDemo);
    this.db.onlineSessions = this.db.onlineSessions.filter((s) => !s.isDemo);
    this.db.liveNotifications = this.db.liveNotifications.filter((n) => !n.isDemo);
    this.db.subscribers = this.db.subscribers.filter((s) => !s.isDemo);
    this.db.users = this.db.users.filter((u) => !u.isDemo);
    this.db.invoices = this.db.invoices.filter((i) => !i.isDemo);
    this.db.newsletter = this.db.newsletter.filter((n) => !n.isDemo);
    this.db.inbox = this.db.inbox.filter((m) => !m.isDemo);
    this.db.team = this.db.team.filter((t) => !t.isDemo);
    this.db.loginLogs = this.db.loginLogs.filter((l) => !l.isDemo);
    this.db.opsSettings = {
      ...this.db.opsSettings,
      demoModeEnabled: false,
      updatedAt: new Date().toISOString(),
    };

    const afterTotal =
      this.db.analyticsEvents.length +
      this.db.dailyCounters.length +
      this.db.monthlyCounters.length +
      this.db.onlineSessions.length +
      this.db.liveNotifications.length +
      this.db.subscribers.length +
      this.db.users.length +
      this.db.invoices.length +
      this.db.newsletter.length +
      this.db.inbox.length +
      this.db.loginLogs.length;

    this.persist();
    this.emitChange('snapshot_changed');
    return {
      deletedCount: Math.max(0, beforeTotal - afterTotal),
      snapshot: this.getSnapshot(),
    };
  }

  // ------------------------------------------------------------------
  // ADMIN LIVE TEST PIPELINE (ALL TAGGED isTest: true, CLEANLY DELETABLE)
  // ------------------------------------------------------------------
  public createTestPageView(req: express.Request): {
    event: AnalyticsEventRecord;
    onlineSession: OnlineSessionRecord;
    dailyCounter: DailyMetricsCounter;
  } {
    const now = new Date().toISOString();
    const suffix = crypto.randomBytes(3).toString('hex');
    const geo = extractGeoFromHeaders(req);
    const event: AnalyticsEventRecord = {
      id: `evt_test_${Date.now()}_${suffix}`,
      sessionId: `sess_test_${suffix}`,
      visitorId: `vis_test_${suffix}`,
      eventName: 'page_view',
      path: '/gst-invoice-generator',
      referrer: 'https://www.google.com/',
      utmSource: 'google',
      utmMedium: 'organic',
      utmCampaign: 'live-pipeline-test',
      device: 'desktop',
      browser: 'Chrome',
      os: 'macOS',
      screenSize: '1440x900',
      country: geo.country,
      city: geo.city,
      language: 'en-IN',
      ipHash: hashClientIp(extractRequestIp(req)),
      timeOnPageSec: 18,
      metadata: { testRun: true },
      timestamp: now,
      isTest: true,
    };
    return this.recordAnalyticsEvent(event);
  }

  public createTestSignup(req: express.Request): ManagedUserRecord {
    const suffix = crypto.randomBytes(3).toString('hex');
    const geo = extractGeoFromHeaders(req);
    const { user } = this.syncRealUserSignup({
      id: `usr_test_${Date.now()}_${suffix}`,
      email: `test.user.${suffix}@invobill.test`,
      name: `Live Test User (${suffix.toUpperCase()})`,
      country: geo.country,
      city: geo.city,
      device: 'Chrome · Live Pipeline Test',
      ipHash: hashClientIp(extractRequestIp(req)),
      method: 'Live Pipeline Test',
      isTest: true,
    });
    return user;
  }

  public deleteAllTestRecords(): { deletedCount: number } {
    const countBefore =
      this.db.analyticsEvents.length +
      this.db.onlineSessions.length +
      this.db.liveNotifications.length +
      this.db.subscribers.length +
      this.db.users.length +
      this.db.invoices.length +
      this.db.newsletter.length +
      this.db.inbox.length;

    const removedEvents = this.db.analyticsEvents.filter((e) => e.isTest);
    const removedUsers = this.db.users.filter((u) => u.isTest);
    const removedSubs = this.db.subscribers.filter((s) => s.isTest);

    this.db.analyticsEvents = this.db.analyticsEvents.filter((e) => !e.isTest);
    this.db.onlineSessions = this.db.onlineSessions.filter((s) => !s.isTest);
    this.db.liveNotifications = this.db.liveNotifications.filter((n) => !n.isTest);
    this.db.subscribers = this.db.subscribers.filter((s) => !s.isTest);
    this.db.users = this.db.users.filter((u) => !u.isTest);
    this.db.invoices = this.db.invoices.filter((i) => !i.isTest);
    this.db.newsletter = this.db.newsletter.filter((n) => !n.isTest);
    this.db.inbox = this.db.inbox.filter((m) => !m.isTest);

    // Rebuild real dailyCounters from remaining real events/users/subs so test counts cleanly revert to exact zeros
    const demoDaily = this.db.dailyCounters.filter((d) => d.isDemo);
    const realDailyMap = new Map<string, DailyMetricsCounter>();
    const ensureDay = (dateKey: string) => {
      let rec = realDailyMap.get(dateKey);
      if (!rec) {
        rec = {
          date: dateKey,
          visitors: 0,
          uniqueVisitorIds: [],
          uniqueVisitors: 0,
          pageViews: 0,
          sessions: 0,
          sessionIds: [],
          signups: 0,
          invoicesGenerated: 0,
          pdfsDownloaded: 0,
          newRevenueInr: 0,
          renewingRevenueInr: 0,
          failedPayments: 0,
          updatedAt: new Date().toISOString(),
        };
        realDailyMap.set(dateKey, rec);
      }
      return rec;
    };

    for (const ev of this.db.analyticsEvents.filter((e) => !e.isDemo)) {
      const dc = ensureDay(ev.timestamp.slice(0, 10));
      if (!dc.uniqueVisitorIds.includes(ev.visitorId)) {
        dc.uniqueVisitorIds.push(ev.visitorId);
        dc.uniqueVisitors = dc.uniqueVisitorIds.length;
      }
      if (!dc.sessionIds.includes(ev.sessionId)) {
        dc.sessionIds.push(ev.sessionId);
        dc.sessions = dc.sessionIds.length;
        dc.visitors = dc.sessions;
      }
      if (ev.eventName === 'page_view') dc.pageViews += 1;
      if (ev.eventName === 'invoice_generated') dc.invoicesGenerated += 1;
      if (ev.eventName === 'pdf_downloaded') dc.pdfsDownloaded += 1;
    }
    for (const u of this.db.users.filter((x) => !x.isDemo)) {
      ensureDay(u.signupDate.slice(0, 10)).signups += 1;
    }
    for (const s of this.db.subscribers.filter((x) => !x.isDemo)) {
      if (s.amountPaid > 0) {
        const inr = s.currency === 'USD' ? s.amountPaid * 84 : s.amountPaid;
        ensureDay(s.startDate.slice(0, 10)).newRevenueInr += inr;
      }
    }

    this.db.dailyCounters = [
      ...Array.from(realDailyMap.values()).sort((a, b) => b.date.localeCompare(a.date)),
      ...demoDaily,
    ];

    // Also refresh real monthly counters
    const demoMonthly = this.db.monthlyCounters.filter((m) => m.isDemo);
    this.db.monthlyCounters = demoMonthly;
    if (this.db.subscribers.some((s) => !s.isDemo) || this.db.analyticsEvents.some((e) => !e.isDemo)) {
      this.recomputeMonthlySubscriptionCounters();
    }

    const countAfter =
      this.db.analyticsEvents.length +
      this.db.onlineSessions.length +
      this.db.liveNotifications.length +
      this.db.subscribers.length +
      this.db.users.length +
      this.db.invoices.length +
      this.db.newsletter.length +
      this.db.inbox.length;

    const deletedCount = Math.max(
      0,
      countBefore - countAfter,
      removedEvents.length + removedUsers.length + removedSubs.length
    );

    this.persist();
    this.emitChange('billing_changed');
    return { deletedCount };
  }
}

export const adminOpsStore = new AdminOpsStore();
