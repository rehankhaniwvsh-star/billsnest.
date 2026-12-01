import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Download,
  Eye,
  FileText,
  IndianRupee,
  Mail,
  Percent,
  Radio,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type { AdminAlertsPayload, AdminBillingOverview } from '../../types/billing';
import type { AdminOpsDataset } from '../../types/adminOps';
import { AdminHighPriorityAlertsWidget } from './AdminHighPriorityAlertsWidget';

type DatePreset = 'today' | '7d' | '30d' | '90d' | 'custom';

interface AdminDashboardViewProps {
  dataset: AdminOpsDataset;
  overview: AdminBillingOverview;
  onAlertsUpdated: (next: AdminAlertsPayload) => void;
  onNavigateTab: (tab: string) => void;
  onToast: (type: 'ok' | 'err', text: string) => void;
}

function getDateWindow(preset: DatePreset, customFrom: string, customTo: string): { from: number; to: number } {
  const now = Date.now();
  if (preset === 'today') {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return { from: start.getTime(), to: now };
  }
  if (preset === '7d') return { from: now - 7 * 86_400_000, to: now };
  if (preset === '30d') return { from: now - 30 * 86_400_000, to: now };
  if (preset === '90d') return { from: now - 90 * 86_400_000, to: now };
  const fromMs = customFrom ? new Date(`${customFrom}T00:00:00`).getTime() : now - 30 * 86_400_000;
  const toMs = customTo ? new Date(`${customTo}T23:59:59`).getTime() : now;
  return { from: Number.isNaN(fromMs) ? now - 30 * 86_400_000 : fromMs, to: Number.isNaN(toMs) ? now : toMs };
}

