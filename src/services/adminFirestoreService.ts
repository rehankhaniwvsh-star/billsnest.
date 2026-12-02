import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { formatServerErrorMessage } from '../utils/formatError';
import {
  auth,
  db,
  handleFirestoreError,
  isTransientNetworkOrOfflineError,
  OperationType,
} from '../lib/firebase';
import { buildAdminAuthHeaders } from './billingApi';
import {
  buildDefaultFeatureFlags,
  buildDefaultNotifications,
  buildDefaultOpsSettings,
  buildDefaultSeoGlobal,
  buildDefaultSeoPages,
  buildDefaultTeam,
  buildDefaultTemplates,
  generateDemoAdminOpsDataset,
} from '../data/adminDemoSeed';
import type {
  AdminLiveNotification,
  AdminLoginLogRecord,
  AdminOpsDataset,
  AdminOpsSettings,
  AdminTeamMemberRecord,
  AnalyticsEventRecord,
  BroadcastEmailLog,
  DailyMetricsCounter,
  FeatureFlagsConfig,
  ManagedInvoiceRecord,
  ManagedSubscriberRecord,
  ManagedTemplateRecord,
  ManagedUserRecord,
  MonthlyMetricsCounter,
  NewsletterSubscriberRecord,
  NotificationsConfig,
  OnlineSessionRecord,
  SeoGlobalConfig,
  SeoPageRecord,
  SupportInboxMessage,
} from '../types/adminOps';

const OWNER_ADMIN_EMAIL = 'uzafa.shop@gmail.com';

export type RealtimeConnectionStatus = 'live' | 'reconnecting' | 'offline';

function isFirestoreOwnerSignedIn(): boolean {
  const email = auth.currentUser?.email?.toLowerCase() || '';
  return Boolean(auth.currentUser && email === OWNER_ADMIN_EMAIL && auth.currentUser.emailVerified);
}

async function apiJson<T>(url: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers = await buildAdminAuthHeaders();
  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    throw new Error(
      formatServerErrorMessage(data.error, `Request failed (HTTP ${res.status})`)
    );
  }
  return data as T;
}

