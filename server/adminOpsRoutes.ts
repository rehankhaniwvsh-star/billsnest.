import express from 'express';
import crypto from 'crypto';
import {
  adminOpsStore,
  checkTrackRateLimit,
  extractGeoFromHeaders,
  extractRequestIp,
  hashClientIp,
  type OpsStreamEvent,
} from './adminOpsStore';
import {
  extractAdminActor,
  extractRequestUser,
  isValidAdminPinSession,
  OWNER_ADMIN_EMAIL,
} from './firebaseTokenAuth';
import { billingStore } from './billingStore';
import {
  ROLE_PERMISSIONS,
  type AdminResource,
  type AdminRole,
  type AnalyticsEventRecord,
} from '../src/types/adminOps';

interface AuthedAdminContext {
  actorEmail: string;
  role: AdminRole;
  method: 'google_oauth' | 'master_pin';
}

const ALLOWED_TRACK_EVENTS = new Set([
  'page_view',
  'session_start',
  'heartbeat',
  'invoice_started',
  'invoice_generated',
  'pdf_downloaded',
  'template_changed',
  'cta_clicked',
  'signup_clicked',
  'pricing_viewed',
  'checkout_started',
  'subscribed',
]);

async function resolveAdminContext(req: express.Request): Promise<AuthedAdminContext | null> {
  const fbUser = await extractRequestUser(req);
  if (fbUser && fbUser.emailVerified) {
    const role = adminOpsStore.resolveRoleForEmail(fbUser.email);
    if (role) {
      return { actorEmail: fbUser.email, role, method: 'google_oauth' };
    }
  }

  const adminToken = (req.headers['x-admin-token'] as string | undefined)?.trim();
  if (isValidAdminPinSession(adminToken)) {
    const email = fbUser?.email || OWNER_ADMIN_EMAIL;
    const role = adminOpsStore.resolveRoleForEmail(email) || 'super_admin';
    return { actorEmail: email, role, method: 'master_pin' };
  }

  const legacy = await extractAdminActor(req);
  if (legacy.authorized) {
    const role = adminOpsStore.resolveRoleForEmail(legacy.actorEmail) || 'super_admin';
    return { actorEmail: legacy.actorEmail, role, method: 'google_oauth' };
  }

  return null;
}

function requirePermission(resource: AdminResource, action: 'read' | 'write'): express.RequestHandler {
  return async (req, res, next) => {
    const ctx = await resolveAdminContext(req);
    if (!ctx) {
      return res.status(403).json({
        success: false,
        code: 'ADMIN_FORBIDDEN',
        error: 'Admin authentication required.',
      });
    }
    if (!adminOpsStore.canRolePerform(ctx.role, resource, action)) {
      return res.status(403).json({
        success: false,
        code: 'ROLE_PERMISSION_DENIED',
        error: `Role "${ROLE_PERMISSIONS[ctx.role].label}" does not have ${action} permission on "${resource}".`,
      });
    }
    (req as any).adminCtx = ctx;
    next();
  };
}