function formatDayKey(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

function formatShortDay(isoDay: string): string {
  const d = new Date(`${isoDay}T00:00:00Z`);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  dataset,
  overview,
  onAlertsUpdated,
  onNavigateTab,
  onToast,
}) => {
  const [preset, setPreset] = useState<DatePreset>('30d');
  const [customFrom, setCustomFrom] = useState(() =>
    new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10)
  );
  const [customTo, setCustomTo] = useState(() => new Date().toISOString().slice(0, 10));

  const windowRange = useMemo(
    () => getDateWindow(preset, customFrom, customTo),
    [preset, customFrom, customTo]
  );

  const inWindow = (iso?: string) => {
    if (!iso) return false;
    const t = new Date(iso).getTime();
    return !Number.isNaN(t) && t >= windowRange.from && t <= windowRange.to;
  };

  const filteredEvents = useMemo(
    () => dataset.analyticsEvents.filter((e) => inWindow(e.timestamp)),
    [dataset.analyticsEvents, windowRange]
  );

  const onlineNowCount = useMemo(() => {
    const cutoff = Date.now() - 60_000;
    return (dataset.onlineSessions || []).filter((s) => {
      if (s.isDemo && dataset.opsSettings?.demoModeEnabled) return true;
      return new Date(s.lastHeartbeatAt).getTime() >= cutoff;
    }).length;
  }, [dataset.onlineSessions, dataset.opsSettings?.demoModeEnabled]);

  const kpis = useMemo(() => {
    // Prefer pre-aggregated dailyCounters for fast counter reads; merge with live events when present
    const fromDay = formatDayKey(windowRange.from);
    const toDay = formatDayKey(windowRange.to);
    const countersInWindow = (dataset.dailyCounters || []).filter(
      (c) => c.date >= fromDay && c.date <= toDay
    );

    const pageViewEvents = filteredEvents.filter((e) => e.eventName === 'page_view');
    const sessions = new Set(filteredEvents.map((e) => e.sessionId));
    const uniqueVisitors = new Set(filteredEvents.map((e) => e.visitorId));
    const invoicesFromEvents = filteredEvents.filter((e) => e.eventName === 'invoice_generated').length;
    const pdfsFromEvents = filteredEvents.filter((e) => e.eventName === 'pdf_downloaded').length;

    const counterVisitors = countersInWindow.reduce((sum, c) => sum + (c.sessions || c.visitors || 0), 0);
    const counterUnique = countersInWindow.reduce((sum, c) => sum + (c.uniqueVisitors || 0), 0);
    const counterPageViews = countersInWindow.reduce((sum, c) => sum + (c.pageViews || 0), 0);
    const counterInvoices = countersInWindow.reduce((sum, c) => sum + (c.invoicesGenerated || 0), 0);
    const counterPdfs = countersInWindow.reduce((sum, c) => sum + (c.pdfsDownloaded || 0), 0);

    const visitors = Math.max(sessions.size, counterVisitors);
    const uniqueVisitorCount = Math.max(uniqueVisitors.size, counterUnique);
    const pageViews = Math.max(pageViewEvents.length, counterPageViews);
    const invoicesGenerated = Math.max(invoicesFromEvents, counterInvoices);
    const pdfsDownloaded = Math.max(pdfsFromEvents, counterPdfs);

    const signupsInRange = dataset.users.filter((u) => inWindow(u.signupDate)).length;
    const activeUsers = dataset.users.filter((u) => inWindow(u.lastLoginAt) && u.status === 'active').length;
    const paidSubscribers = dataset.subscribers.filter(
      (s) => s.status === 'active' || s.status === 'trial'
    ).length;

    const subRevenueInr = dataset.subscribers
      .filter((s) => inWindow(s.startDate))
      .reduce((acc, s) => acc + (s.currency === 'USD' ? s.amountPaid * 84 : s.amountPaid), 0);
    const txRevenueInr = overview.transactions
      .filter((t) => t.status === 'captured' && inWindow(t.createdAt))
      .reduce((acc, t) => acc + t.totalInrEquivalent, 0);
    const revenueInr = Math.max(subRevenueInr, txRevenueInr);

    const conversionRate =
      uniqueVisitorCount > 0 ? (invoicesGenerated / uniqueVisitorCount) * 100 : 0;

    return {
      visitors,
      uniqueVisitors: uniqueVisitorCount,
      pageViews,
      signups: signupsInRange,
      activeUsers,
      invoicesGenerated,
      pdfsDownloaded,
      paidSubscribers,
      revenueInr,
      conversionRate,
    };
  }, [filteredEvents, dataset.dailyCounters, dataset.users, dataset.subscribers, overview.transactions, windowRange]);

  // Daily series for Visitors over time & Invoices per day
  const dailySeries = useMemo(() => {
    const dayMap = new Map<string, { visitors: Set<string>; invoices: number; pdfs: number }>();
    const totalDays = Math.min(
      31,
      Math.max(1, Math.ceil((windowRange.to - windowRange.from) / 86_400_000))
    );
    for (let i = totalDays - 1; i >= 0; i--) {
      const k = formatDayKey(windowRange.to - i * 86_400_000);
      dayMap.set(k, { visitors: new Set(), invoices: 0, pdfs: 0 });
    }
    for (const ev of filteredEvents) {
      const k = ev.timestamp.slice(0, 10);
      const bucket = dayMap.get(k);
      if (!bucket) continue;
      bucket.visitors.add(ev.visitorId);
      if (ev.eventName === 'invoice_generated') bucket.invoices += 1;
      if (ev.eventName === 'pdf_downloaded') bucket.pdfs += 1;
    }
    return Array.from(dayMap.entries()).map(([day, val]) => ({
      day,
      label: formatShortDay(day),
      visitors: val.visitors.size,
      invoices: val.invoices,
      pdfs: val.pdfs,
    }));
  }, [filteredEvents, windowRange]);

  const topPages = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ev of filteredEvents) {
      if (ev.eventName !== 'page_view') continue;
      counts.set(ev.path || '/', (counts.get(ev.path || '/') || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([path, views]) => ({ path, views }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 7);
  }, [filteredEvents]);

  const trafficSources = useMemo(() => {
    const counts = new Map<string, Set<string>>();
    for (const ev of filteredEvents) {
      const src = (ev.utmSource || 'direct').toLowerCase();
      if (!counts.has(src)) counts.set(src, new Set());
      counts.get(src)!.add(ev.sessionId);
    }
    const rows = Array.from(counts.entries())
      .map(([source, sessions]) => ({ source, count: sessions.size }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
    const total = Math.max(1, rows.reduce((s, r) => s + r.count, 0));
    return rows.map((r) => ({ ...r, pct: Math.round((r.count / total) * 100) }));
  }, [filteredEvents]);

  const liveActivityFeed = useMemo(() => {
    const items: Array<{
      id: string;
      type: 'signup' | 'subscriber' | 'message';
      title: string;
      subtitle: string;
      timestamp: string;
      targetTab: string;
    }> = [];

    for (const u of dataset.users.slice(0, 6)) {
      items.push({
        id: `act_u_${u.id}`,
        type: 'signup',
        title: `New signup: ${u.name}`,
        subtitle: `${u.email} · ${u.country} (${u.planId.toUpperCase()})`,
        timestamp: u.signupDate,
        targetTab: 'users',
      });
    }
    for (const s of dataset.subscribers.slice(0, 6)) {
      items.push({
        id: `act_s_${s.id}`,
        type: 'subscriber',
        title: `${s.name} (${s.planId.toUpperCase()} ${s.billingCycle})`,
        subtitle: `Status: ${s.status} · ₹${s.amountPaid.toLocaleString('en-IN')} via ${s.paymentMethod}`,
        timestamp: s.startDate,
        targetTab: 'subscribers',
      });
    }
    for (const m of dataset.inbox.slice(0, 6)) {
      items.push({
        id: `act_m_${m.id}`,
        type: 'message',
        title: `Message: ${m.subject}`,
        subtitle: `${m.name} (${m.email}) · ${m.status.replace('_', ' ')}`,
        timestamp: m.createdAt,
        targetTab: 'inbox',
      });
    }

    return items
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 10);
  }, [dataset.users, dataset.subscribers, dataset.inbox]);

  const isEmpty = dataset.analyticsEvents.length === 0 && dataset.subscribers.length === 0 && dataset.users.length === 0;
  const maxVisitors = Math.max(1, ...dailySeries.map((d) => d.visitors));
  const maxInvoices = Math.max(1, ...dailySeries.map((d) => d.invoices));
  const maxPageViews = Math.max(1, ...topPages.map((p) => p.views));

  const kpiCards = [
    { label: 'Visitors (Sessions)', value: kpis.visitors.toLocaleString('en-IN'), icon: Users, sub: 'In selected window' },
    { label: 'Unique Visitors', value: kpis.uniqueVisitors.toLocaleString('en-IN'), icon: UserCheck, sub: 'Distinct anonymous IDs' },
    { label: 'Page Views', value: kpis.pageViews.toLocaleString('en-IN'), icon: Eye, sub: 'Tracked public views' },
    { label: 'Signups', value: kpis.signups.toLocaleString('en-IN'), icon: UserPlus, sub: 'New user accounts' },
    { label: 'Active Users', value: kpis.activeUsers.toLocaleString('en-IN'), icon: Activity, sub: 'Logged in within window' },
    { label: 'Invoices Generated', value: kpis.invoicesGenerated.toLocaleString('en-IN'), icon: FileText, sub: `${dataset.invoices.length} saved records` },
    { label: 'PDFs Downloaded', value: kpis.pdfsDownloaded.toLocaleString('en-IN'), icon: Download, sub: 'Completed PDF exports' },
    { label: 'Paid Subscribers', value: kpis.paidSubscribers.toLocaleString('en-IN'), icon: Sparkles, sub: 'Active + running trials' },
    { label: 'Revenue (INR)', value: `₹${Math.round(kpis.revenueInr).toLocaleString('en-IN')}`, icon: IndianRupee, sub: 'Captured in window' },
    { label: 'Visit → Invoice Conv.', value: `${kpis.conversionRate.toFixed(1)}%`, icon: Percent, sub: 'Invoices / unique visitors' },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Date Filter + Seed Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-neutral-900">Executive Dashboard</h2>
          <p className="text-xs text-neutral-500">
            Live Firestore &amp; first-party telemetry across visitors, invoices, subscribers, and alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-neutral-200 bg-white p-0.5">
            {(
              [
                ['today', 'Today'],
                ['7d', '7d'],
                ['30d', '30d'],
                ['90d', '90d'],
                ['custom', 'Custom'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPreset(key)}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  preset === key ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {preset === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="px-2 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
              />
              <span className="text-xs text-neutral-400">to</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="px-2 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => onNavigateTab('analytics')}
            className="px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Radio className="w-3.5 h-3.5 text-emerald-600" />
            <span className="font-mono tabular-nums font-bold">{onlineNowCount}</span>
            <span>online now</span>
          </button>
        </div>
      </div>

      {isEmpty && (
        <div className="bg-white border border-neutral-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-neutral-900">No live activity recorded yet</p>
            <p className="text-xs text-neutral-500 mt-0.5">
              All metrics show honest zeros until real visitors, signups, or Razorpay payments arrive. You can verify the real-time pipeline anytime using Live Test in Audit &amp; Settings.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('audit')}
            className="px-3.5 py-2 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-bold cursor-pointer"
          >
            Open Live Pipeline Test →
          </button>
        </div>
      )}

      {/* High-Priority Alerts Widget */}
      {overview.alertsPayload && (
        <AdminHighPriorityAlertsWidget
          alertsPayload={overview.alertsPayload}
          inboxMessages={dataset.inbox}
          onAlertsUpdated={onAlertsUpdated}
          onNavigateTab={onNavigateTab}
          onToast={onToast}
        />
      )}

      {/* 10 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white border border-neutral-200 rounded-xl p-4 flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-[11px] font-semibold text-neutral-500 leading-snug">{card.label}</p>
                <Icon className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
              </div>
              <div className="mt-2.5">
                <p className="text-xl font-bold text-neutral-900 font-mono tabular-nums tracking-tight">
                  {card.value}
                </p>
                <p className="text-[11px] text-neutral-400 mt-0.5 truncate">{card.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Row 1: Visitors Over Time + Invoices Per Day */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Visitors Over Time */}
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-neutral-900">Visitors Over Time</h3>
              <p className="text-xs text-neutral-500">Daily unique visitors across selected period</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('analytics')}
              className="text-xs font-semibold text-neutral-600 hover:text-neutral-900 inline-flex items-center gap-1 cursor-pointer"
            >
              Full Analytics <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {dailySeries.every((d) => d.visitors === 0) ? (
            <div className="h-48 flex items-center justify-center border border-dashed border-neutral-200 rounded-lg text-xs text-neutral-500">
              No visitor events recorded in this date window yet.
            </div>
          ) : (
            <svg viewBox="0 0 560 190" className="w-full h-48" role="img" aria-label="Visitors over time">
              {[0, 0.5, 1].map((s) => {
                const y = 155 - s * 130;
                return (
                  <g key={s}>
                    <line x1={38} y1={y} x2={548} y2={y} stroke="#E5E7EB" strokeDasharray={s === 0 ? undefined : '3 3'} />
                    <text x={32} y={y + 4} textAnchor="end" fontSize="10" fill="#737373" fontFamily="monospace">
                      {Math.round(maxVisitors * s)}
                    </text>
                  </g>
                );
              })}
              {(() => {
                const pts = dailySeries.map((d, i) => {
                  const x = 44 + (i / Math.max(1, dailySeries.length - 1)) * 498;
                  const y = 155 - (d.visitors / maxVisitors) * 130;
                  return { x, y, ...d };
                });
                const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
                const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} 155 L ${pts[0].x.toFixed(1)} 155 Z`;
                return (
                  <>
                    <path d={areaPath} fill="#FF5238" fillOpacity="0.1" />
                    <path d={linePath} fill="none" stroke="#FF5238" strokeWidth="2.2" />
                    {pts.map((p, i) => (
                      <g key={p.day}>
                        <circle cx={p.x} cy={p.y} r={3} fill="#FF5238">
                          <title>{`${p.label}: ${p.visitors} unique visitors`}</title>
                        </circle>
                        {(i === 0 || i === pts.length - 1 || i % Math.max(1, Math.floor(pts.length / 5)) === 0) && (
                          <text x={p.x} y={175} textAnchor="middle" fontSize="9.5" fill="#737373">
                            {p.label}
                          </text>
                        )}
                      </g>
                    ))}
                  </>
                );
              })()}
            </svg>
          )}
        </div>

        {/* Invoices Per Day */}
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-neutral-900">Invoices Generated Per Day</h3>
              <p className="text-xs text-neutral-500">Tracked generator completions across selected period</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('invoices')}
              className="text-xs font-semibold text-neutral-600 hover:text-neutral-900 inline-flex items-center gap-1 cursor-pointer"
            >
              Invoices <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {dailySeries.every((d) => d.invoices === 0) ? (
            <div className="h-48 flex items-center justify-center border border-dashed border-neutral-200 rounded-lg text-xs text-neutral-500">
              No invoice generation events recorded in this window yet.
            </div>
          ) : (
            <svg viewBox="0 0 560 190" className="w-full h-48" role="img" aria-label="Invoices per day">
              {[0, 0.5, 1].map((s) => {
                const y = 155 - s * 130;
                return (
                  <g key={s}>
                    <line x1={38} y1={y} x2={548} y2={y} stroke="#E5E7EB" strokeDasharray={s === 0 ? undefined : '3 3'} />
                    <text x={32} y={y + 4} textAnchor="end" fontSize="10" fill="#737373" fontFamily="monospace">
                      {Math.round(maxInvoices * s)}
                    </text>
                  </g>
                );
              })}
              {dailySeries.map((d, i) => {
                const slot = 500 / Math.max(1, dailySeries.length);
                const barW = Math.max(5, Math.min(20, slot * 0.6));
                const x = 44 + i * slot + (slot - barW) / 2;
                const h = (d.invoices / maxInvoices) * 130;
                return (
                  <g key={d.day}>
                    <rect x={x} y={155 - h} width={barW} height={h} rx={2} fill="#171717">
                      <title>{`${d.label}: ${d.invoices} invoices generated`}</title>
                    </rect>
                    {(i === 0 || i === dailySeries.length - 1 || i % Math.max(1, Math.floor(dailySeries.length / 5)) === 0) && (
                      <text x={x + barW / 2} y={175} textAnchor="middle" fontSize="9.5" fill="#737373">
                        {d.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      </div>

      {/* Charts Row 2: Top Pages + Traffic Sources + Live Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Top Pages */}
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <h3 className="text-sm font-bold text-neutral-900">Top Pages</h3>
          <p className="text-xs text-neutral-500 mt-0.5 mb-4">Most viewed public routes</p>
          {topPages.length === 0 ? (
            <p className="text-xs text-neutral-400 py-8 text-center">No page view data yet.</p>
          ) : (
            <div className="space-y-3">
              {topPages.map((row) => (
                <div key={row.path}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-mono text-neutral-800 truncate pr-2">{row.path}</span>
                    <span className="font-mono tabular-nums font-semibold text-neutral-700 shrink-0">
                      {row.views}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                    <div
                      className="h-full bg-neutral-900 rounded-full"
                      style={{ width: `${Math.max(4, Math.round((row.views / maxPageViews) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Traffic Sources */}
        <div className="bg-white border border-neutral-200 rounded-xl p-5">
          <h3 className="text-sm font-bold text-neutral-900">Traffic Sources</h3>
          <p className="text-xs text-neutral-500 mt-0.5 mb-4">Sessions by acquisition channel</p>
          {trafficSources.length === 0 ? (
            <p className="text-xs text-neutral-400 py-8 text-center">No source attribution data yet.</p>
          ) : (
            <div className="space-y-3">
              {trafficSources.map((src) => (
                <div key={src.source}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-neutral-800 capitalize">{src.source}</span>
                    <span className="font-mono tabular-nums text-neutral-700">
                      {src.count} <span className="text-neutral-400">({src.pct}%)</span>
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                    <div
                      className="h-full bg-[#FF5238] rounded-full"
                      style={{ width: `${Math.max(4, src.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Live Activity Feed */}
        <div className="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col">
          <h3 className="text-sm font-bold text-neutral-900">Live Activity Feed</h3>
          <p className="text-xs text-neutral-500 mt-0.5 mb-3">
            Latest signups, paid subscribers, and support messages
          </p>
          {liveActivityFeed.length === 0 ? (
            <p className="text-xs text-neutral-400 py-8 text-center">No recent activity logged yet.</p>
          ) : (
            <div className="divide-y divide-neutral-100 overflow-y-auto max-h-72">
              {liveActivityFeed.map((item) => {
                const Icon =
                  item.type === 'signup'
                    ? UserPlus
                    : item.type === 'subscriber'
                    ? Sparkles
                    : Mail;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigateTab(item.targetTab)}
                    className="w-full text-left py-2.5 flex items-start gap-2.5 hover:bg-neutral-50 rounded-md px-1 transition-colors cursor-pointer"
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                        item.type === 'subscriber'
                          ? 'text-emerald-600'
                          : item.type === 'message'
                          ? 'text-[#FF5238]'
                          : 'text-neutral-600'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-neutral-900 truncate">{item.title}</p>
                      <p className="text-[11px] text-neutral-500 truncate">{item.subtitle}</p>
                    </div>
                    <span className="text-[10px] font-mono text-neutral-400 shrink-0">
                      {new Date(item.timestamp).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                      })}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