async function safeGetCollection<T>(colName: string, maxDocs = 500): Promise<T[]> {
  try {
    const snap = await getDocs(query(collection(db, colName), limit(maxDocs)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) as T[];
  } catch (err) {
    if (isTransientNetworkOrOfflineError(err)) {
      console.warn(`Firestore offline while listing ${colName}; using fallback.`);
      return [];
    }
    handleFirestoreError(err, OperationType.LIST, colName);
    return [];
  }
}

async function safeGetDoc<T>(colName: string, docId: string, fallback: T): Promise<T> {
  try {
    const snap = await getDoc(doc(db, colName, docId));
    if (!snap.exists()) return fallback;
    return { ...fallback, ...(snap.data() as any) } as T;
  } catch (err) {
    if (isTransientNetworkOrOfflineError(err)) {
      console.warn(`Firestore offline while reading ${colName}/${docId}; using fallback.`);
      return fallback;
    }
    handleFirestoreError(err, OperationType.GET, `${colName}/${docId}`);
    return fallback;
  }
}

async function commitBatchedDocs(
  entries: Array<{ col: string; id: string; data: Record<string, any> }>
): Promise<void> {
  const chunkSize = 400;
  for (let i = 0; i < entries.length; i += chunkSize) {
    const batch = writeBatch(db);
    const chunk = entries.slice(i, i + chunkSize);
    for (const item of chunk) {
      batch.set(doc(db, item.col, item.id), item.data);
    }
    await batch.commit();
  }
}

async function deleteDemoDocsFromFirestore(): Promise<void> {
  if (!isFirestoreOwnerSignedIn()) return;
  const cols = [
    'analytics_events',
    'metrics_daily',
    'metrics_monthly',
    'online_sessions',
    'live_notifications',
    'admin_subscribers',
    'admin_users',
    'admin_invoices',
    'newsletter_subscribers',
    'support_messages',
    'admin_team',
    'admin_login_logs',
  ];
  for (const colName of cols) {
    try {
      const snap = await getDocs(query(collection(db, colName), limit(500)));
      const demoDocs = snap.docs.filter((d) => Boolean((d.data() as any)?.isDemo));
      for (let i = 0; i < demoDocs.length; i += 400) {
        const batch = writeBatch(db);
        demoDocs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    } catch {
      // ignore individual collection cleanup failure
    }
  }
}

async function deleteTestDocsFromFirestore(): Promise<void> {
  if (!isFirestoreOwnerSignedIn()) return;
  const cols = [
    'analytics_events',
    'online_sessions',
    'live_notifications',
    'admin_subscribers',
    'admin_users',
    'admin_invoices',
    'subscriptions',
    'transactions',
    'usage',
  ];
  for (const colName of cols) {
    try {
      const snap = await getDocs(query(collection(db, colName), limit(500)));
      const testDocs = snap.docs.filter((d) => Boolean((d.data() as any)?.isTest));
      for (let i = 0; i < testDocs.length; i += 400) {
        const batch = writeBatch(db);
        testDocs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    } catch {
      // ignore individual collection cleanup failure
    }
  }
}

function mergeById<T extends { id?: string; sessionId?: string; date?: string; month?: string }>(
  primary: T[],
  secondary: T[],
  keyOf: (item: T) => string
): T[] {
  const map = new Map<string, T>();
  for (const item of secondary) {
    const k = keyOf(item);
    if (k) map.set(k, item);
  }
  for (const item of primary) {
    const k = keyOf(item);
    if (k) map.set(k, item);
  }
  return Array.from(map.values());
}

function applyDemoModeFilter(dataset: AdminOpsDataset): AdminOpsDataset {
  const includeDemo = Boolean(dataset.opsSettings?.demoModeEnabled);
  const keep = <T extends { isDemo?: boolean }>(arr: T[]): T[] =>
    includeDemo ? arr : arr.filter((item) => !item.isDemo);

  const cutoff60s = Date.now() - 60_000;
  const onlineSessions = keep(dataset.onlineSessions || []).filter((s) => {
    if (s.isDemo && includeDemo) return true;
    return new Date(s.lastHeartbeatAt).getTime() >= cutoff60s;
  });

  return {
    ...dataset,
    analyticsEvents: keep(dataset.analyticsEvents || []).sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    ),
    dailyCounters: keep(dataset.dailyCounters || []).sort((a, b) => b.date.localeCompare(a.date)),
    monthlyCounters: keep(dataset.monthlyCounters || []).sort((a, b) => b.month.localeCompare(a.month)),
    onlineSessions,
    liveNotifications: keep(dataset.liveNotifications || []).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    ),
    subscribers: keep(dataset.subscribers || []).sort(
      (a, b) => new Date(b.startDate || b.updatedAt).getTime() - new Date(a.startDate || a.updatedAt).getTime()
    ),
    users: keep(dataset.users || []).sort(
      (a, b) => new Date(b.signupDate || b.updatedAt).getTime() - new Date(a.signupDate || a.updatedAt).getTime()
    ),
    invoices: keep(dataset.invoices || []).sort(
      (a, b) => new Date(b.createdAt || b.issueDate).getTime() - new Date(a.createdAt || a.issueDate).getTime()
    ),
    newsletter: keep(dataset.newsletter || []).sort(
      (a, b) => new Date(b.subscribedAt).getTime() - new Date(a.subscribedAt).getTime()
    ),
    inbox: keep(dataset.inbox || []).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    ),
    team: keep(dataset.team || []),
    loginLogs: keep(dataset.loginLogs || []).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    ),
  };
}

export interface AdminRealtimeCallbacks {
  onDataset: (dataset: AdminOpsDataset) => void;
  onBillingChanged: () => void;
  onNotification: (notif: AdminLiveNotification) => void;
  onConnectionStatus: (status: RealtimeConnectionStatus) => void;
  onLastUpdated: (ts: number) => void;
}