export function createAdminOpsRouter(): express.Router {
  const router = express.Router();

  // ------------------------------------------------------------------
  // 1. FIRST-PARTY VISITOR TRACKING ROUTE: POST /api/track
  // Validates input, respects Do Not Track, rate-limits per IP, hashes IP with HMAC,
  // extracts real Vercel geo headers, updates daily counters & 60s online heartbeat presence
  // ------------------------------------------------------------------
  router.post('/track', (req, res) => {
    const dntHeader = String(req.headers.dnt || req.headers['sec-gpc'] || '').trim();
    if (dntHeader === '1') {
      return res.status(200).json({ success: true, ignored: true, reason: 'DNT_ENABLED' });
    }

    const rawIp = extractRequestIp(req);
    if (!checkTrackRateLimit(rawIp, 120, 60_000)) {
      return res.status(429).json({
        success: false,
        code: 'TRACK_RATE_LIMITED',
        error: 'Analytics rate limit exceeded. Please slow down.',
      });
    }

    const body = req.body || {};
    const eventName = String(body.eventName || 'page_view').trim().slice(0, 64);
    const pagePath = String(body.path || '/').trim().slice(0, 300);
    const sessionId = String(body.sessionId || '').trim().slice(0, 128);
    if (!sessionId || !eventName || !pagePath) {
      return res.status(400).json({
        success: false,
        error: 'sessionId, eventName, and path are required.',
      });
    }

    if (!ALLOWED_TRACK_EVENTS.has(eventName)) {
      return res.status(400).json({
        success: false,
        error: `Unsupported analytics eventName: ${eventName}`,
      });
    }

    if (!pagePath.startsWith('/')) {
      return res.status(400).json({
        success: false,
        error: 'path must start with /',
      });
    }

    const geo = extractGeoFromHeaders(req);
    const ipHash = hashClientIp(rawIp);
    const deviceRaw = String(body.device || 'desktop').toLowerCase();
    const device: 'desktop' | 'mobile' | 'tablet' =
      deviceRaw === 'mobile' || deviceRaw === 'tablet' ? deviceRaw : 'desktop';

    const sanitizedEvent: AnalyticsEventRecord = {
      id: `evt_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      sessionId,
      visitorId: String(body.visitorId || sessionId).slice(0, 128),
      eventName,
      path: pagePath,
      referrer: String(body.referrer || '').slice(0, 300),
      utmSource: String(body.utmSource || '').slice(0, 100),
      utmMedium: String(body.utmMedium || '').slice(0, 100),
      utmCampaign: String(body.utmCampaign || '').slice(0, 120),
      device,
      browser: String(body.browser || 'Unknown').slice(0, 64),
      os: String(body.os || 'Unknown').slice(0, 64),
      screenSize: String(body.screenSize || '').slice(0, 32),
      country: geo.country,
      city: geo.city,
      language: String(body.language || 'en-IN').slice(0, 32),
      ipHash,
      timeOnPageSec: Math.max(0, Math.min(86400, Number(body.timeOnPageSec) || 0)),
      metadata:
        body.metadata && typeof body.metadata === 'object' && !Array.isArray(body.metadata)
          ? body.metadata
          : undefined,
      timestamp: new Date().toISOString(),
    };

    const recorded = adminOpsStore.recordAnalyticsEvent(sanitizedEvent);
    return res.status(200).json({
      success: true,
      event: recorded.event,
      onlineSession: recorded.onlineSession,
      dailyCounter: recorded.dailyCounter,
    });
  });

  // ------------------------------------------------------------------
  // 2. PUBLIC SITE RUNTIME CONFIG, USER SIGNUP SYNC, NEWSLETTER & CONTACT
  // ------------------------------------------------------------------
  router.get('/public/runtime-config', (_req, res) => {
    return res.json({
      success: true,
      config: adminOpsStore.getPublicRuntimeConfig(),
    });
  });

  // Authenticated real user signup/login sync (creates user record on signup & increments live counter)
  router.post('/public/user-sync', async (req, res) => {
    try {
      const fbUser = await extractRequestUser(req);
      if (!fbUser) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const geo = extractGeoFromHeaders(req);
      const rawIp = extractRequestIp(req);
      const ua = String(req.headers['user-agent'] || 'Web Browser').slice(0, 100);
      const result = adminOpsStore.syncRealUserSignup({
        id: fbUser.uid,
        email: fbUser.email,
        name: String(req.body?.name || fbUser.name || fbUser.email.split('@')[0] || 'Navobill User').slice(0, 120),
        country: geo.country,
        city: geo.city,
        device: ua,
        ipHash: hashClientIp(rawIp),
        method: String(req.body?.method || 'Firebase Auth').slice(0, 64),
      });
      return res.json({ success: true, user: result.user, isNew: result.isNew });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Unable to sync user.' });
    }
  });

  router.post('/public/newsletter', (req, res) => {
    try {
      const rec = adminOpsStore.addNewsletterSubscriber(req.body || {});
      return res.status(201).json({ success: true, subscriber: rec });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to subscribe.' });
    }
  });

  router.post('/public/contact', (req, res) => {
    try {
      const msg = adminOpsStore.createSupportMessage(req.body || {});
      return res.status(201).json({ success: true, message: msg });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to submit message.' });
    }
  });

  // ------------------------------------------------------------------
  // 3. SERVER-SIDE RBAC ADMIN IDENTITY, LIVE SSE STREAM & SNAPSHOT
  // ------------------------------------------------------------------
  router.get('/admin/ops/me', requirePermission('dashboard', 'read'), (req, res) => {
    const ctx = (req as any).adminCtx as AuthedAdminContext;
    const rawIp = extractRequestIp(req);
    if (req.query.logLogin === '1') {
      adminOpsStore.recordLoginAttempt({
        email: ctx.actorEmail,
        role: ctx.role,
        method: ctx.method,
        ipHash: hashClientIp(rawIp),
        userAgent: String(req.headers['user-agent'] || 'Browser').slice(0, 120),
        status: 'success',
      });
    }
    return res.json({
      success: true,
      email: ctx.actorEmail,
      role: ctx.role,
      permissions: ROLE_PERMISSIONS[ctx.role],
    });
  });

  // Authenticated Server-Sent Events (SSE) stream for instant live admin updates & notifications
  router.get('/admin/ops/stream', requirePermission('dashboard', 'read'), (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const writeEvent = (eventName: string, data: unknown) => {
      try {
        res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
      } catch {
        // client disconnected
      }
    };

    writeEvent('connected', { status: 'live', timestamp: new Date().toISOString() });

    const onOpsUpdate = (evt: OpsStreamEvent) => {
      writeEvent('ops_update', evt);
    };

    adminOpsStore.events.on('ops_update', onOpsUpdate);
    const keepAlive = setInterval(() => {
      writeEvent('ping', { timestamp: new Date().toISOString() });
    }, 20_000);

    req.on('close', () => {
      clearInterval(keepAlive);
      adminOpsStore.events.off('ops_update', onOpsUpdate);
      res.end();
    });
  });

  // Full ops snapshot (RBAC filtered by caller's role & Demo Mode flag!)
  router.get('/admin/ops/snapshot', requirePermission('dashboard', 'read'), (req, res) => {
    const ctx = (req as any).adminCtx as AuthedAdminContext;
    const snap = adminOpsStore.getSnapshot();
    const can = (r: AdminResource) => adminOpsStore.canRolePerform(ctx.role, r, 'read');

    return res.json({
      success: true,
      role: ctx.role,
      permissions: ROLE_PERMISSIONS[ctx.role],
      snapshot: {
        analyticsEvents: can('analytics') || can('dashboard') ? snap.analyticsEvents : [],
        dailyCounters: can('analytics') || can('dashboard') ? snap.dailyCounters : [],
        monthlyCounters: can('billing') || can('dashboard') ? snap.monthlyCounters : [],
        onlineSessions: can('analytics') || can('dashboard') ? snap.onlineSessions : [],
        liveNotifications: snap.liveNotifications,
        opsSettings: snap.opsSettings,
        subscribers: can('subscribers') || can('dashboard') ? snap.subscribers : [],
        users: can('users') || can('dashboard') ? snap.users : [],
        invoices: can('invoices') ? snap.invoices : [],
        newsletter: can('newsletter') ? snap.newsletter : [],
        inbox: can('inbox') || can('dashboard') ? snap.inbox : [],
        templates: can('templates') ? snap.templates : [],
        seoPages: can('seo') ? snap.seoPages : [],
        seoGlobal: snap.seoGlobal,
        notifications: snap.notifications,
        featureFlags: snap.featureFlags,
        team: can('team') ? snap.team : [],
        loginLogs: can('team') ? snap.loginLogs : [],
        dataSource: 'server_fallback',
      },
    });
  });

  // ------------------------------------------------------------------
  // 4. DEMO MODE TOGGLE (OFF BY DEFAULT) & SOUND/NOTIFICATION CONTROLS
  // ------------------------------------------------------------------
  router.post('/admin/ops/demo-mode', requirePermission('dashboard', 'write'), (req, res) => {
    const ctx = (req as any).adminCtx as AuthedAdminContext;
    const enabled = Boolean(req.body?.enabled);
    const snapshot = adminOpsStore.setDemoMode(enabled);
    billingStore.appendAudit({
      actorEmail: ctx.actorEmail,
      action: 'settings_updated',
      reason: enabled
        ? 'Enabled Admin Demo Mode (demo records tagged isDemo: true)'
        : 'Disabled Admin Demo Mode (hidden from all views)',
    });
    return res.json({ success: true, enabled, snapshot });
  });

  router.delete('/admin/ops/demo-data', requirePermission('dashboard', 'write'), (req, res) => {
    const ctx = (req as any).adminCtx as AuthedAdminContext;
    const result = adminOpsStore.deleteDemoData();
    billingStore.appendAudit({
      actorEmail: ctx.actorEmail,
      action: 'settings_updated',
      reason: `Deleted all ${result.deletedCount} isDemo records and turned off Demo Mode`,
    });
    return res.json({ success: true, ...result });
  });

  router.post('/admin/ops/settings/sound', requirePermission('dashboard', 'write'), (req, res) => {
    const enabled = Boolean(req.body?.enabled);
    const opsSettings = adminOpsStore.setSoundNotifications(enabled);
    return res.json({ success: true, opsSettings });
  });

  router.post('/admin/ops/notifications/mark-read', requirePermission('dashboard', 'read'), (_req, res) => {
    adminOpsStore.markAllNotificationsRead();
    return res.json({ success: true });
  });

  // ------------------------------------------------------------------
  // 5. ADMIN-ONLY LIVE PIPELINE TEST ENDPOINTS (ALL TAGGED isTest: true)
  // ------------------------------------------------------------------
  router.post('/admin/ops/test/page-view', requirePermission('dashboard', 'write'), (req, res) => {
    const result = adminOpsStore.createTestPageView(req);
    return res.status(201).json({
      success: true,
      event: result.event,
      onlineSession: result.onlineSession,
      dailyCounter: result.dailyCounter,
    });
  });

  router.post('/admin/ops/test/signup', requirePermission('dashboard', 'write'), (req, res) => {
    const user = adminOpsStore.createTestSignup(req);
    return res.status(201).json({
      success: true,
      user,
    });
  });

  router.post('/admin/ops/test/payment', requirePermission('billing', 'write'), async (req, res) => {
    try {
      const ctx = (req as any).adminCtx as AuthedAdminContext;
      const result = await billingStore.createTestRazorpayPayment(ctx.actorEmail);
      return res.status(201).json({
        success: true,
        transaction: result.transaction,
        subscription: result.subscription,
        receipt: result.receipt,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'Unable to execute Razorpay test-mode payment.',
      });
    }
  });

  router.delete('/admin/ops/test/cleanup', requirePermission('dashboard', 'write'), (req, res) => {
    const ctx = (req as any).adminCtx as AuthedAdminContext;
    const opsDeleted = adminOpsStore.deleteAllTestRecords();
    const billingDeleted = billingStore.deleteAllTestBillingRecords();
    billingStore.appendAudit({
      actorEmail: ctx.actorEmail,
      action: 'settings_updated',
      reason: `Cleaned up all live test records (${opsDeleted.deletedCount} ops + ${billingDeleted.deletedCount} billing)`,
    });
    return res.json({
      success: true,
      deletedOps: opsDeleted.deletedCount,
      deletedBilling: billingDeleted.deletedCount,
      totalDeleted: opsDeleted.deletedCount + billingDeleted.deletedCount,
    });
  });

  // ------------------------------------------------------------------
  // 6. RBAC-PROTECTED MUTATIONS FOR ALL ADMIN SECTIONS
  // ------------------------------------------------------------------
  router.put('/admin/ops/subscribers/:id', requirePermission('subscribers', 'write'), (req, res) => {
    try {
      const saved = adminOpsStore.saveSubscriber({ ...(req.body || {}), id: req.params.id });
      return res.json({ success: true, subscriber: saved });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to save subscriber.' });
    }
  });

  router.put('/admin/ops/users/:id', requirePermission('users', 'write'), (req, res) => {
    try {
      const saved = adminOpsStore.saveUser({ ...(req.body || {}), id: req.params.id });
      return res.json({ success: true, user: saved });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to update user.' });
    }
  });

  router.delete('/admin/ops/users/:id', requirePermission('users', 'write'), (req, res) => {
    adminOpsStore.deleteUser(req.params.id);
    return res.json({ success: true });
  });

  router.delete('/admin/ops/invoices/:id', requirePermission('invoices', 'write'), (req, res) => {
    adminOpsStore.deleteInvoice(req.params.id);
    return res.json({ success: true });
  });

  router.post('/admin/ops/newsletter', requirePermission('newsletter', 'write'), (req, res) => {
    try {
      const sub = adminOpsStore.addNewsletterSubscriber(req.body || {});
      return res.status(201).json({ success: true, subscriber: sub });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to add subscriber.' });
    }
  });

  router.patch('/admin/ops/newsletter/:id', requirePermission('newsletter', 'write'), (req, res) => {
    try {
      const sub = adminOpsStore.updateNewsletterSubscriber(req.params.id, req.body || {});
      return res.json({ success: true, subscriber: sub });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to update subscriber.' });
    }
  });

  router.delete('/admin/ops/newsletter/:id', requirePermission('newsletter', 'write'), (req, res) => {
    adminOpsStore.deleteNewsletterSubscriber(req.params.id);
    return res.json({ success: true });
  });

  router.post('/admin/ops/inbox', requirePermission('inbox', 'write'), (req, res) => {
    try {
      const msg = adminOpsStore.createSupportMessage(req.body || {});
      return res.status(201).json({ success: true, message: msg });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to create message.' });
    }
  });

  router.patch('/admin/ops/inbox/:id', requirePermission('inbox', 'write'), (req, res) => {
    try {
      const ctx = (req as any).adminCtx as AuthedAdminContext;
      const msg = adminOpsStore.updateSupportMessage(req.params.id, req.body || {}, ctx.actorEmail);
      return res.json({ success: true, message: msg });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Unable to update message.' });
    }
  });

  router.put('/admin/ops/templates', requirePermission('templates', 'write'), (req, res) => {
    const templates = Array.isArray(req.body?.templates) ? req.body.templates : [];
    const saved = adminOpsStore.saveTemplates(templates);
    return res.json({ success: true, templates: saved });
  });

  router.put('/admin/ops/seo/pages/:id', requirePermission('seo', 'write'), (req, res) => {
    const pages = adminOpsStore.saveSeoPage({ ...(req.body || {}), id: req.params.id });
    return res.json({ success: true, seoPages: pages });
  });

  router.delete('/admin/ops/seo/pages/:id', requirePermission('seo', 'write'), (req, res) => {
    const pages = adminOpsStore.deleteSeoPage(req.params.id);
    return res.json({ success: true, seoPages: pages });
  });

  router.put('/admin/ops/seo/global', requirePermission('seo', 'write'), (req, res) => {
    const seoGlobal = adminOpsStore.saveSeoGlobal(req.body || {});
    return res.json({ success: true, seoGlobal });
  });

  router.put('/admin/ops/notifications', requirePermission('notifications', 'write'), (req, res) => {
    const notifications = adminOpsStore.saveNotifications(req.body || {});
    return res.json({ success: true, notifications });
  });

  router.post('/admin/ops/broadcast', requirePermission('notifications', 'write'), async (req, res) => {
    try {
      const ctx = (req as any).adminCtx as AuthedAdminContext;
      const log = await adminOpsStore.sendBroadcast(req.body || {}, ctx.actorEmail);
      return res.status(201).json({ success: true, log });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Broadcast failed.' });
    }
  });

  router.put('/admin/ops/flags', requirePermission('flags', 'write'), (req, res) => {
    const featureFlags = adminOpsStore.saveFeatureFlags(req.body || {});
    return res.json({ success: true, featureFlags });
  });

  router.put('/admin/ops/team/:id', requirePermission('team', 'write'), (req, res) => {
    const team = adminOpsStore.saveTeamMember({ ...(req.body || {}), id: req.params.id });
    return res.json({ success: true, team });
  });

  router.delete('/admin/ops/team/:id', requirePermission('team', 'write'), (req, res) => {
    const team = adminOpsStore.deleteTeamMember(req.params.id);
    return res.json({ success: true, team });
  });

  return router;
}