export const adminFirestoreService = {
  /**
   * Loads the full Admin Ops dataset (used for initial load & manual Refresh fallback).
   */
  async loadDataset(): Promise<AdminOpsDataset> {
    const serverRes = await apiJson<{ snapshot: AdminOpsDataset }>('/api/admin/ops/snapshot').catch(
      () => null
    );
    const serverSnap = serverRes?.snapshot || null;

    if (isFirestoreOwnerSignedIn()) {
      try {
        const [
          analyticsEvents,
          dailyCounters,
          monthlyCounters,
          onlineSessions,
          liveNotifications,
          opsSettings,
          subscribers,
          users,
          invoices,
          newsletter,
          inbox,
          templates,
          seoPages,
          seoGlobal,
          notifications,
          featureFlags,
          team,
          loginLogs,
        ] = await Promise.all([
          safeGetCollection<AnalyticsEventRecord>('analytics_events', 500),
          safeGetCollection<DailyMetricsCounter>('metrics_daily', 90),
          safeGetCollection<MonthlyMetricsCounter>('metrics_monthly', 24),
          safeGetCollection<OnlineSessionRecord>('online_sessions', 100),
          safeGetCollection<AdminLiveNotification>('live_notifications', 60),
          safeGetDoc<AdminOpsSettings>('site_config', 'ops_settings', buildDefaultOpsSettings()),
          safeGetCollection<ManagedSubscriberRecord>('admin_subscribers', 300),
          safeGetCollection<ManagedUserRecord>('admin_users', 300),
          safeGetCollection<ManagedInvoiceRecord>('admin_invoices', 300),
          safeGetCollection<NewsletterSubscriberRecord>('newsletter_subscribers', 300),
          safeGetCollection<SupportInboxMessage>('support_messages', 300),
          safeGetCollection<ManagedTemplateRecord>('invoice_templates', 100),
          safeGetCollection<SeoPageRecord>('seo_pages', 200),
          safeGetDoc<SeoGlobalConfig>('site_config', 'seo_global', buildDefaultSeoGlobal()),
          safeGetDoc<NotificationsConfig>('site_config', 'notifications', buildDefaultNotifications()),
          safeGetDoc<FeatureFlagsConfig>('site_config', 'feature_flags', buildDefaultFeatureFlags()),
          safeGetCollection<AdminTeamMemberRecord>('admin_team', 100),
          safeGetCollection<AdminLoginLogRecord>('admin_login_logs', 200),
        ]);

        const mergedOpsSettings = serverSnap?.opsSettings || opsSettings;
        const combined: AdminOpsDataset = {
          analyticsEvents: mergeById(
            serverSnap?.analyticsEvents || [],
            analyticsEvents,
            (e) => e.id
          ),
          dailyCounters: mergeById(
            serverSnap?.dailyCounters || [],
            dailyCounters,
            (d) => `${d.date}_${d.isDemo ? 'demo' : 'real'}`
          ),
          monthlyCounters: mergeById(
            serverSnap?.monthlyCounters || [],
            monthlyCounters,
            (m) => `${m.month}_${m.isDemo ? 'demo' : 'real'}`
          ),
          onlineSessions: mergeById(
            serverSnap?.onlineSessions || [],
            onlineSessions,
            (s) => s.sessionId
          ),
          liveNotifications: mergeById(
            serverSnap?.liveNotifications || [],
            liveNotifications,
            (n) => n.id
          ),
          opsSettings: mergedOpsSettings,
          subscribers: mergeById(serverSnap?.subscribers || [], subscribers, (s) => s.id),
          users: mergeById(serverSnap?.users || [], users, (u) => u.id),
          invoices: mergeById(serverSnap?.invoices || [], invoices, (i) => i.id),
          newsletter: mergeById(serverSnap?.newsletter || [], newsletter, (n) => n.id),
          inbox: mergeById(serverSnap?.inbox || [], inbox, (m) => m.id),
          templates:
            templates.length > 0
              ? templates.sort((a, b) => a.sortOrder - b.sortOrder)
              : serverSnap?.templates || buildDefaultTemplates(),
          seoPages: seoPages.length > 0 ? seoPages : serverSnap?.seoPages || buildDefaultSeoPages(),
          seoGlobal: serverSnap?.seoGlobal || seoGlobal,
          notifications: serverSnap?.notifications || notifications,
          featureFlags: serverSnap?.featureFlags || featureFlags,
          team: team.length > 0 ? team : serverSnap?.team || buildDefaultTeam(),
          loginLogs: mergeById(serverSnap?.loginLogs || [], loginLogs, (l) => l.id),
          dataSource: 'firestore',
        };

        return applyDemoModeFilter(combined);
      } catch (err) {
        console.warn('[AdminFirestoreService] Firestore load fallback to server API:', err);
      }
    }

    if (serverSnap) {
      return applyDemoModeFilter(serverSnap);
    }
    throw new Error('Unable to load admin dataset.');
  },

  /**
   * Attaches real-time Firestore onSnapshot listeners (bounded with limit()) AND an authenticated
   * Server-Sent Events stream (/api/admin/ops/stream) so every dashboard card, subscriber, user,
   * transaction, invoice, usage row, and notification updates in real time without manual refresh.
   * Returns a single cleanup function that unsubscribes all listeners cleanly on unmount.
   */
  subscribeRealtime(callbacks: AdminRealtimeCallbacks): () => void {
    let closed = false;
    const unsubs: Unsubscribe[] = [];
    const abortController = new AbortController();
    let reconnectTimer: number | null = null;
    let reconnectAttempts = 0;

    // Live mutable state merged across Firestore onSnapshot + server SSE
    let serverBase: AdminOpsDataset | null = null;
    const fsState: Partial<AdminOpsDataset> = {};

    const emitMerged = () => {
      if (closed) return;
      const base: AdminOpsDataset = serverBase || {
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
        dataSource: isFirestoreOwnerSignedIn() ? 'firestore' : 'server_fallback',
      };

      const merged: AdminOpsDataset = {
        ...base,
        analyticsEvents: mergeById(
          base.analyticsEvents,
          fsState.analyticsEvents || [],
          (e) => e.id
        ),
        dailyCounters: mergeById(
          base.dailyCounters,
          fsState.dailyCounters || [],
          (d) => `${d.date}_${d.isDemo ? 'demo' : 'real'}`
        ),
        monthlyCounters: mergeById(
          base.monthlyCounters,
          fsState.monthlyCounters || [],
          (m) => `${m.month}_${m.isDemo ? 'demo' : 'real'}`
        ),
        onlineSessions: mergeById(
          base.onlineSessions,
          fsState.onlineSessions || [],
          (s) => s.sessionId
        ),
        liveNotifications: mergeById(
          base.liveNotifications,
          fsState.liveNotifications || [],
          (n) => n.id
        ),
        subscribers: mergeById(base.subscribers, fsState.subscribers || [], (s) => s.id),
        users: mergeById(base.users, fsState.users || [], (u) => u.id),
        invoices: mergeById(base.invoices, fsState.invoices || [], (i) => i.id),
        newsletter: mergeById(base.newsletter, fsState.newsletter || [], (n) => n.id),
        inbox: mergeById(base.inbox, fsState.inbox || [], (m) => m.id),
        loginLogs: mergeById(base.loginLogs, fsState.loginLogs || [], (l) => l.id),
        templates:
          fsState.templates && fsState.templates.length > 0 ? fsState.templates : base.templates,
        seoPages:
          fsState.seoPages && fsState.seoPages.length > 0 ? fsState.seoPages : base.seoPages,
        team: fsState.team && fsState.team.length > 0 ? fsState.team : base.team,
        dataSource: isFirestoreOwnerSignedIn() ? 'firestore' : 'server_fallback',
      };

      callbacks.onDataset(applyDemoModeFilter(merged));
      callbacks.onLastUpdated(Date.now());
    };

    const refreshServerSnapshot = async () => {
      if (closed) return;
      try {
        const res = await apiJson<{ snapshot: AdminOpsDataset }>('/api/admin/ops/snapshot');
        if (closed) return;
        serverBase = res.snapshot;
        emitMerged();
      } catch {
        // ignore transient refresh failure
      }
    };

    // 1. Attach bounded Firestore onSnapshot listeners when Owner Admin is signed in
    if (isFirestoreOwnerSignedIn()) {
      const watchCollection = <T>(
        colName: string,
        maxDocs: number,
        assign: (items: T[]) => void
      ) => {
        try {
          const q = query(collection(db, colName), limit(maxDocs));
          const unsub = onSnapshot(
            q,
            (snap) => {
              if (closed) return;
              const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) as T[];
              assign(items);
              callbacks.onConnectionStatus('live');
              emitMerged();
            },
            (err) => {
              console.warn(`[onSnapshot:${colName}] listener warning:`, err?.message);
            }
          );
          unsubs.push(unsub);
        } catch {
          // non-blocking
        }
      };

      watchCollection<AnalyticsEventRecord>('analytics_events', 500, (items) => {
        fsState.analyticsEvents = items;
      });
      watchCollection<DailyMetricsCounter>('metrics_daily', 90, (items) => {
        fsState.dailyCounters = items;
      });
      watchCollection<MonthlyMetricsCounter>('metrics_monthly', 24, (items) => {
        fsState.monthlyCounters = items;
      });
      watchCollection<OnlineSessionRecord>('online_sessions', 100, (items) => {
        fsState.onlineSessions = items;
      });
      watchCollection<AdminLiveNotification>('live_notifications', 60, (items) => {
        fsState.liveNotifications = items;
      });
      watchCollection<ManagedSubscriberRecord>('admin_subscribers', 300, (items) => {
        fsState.subscribers = items;
      });
      watchCollection<ManagedUserRecord>('admin_users', 300, (items) => {
        fsState.users = items;
      });
      watchCollection<ManagedInvoiceRecord>('admin_invoices', 300, (items) => {
        fsState.invoices = items;
      });
      watchCollection<NewsletterSubscriberRecord>('newsletter_subscribers', 300, (items) => {
        fsState.newsletter = items;
      });
      watchCollection<SupportInboxMessage>('support_messages', 300, (items) => {
        fsState.inbox = items;
      });
      watchCollection<ManagedTemplateRecord>('invoice_templates', 100, (items) => {
        fsState.templates = items.sort((a, b) => a.sortOrder - b.sortOrder);
      });
      watchCollection<SeoPageRecord>('seo_pages', 200, (items) => {
        fsState.seoPages = items;
      });
      watchCollection<AdminTeamMemberRecord>('admin_team', 100, (items) => {
        fsState.team = items;
      });
      watchCollection<AdminLoginLogRecord>('admin_login_logs', 200, (items) => {
        fsState.loginLogs = items;
      });

      // Also attach bounded Firestore onSnapshot on billing collections so Firestore-written
      // billing changes trigger an immediate billing overview refresh
      for (const billingCol of ['subscriptions', 'transactions', 'usage', 'coupons', 'audit_logs']) {
        try {
          let initialSkipped = false;
          const unsub = onSnapshot(
            query(collection(db, billingCol), limit(100)),
            () => {
              if (!initialSkipped) {
                initialSkipped = true;
                return;
              }
              if (!closed) {
                callbacks.onBillingChanged();
                callbacks.onLastUpdated(Date.now());
              }
            },
            () => {
              // ignore
            }
          );
          unsubs.push(unsub);
        } catch {
          // ignore
        }
      }
    }

    // 2. Attach authenticated Server-Sent Events (SSE) stream using fetch() with custom headers
    // (never leaks tokens in query string & avoids Cloud Run Authorization: Bearer interception)
    const connectSse = async () => {
      if (closed) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        callbacks.onConnectionStatus('offline');
        return;
      }

      try {
        const headers = await buildAdminAuthHeaders();
        headers.Accept = 'text/event-stream';
        const res = await fetch('/api/admin/ops/stream', {
          method: 'GET',
          headers,
          signal: abortController.signal,
        });

        if (!res.ok || !res.body) {
          throw new Error(`Stream HTTP ${res.status}`);
        }

        reconnectAttempts = 0;
        callbacks.onConnectionStatus('live');
        void refreshServerSnapshot();

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!closed) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const blocks = buffer.split('\n\n');
          buffer = blocks.pop() || '';

          for (const block of blocks) {
            const lines = block.split('\n');
            let eventType = 'message';
            let dataStr = '';
            for (const line of lines) {
              if (line.startsWith('event:')) eventType = line.slice(6).trim();
              else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
            }
            if (!dataStr) continue;
            try {
              const parsed = JSON.parse(dataStr);
              if (eventType === 'connected' || eventType === 'ping') {
                callbacks.onConnectionStatus('live');
              } else if (eventType === 'ops_update') {
                if (parsed.kind === 'notification' && parsed.notification) {
                  callbacks.onNotification(parsed.notification as AdminLiveNotification);
                }
                if (parsed.kind === 'billing_changed') {
                  callbacks.onBillingChanged();
                }
                void refreshServerSnapshot();
              }
            } catch {
              // ignore malformed SSE chunk
            }
          }
        }
      } catch {
        if (closed) return;
        const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
        callbacks.onConnectionStatus(isOffline ? 'offline' : 'reconnecting');
        const delayMs = Math.min(15_000, 1500 * Math.pow(1.6, reconnectAttempts));
        reconnectAttempts += 1;
        reconnectTimer = window.setTimeout(() => {
          void connectSse();
        }, delayMs);
      }
    };

    const handleOnline = () => {
      if (closed) return;
      callbacks.onConnectionStatus('reconnecting');
      void connectSse();
    };
    const handleOffline = () => {
      if (!closed) callbacks.onConnectionStatus('offline');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    void connectSse();

    return () => {
      closed = true;
      abortController.abort();
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      for (const unsub of unsubs) {
        try {
          unsub();
        } catch {
          // ignore
        }
      }
    };
  },

  /**
   * Toggles Demo Mode (OFF by default) inside Audit & Settings.
   * When enabled, seeds records strictly tagged with isDemo: true.
   */
  async setDemoMode(enabled: boolean): Promise<AdminOpsDataset> {
    const res = await apiJson<{ snapshot: AdminOpsDataset }>('/api/admin/ops/demo-mode', {
      method: 'POST',
      body: { enabled },
    });

    if (isFirestoreOwnerSignedIn()) {
      await setDoc(doc(db, 'site_config', 'ops_settings'), res.snapshot.opsSettings).catch(() => {});
      if (enabled) {
        const demo = generateDemoAdminOpsDataset();
        const entries: Array<{ col: string; id: string; data: Record<string, any> }> = [
          ...demo.analyticsEvents.map((e) => ({ col: 'analytics_events', id: e.id, data: e })),
          ...demo.dailyCounters.map((d) => ({ col: 'metrics_daily', id: `demo_${d.date}`, data: d })),
          ...demo.monthlyCounters.map((m) => ({ col: 'metrics_monthly', id: `demo_${m.month}`, data: m })),
          ...demo.onlineSessions.map((s) => ({ col: 'online_sessions', id: s.sessionId, data: s })),
          ...demo.subscribers.map((s) => ({ col: 'admin_subscribers', id: s.id, data: s })),
          ...demo.users.map((u) => ({ col: 'admin_users', id: u.id, data: u })),
          ...demo.invoices.map((i) => ({ col: 'admin_invoices', id: i.id, data: i })),
          ...demo.newsletter.map((n) => ({ col: 'newsletter_subscribers', id: n.id, data: n })),
          ...demo.inbox.map((m) => ({ col: 'support_messages', id: m.id, data: m })),
          ...demo.loginLogs.map((l) => ({ col: 'admin_login_logs', id: l.id, data: l })),
        ];
        await commitBatchedDocs(entries).catch(() => {});
      }
    }

    return applyDemoModeFilter(res.snapshot);
  },

  /**
   * One-click deletion of ALL isDemo: true records from both server store & Firestore.
   */
  async deleteDemoData(): Promise<{ deletedCount: number; snapshot: AdminOpsDataset }> {
    const res = await apiJson<{ deletedCount: number; snapshot: AdminOpsDataset }>(
      '/api/admin/ops/demo-data',
      { method: 'DELETE' }
    );
    await deleteDemoDocsFromFirestore();
    if (isFirestoreOwnerSignedIn()) {
      await setDoc(doc(db, 'site_config', 'ops_settings'), res.snapshot.opsSettings).catch(() => {});
    }
    return {
      deletedCount: res.deletedCount,
      snapshot: applyDemoModeFilter(res.snapshot),
    };
  },

  async setSoundNotifications(enabled: boolean): Promise<AdminOpsSettings> {
    const res = await apiJson<{ opsSettings: AdminOpsSettings }>('/api/admin/ops/settings/sound', {
      method: 'POST',
      body: { enabled },
    });
    if (isFirestoreOwnerSignedIn()) {
      await setDoc(doc(db, 'site_config', 'ops_settings'), res.opsSettings).catch(() => {});
    }
    return res.opsSettings;
  },

  async markNotificationsRead(): Promise<void> {
    await apiJson('/api/admin/ops/notifications/mark-read', { method: 'POST' });
  },

  // ---------------- LIVE PIPELINE TEST ENDPOINTS ----------------
  async sendTestPageView(): Promise<{ event: AnalyticsEventRecord }> {
    const res = await apiJson<{
      event: AnalyticsEventRecord;
      onlineSession: OnlineSessionRecord;
      dailyCounter: DailyMetricsCounter;
    }>('/api/admin/ops/test/page-view', { method: 'POST' });
    if (isFirestoreOwnerSignedIn()) {
      await Promise.all([
        setDoc(doc(db, 'analytics_events', res.event.id), res.event).catch(() => {}),
        setDoc(doc(db, 'online_sessions', res.onlineSession.sessionId), res.onlineSession).catch(() => {}),
        setDoc(doc(db, 'metrics_daily', res.dailyCounter.date), res.dailyCounter).catch(() => {}),
      ]);
    }
    return { event: res.event };
  },

  async createTestSignup(): Promise<{ user: ManagedUserRecord }> {
    const res = await apiJson<{ user: ManagedUserRecord }>('/api/admin/ops/test/signup', {
      method: 'POST',
    });
    if (isFirestoreOwnerSignedIn()) {
      await setDoc(doc(db, 'admin_users', res.user.id), res.user).catch(() => {});
    }
    return res;
  },

  async createTestPayment(): Promise<{ transaction: any; subscription: any }> {
    const res = await apiJson<{ transaction: any; subscription: any }>(
      '/api/admin/ops/test/payment',
      { method: 'POST' }
    );
    if (isFirestoreOwnerSignedIn() && res.transaction?.id) {
      await Promise.all([
        setDoc(doc(db, 'transactions', res.transaction.id), res.transaction).catch(() => {}),
        setDoc(doc(db, 'subscriptions', res.subscription.userId), res.subscription).catch(() => {}),
      ]);
    }
    return res;
  },

  async cleanupTestRecords(): Promise<{ totalDeleted: number }> {
    const res = await apiJson<{ totalDeleted: number }>('/api/admin/ops/test/cleanup', {
      method: 'DELETE',
    });
    await deleteTestDocsFromFirestore();
    return res;
  },

  // ---------------- CRUD OPERATIONS ----------------
  async saveSubscriber(sub: ManagedSubscriberRecord): Promise<void> {
    const updated = { ...sub, updatedAt: new Date().toISOString() };
    await apiJson(`/api/admin/ops/subscribers/${encodeURIComponent(sub.id)}`, {
      method: 'PUT',
      body: updated,
    });
    if (isFirestoreOwnerSignedIn()) {
      await setDoc(doc(db, 'admin_subscribers', sub.id), updated);
    }
  },

  async saveUser(user: ManagedUserRecord): Promise<void> {
    const updated = { ...user, updatedAt: new Date().toISOString() };
    await apiJson(`/api/admin/ops/users/${encodeURIComponent(user.id)}`, {
      method: 'PUT',
      body: updated,
    });
    if (isFirestoreOwnerSignedIn()) {
      await setDoc(doc(db, 'admin_users', user.id), updated);
    }
  },

  async deleteUser(userId: string): Promise<void> {
    await apiJson(`/api/admin/ops/users/${encodeURIComponent(userId)}`, { method: 'DELETE' });
    if (isFirestoreOwnerSignedIn()) {
      await deleteDoc(doc(db, 'admin_users', userId));
    }
  },

  async deleteInvoice(invoiceId: string): Promise<void> {
    await apiJson(`/api/admin/ops/invoices/${encodeURIComponent(invoiceId)}`, { method: 'DELETE' });
    if (isFirestoreOwnerSignedIn()) {
      await deleteDoc(doc(db, 'admin_invoices', invoiceId));
    }
  },

  async addNewsletterSubscriber(input: {
    email: string;
    name?: string;
    sourcePage?: string;
    tags?: string[];
  }): Promise<NewsletterSubscriberRecord> {
    const res = await apiJson<{ subscriber: NewsletterSubscriberRecord }>('/api/admin/ops/newsletter', {
      method: 'POST',
      body: input,
    });
    if (isFirestoreOwnerSignedIn()) {
      await setDoc(doc(db, 'newsletter_subscribers', res.subscriber.id), res.subscriber);
    }
    return res.subscriber;
  },

  async updateNewsletterSubscriber(sub: NewsletterSubscriberRecord): Promise<void> {
    const updated = { ...sub, updatedAt: new Date().toISOString() };
    await apiJson(`/api/admin/ops/newsletter/${encodeURIComponent(sub.id)}`, {
      method: 'PATCH',
      body: updated,
    });
    if (isFirestoreOwnerSignedIn()) {
      await setDoc(doc(db, 'newsletter_subscribers', sub.id), updated);
    }
  },

  async deleteNewsletterSubscriber(id: string): Promise<void> {
    await apiJson(`/api/admin/ops/newsletter/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (isFirestoreOwnerSignedIn()) {
      await deleteDoc(doc(db, 'newsletter_subscribers', id));
    }
  },

  async createInboxMessage(input: {
    name?: string;
    email: string;
    subject: string;
    message: string;
    priority?: 'critical' | 'high' | 'normal';
    tags?: string[];
  }): Promise<SupportInboxMessage> {
    const res = await apiJson<{ message: SupportInboxMessage }>('/api/admin/ops/inbox', {
      method: 'POST',
      body: input,
    });
    if (isFirestoreOwnerSignedIn()) {
      await setDoc(doc(db, 'support_messages', res.message.id), res.message);
    }
    return res.message;
  },

  async updateInboxMessage(
    id: string,
    updates: {
      status?: 'new' | 'in_progress' | 'resolved';
      priority?: 'critical' | 'high' | 'normal';
      tags?: string[];
      internalNotes?: string;
      replyBody?: string;
    }
  ): Promise<SupportInboxMessage> {
    const res = await apiJson<{ message: SupportInboxMessage }>(
      `/api/admin/ops/inbox/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: updates }
    );
    if (isFirestoreOwnerSignedIn()) {
      await setDoc(doc(db, 'support_messages', res.message.id), res.message);
    }
    return res.message;
  },

  async saveTemplates(templates: ManagedTemplateRecord[]): Promise<void> {
    await apiJson('/api/admin/ops/templates', { method: 'PUT', body: { templates } });
    if (isFirestoreOwnerSignedIn()) {
      await commitBatchedDocs(
        templates.map((t) => ({ col: 'invoice_templates', id: t.id, data: t }))
      );
    }
  },

  async deleteTemplate(id: string, remaining: ManagedTemplateRecord[]): Promise<void> {
    await apiJson('/api/admin/ops/templates', { method: 'PUT', body: { templates: remaining } });
    if (isFirestoreOwnerSignedIn()) {
      await deleteDoc(doc(db, 'invoice_templates', id));
    }
  },

  async saveSeoPage(page: SeoPageRecord): Promise<void> {
    const updated = { ...page, updatedAt: new Date().toISOString() };
    await apiJson(`/api/admin/ops/seo/pages/${encodeURIComponent(page.id)}`, {
      method: 'PUT',
      body: updated,
    });
    if (isFirestoreOwnerSignedIn()) {
      await setDoc(doc(db, 'seo_pages', page.id), updated);
    }
  },

  async deleteSeoPage(id: string): Promise<void> {
    await apiJson(`/api/admin/ops/seo/pages/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (isFirestoreOwnerSignedIn()) {
      await deleteDoc(doc(db, 'seo_pages', id));
    }
  },

  async saveSeoGlobal(seoGlobal: SeoGlobalConfig): Promise<void> {
    const updated = { ...seoGlobal, id: 'seo_global' as const, updatedAt: new Date().toISOString() };
    await apiJson('/api/admin/ops/seo/global', { method: 'PUT', body: updated });
    if (isFirestoreOwnerSignedIn()) {
      await setDoc(doc(db, 'site_config', 'seo_global'), updated);
    }
  },

  async saveNotifications(notifications: NotificationsConfig): Promise<void> {
    const updated = { ...notifications, id: 'notifications' as const, updatedAt: new Date().toISOString() };
    await apiJson('/api/admin/ops/notifications', { method: 'PUT', body: updated });
    if (isFirestoreOwnerSignedIn()) {
      await setDoc(doc(db, 'site_config', 'notifications'), updated);
    }
  },

  async sendBroadcast(
    input: {
      segment: string;
      subject: string;
      body: string;
      recipientEmails: string[];
    },
    currentNotifications: NotificationsConfig
  ): Promise<BroadcastEmailLog> {
    const res = await apiJson<{ log: BroadcastEmailLog }>('/api/admin/ops/broadcast', {
      method: 'POST',
      body: input,
    });
    if (isFirestoreOwnerSignedIn()) {
      const updated: NotificationsConfig = {
        ...currentNotifications,
        broadcastHistory: [res.log, ...currentNotifications.broadcastHistory],
        updatedAt: res.log.sentAt,
      };
      await setDoc(doc(db, 'site_config', 'notifications'), updated);
    }
    return res.log;
  },

  async saveFeatureFlags(featureFlags: FeatureFlagsConfig): Promise<void> {
    const updated = { ...featureFlags, id: 'feature_flags' as const, updatedAt: new Date().toISOString() };
    await apiJson('/api/admin/ops/flags', { method: 'PUT', body: updated });
    if (isFirestoreOwnerSignedIn()) {
      await setDoc(doc(db, 'site_config', 'feature_flags'), updated);
    }
  },

  async saveTeamMember(member: AdminTeamMemberRecord): Promise<void> {
    await apiJson(`/api/admin/ops/team/${encodeURIComponent(member.id)}`, {
      method: 'PUT',
      body: member,
    });
    if (isFirestoreOwnerSignedIn()) {
      await setDoc(doc(db, 'admin_team', member.id), member);
    }
  },

  async deleteTeamMember(id: string): Promise<void> {
    await apiJson(`/api/admin/ops/team/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (isFirestoreOwnerSignedIn()) {
      await deleteDoc(doc(db, 'admin_team', id));
    }
  },

  async fetchMyRole(logLogin = false): Promise<{
    email: string;
    role: 'super_admin' | 'admin' | 'editor' | 'support';
  } | null> {
    try {
      const res = await apiJson<{
        email: string;
        role: 'super_admin' | 'admin' | 'editor' | 'support';
      }>(`/api/admin/ops/me${logLogin ? '?logLogin=1' : ''}`);
      return res;
    } catch {
      return null;
    }
  },
};
