import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Download,
  Globe,
  Laptop,
  Radio,
  Search,
  Share2,
  SlidersHorizontal,
} from 'lucide-react';
import type { AnalyticsEventRecord, OnlineSessionRecord } from '../../types/adminOps';

type AnalyticsSubTab =
  | 'overview'
  | 'realtime'
  | 'pages'
  | 'sources'
  | 'geography'
  | 'devices'
  | 'funnel'
  | 'events';

interface AdminVisitorAnalyticsViewProps {
  events: AnalyticsEventRecord[];
  onlineSessions?: OnlineSessionRecord[];
}

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escape = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const AdminVisitorAnalyticsView: React.FC<AdminVisitorAnalyticsViewProps> = ({
  events,
  onlineSessions = [],
}) => {
  const [subTab, setSubTab] = useState<AnalyticsSubTab>('overview');
  const [daysRange, setDaysRange] = useState<number>(30);
  const [eventNameFilter, setEventNameFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Tick every 10s so the 60-second online window expires stale heartbeats in real time
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 10_000);
    return () => window.clearInterval(id);
  }, []);

  const scopedEvents = useMemo(() => {
    const cutoff = nowMs - daysRange * 86_400_000;
    return events.filter((e) => new Date(e.timestamp).getTime() >= cutoff);
  }, [events, daysRange, nowMs]);

  // Group events by sessionId for accurate bounce rate, entry/exit pages, avg time, and funnel
  const sessionMap = useMemo(() => {
    const map = new Map<string, AnalyticsEventRecord[]>();
    for (const ev of scopedEvents) {
      if (!map.has(ev.sessionId)) map.set(ev.sessionId, []);
      map.get(ev.sessionId)!.push(ev);
    }
    for (const list of map.values()) {
      list.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    }
    return map;
  }, [scopedEvents]);

  const overviewStats = useMemo(() => {
    const uniqueVisitors = new Set(scopedEvents.map((e) => e.visitorId)).size;
    const totalSessions = sessionMap.size;
    const pageViews = scopedEvents.filter((e) => e.eventName === 'page_view').length;
    let bounceSessions = 0;
    let totalDuration = 0;
    for (const list of sessionMap.values()) {
      const pvs = list.filter((e) => e.eventName === 'page_view');
      if (pvs.length <= 1 && list.length <= 1) bounceSessions += 1;
      const sumSec = list.reduce((acc, e) => acc + (Number(e.timeOnPageSec) || 0), 0);
      totalDuration += sumSec;
    }
    const bounceRate = totalSessions > 0 ? (bounceSessions / totalSessions) * 100 : 0;
    const avgTimeSec = totalSessions > 0 ? Math.round(totalDuration / totalSessions) : 0;
    return { uniqueVisitors, totalSessions, pageViews, bounceRate, avgTimeSec };
  }, [scopedEvents, sessionMap]);

  // Real-time: heartbeats or events within the last 60 seconds
  const realtimeData = useMemo(() => {
    const cutoff60s = nowMs - 60_000;
    const activeMap = new Map<
      string,
      {
        sessionId: string;
        path: string;
        country: string;
        city: string;
        device: string;
        browser: string;
        lastSeenAt: string;
        lastEvent: string;
        isTest?: boolean;
        isDemo?: boolean;
      }
    >();

    for (const s of onlineSessions) {
      const ts = new Date(s.lastHeartbeatAt).getTime();
      if (ts >= cutoff60s) {
        activeMap.set(s.sessionId, {
          sessionId: s.sessionId,
          path: s.path || '/',
          country: s.country || 'Unknown',
          city: s.city || 'Unknown',
          device: s.device || 'desktop',
          browser: s.browser || 'Unknown',
          lastSeenAt: s.lastHeartbeatAt,
          lastEvent: 'heartbeat',
          isTest: s.isTest,
          isDemo: s.isDemo,
        });
      }
    }

    for (const ev of events) {
      const ts = new Date(ev.timestamp).getTime();
      if (ts < cutoff60s) continue;
      const prev = activeMap.get(ev.sessionId);
      if (!prev || ts >= new Date(prev.lastSeenAt).getTime()) {
        activeMap.set(ev.sessionId, {
          sessionId: ev.sessionId,
          path: ev.path || '/',
          country: ev.country || 'Unknown',
          city: ev.city || 'Unknown',
          device: ev.device || 'desktop',
          browser: ev.browser || 'Unknown',
          lastSeenAt: ev.timestamp,
          lastEvent: ev.eventName,
          isTest: ev.isTest,
          isDemo: ev.isDemo,
        });
      }
    }

    const activeList = Array.from(activeMap.values()).sort(
      (a, b) => new Date(b.lastSeenAt).getTime() - new Date(a.lastSeenAt).getTime()
    );

    const pagesMap = new Map<string, number>();
    for (const s of activeList) {
      pagesMap.set(s.path, (pagesMap.get(s.path) || 0) + 1);
    }
    const activePages = Array.from(pagesMap.entries())
      .map(([path, count]) => ({ path, count }))
      .sort((a, b) => b.count - a.count);

    const liveStream = [...events]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 50);

    return {
      onlineCount: activeList.length,
      activeList,
      activePages,
      liveStream,
    };
  }, [events, onlineSessions, nowMs]);

  // Pages breakdown: Top, Entry, Exit
  const pageStats = useMemo(() => {
    const stats = new Map<
      string,
      { views: number; entries: number; exits: number; totalSec: number; visitors: Set<string> }
    >();
    const ensure = (p: string) => {
      if (!stats.has(p)) stats.set(p, { views: 0, entries: 0, exits: 0, totalSec: 0, visitors: new Set() });
      return stats.get(p)!;
    };
    for (const ev of scopedEvents) {
      if (ev.eventName === 'page_view') {
        const s = ensure(ev.path || '/');
        s.views += 1;
        s.totalSec += Number(ev.timeOnPageSec) || 0;
        s.visitors.add(ev.visitorId);
      }
    }
    for (const list of sessionMap.values()) {
      const pvs = list.filter((e) => e.eventName === 'page_view');
      if (pvs.length > 0) {
        ensure(pvs[0].path || '/').entries += 1;
        ensure(pvs[pvs.length - 1].path || '/').exits += 1;
      }
    }
    return Array.from(stats.entries())
      .map(([path, s]) => ({
        path,
        views: s.views,
        uniqueVisitors: s.visitors.size,
        entries: s.entries,
        exits: s.exits,
        avgTimeSec: s.views > 0 ? Math.round(s.totalSec / s.views) : 0,
      }))
      .sort((a, b) => b.views - a.views);
  }, [scopedEvents, sessionMap]);

  // Sources & Campaigns
  const sourceStats = useMemo(() => {
    const channels = new Map<string, { sessions: Set<string>; conversions: number }>();
    const campaigns = new Map<string, { source: string; medium: string; sessions: Set<string>; conversions: number }>();

    for (const ev of scopedEvents) {
      const src = (ev.utmSource || 'direct').toLowerCase();
      if (!channels.has(src)) channels.set(src, { sessions: new Set(), conversions: 0 });
      channels.get(src)!.sessions.add(ev.sessionId);
      if (ev.eventName === 'invoice_generated' || ev.eventName === 'subscribed') {
        channels.get(src)!.conversions += 1;
      }

      if (ev.utmCampaign) {
        const key = `${src}|${ev.utmMedium || 'none'}|${ev.utmCampaign}`;
        if (!campaigns.has(key)) {
          campaigns.set(key, { source: src, medium: ev.utmMedium || 'none', sessions: new Set(), conversions: 0 });
        }
        campaigns.get(key)!.sessions.add(ev.sessionId);
        if (ev.eventName === 'invoice_generated' || ev.eventName === 'subscribed') {
          campaigns.get(key)!.conversions += 1;
        }
      }
    }

    return {
      channels: Array.from(channels.entries())
        .map(([source, v]) => ({ source, sessions: v.sessions.size, conversions: v.conversions }))
        .sort((a, b) => b.sessions - a.sessions),
      campaigns: Array.from(campaigns.entries())
        .map(([key, v]) => ({
          campaign: key.split('|')[2],
          source: v.source,
          medium: v.medium,
          sessions: v.sessions.size,
          conversions: v.conversions,
        }))
        .sort((a, b) => b.sessions - a.sessions),
    };
  }, [scopedEvents]);

  // Geography (Country & City)
  const geoStats = useMemo(() => {
    const byCountry = new Map<string, Set<string>>();
    const byCity = new Map<string, { country: string; city: string; visitors: Set<string>; events: number }>();
    for (const ev of scopedEvents) {
      const country = ev.country || 'Unknown';
      const city = ev.city || 'Unknown';
      if (!byCountry.has(country)) byCountry.set(country, new Set());
      byCountry.get(country)!.add(ev.visitorId);

      const key = `${country}|${city}`;
      if (!byCity.has(key)) byCity.set(key, { country, city, visitors: new Set(), events: 0 });
      byCity.get(key)!.visitors.add(ev.visitorId);
      byCity.get(key)!.events += 1;
    }
    return {
      countries: Array.from(byCountry.entries())
        .map(([country, set]) => ({ country, visitors: set.size }))
        .sort((a, b) => b.visitors - a.visitors),
      cities: Array.from(byCity.values())
        .map((c) => ({ country: c.country, city: c.city, visitors: c.visitors.size, events: c.events }))
        .sort((a, b) => b.visitors - a.visitors),
    };
  }, [scopedEvents]);

  // Devices, Browsers, OS
  const techStats = useMemo(() => {
    const countBy = (getter: (e: AnalyticsEventRecord) => string) => {
      const map = new Map<string, Set<string>>();
      for (const ev of scopedEvents) {
        const k = getter(ev) || 'Unknown';
        if (!map.has(k)) map.set(k, new Set());
        map.get(k)!.add(ev.sessionId);
      }
      const rows = Array.from(map.entries())
        .map(([label, set]) => ({ label, count: set.size }))
        .sort((a, b) => b.count - a.count);
      const total = Math.max(1, rows.reduce((s, r) => s + r.count, 0));
      return rows.map((r) => ({ ...r, pct: Math.round((r.count / total) * 100) }));
    };
    return {
      devices: countBy((e) => e.device),
      browsers: countBy((e) => e.browser),
      os: countBy((e) => e.os),
    };
  }, [scopedEvents]);

  // 6-step Conversion Funnel
  const funnelSteps = useMemo(() => {
    const stepDefs = [
      { label: '1. Visit', match: (list: AnalyticsEventRecord[]) => list.some((e) => e.eventName === 'page_view') },
      {
        label: '2. Generator Opened',
        match: (list: AnalyticsEventRecord[]) =>
          list.some((e) => e.eventName === 'invoice_started' || e.path.includes('/invoice-generator')),
      },
      {
        label: '3. Invoice Generated',
        match: (list: AnalyticsEventRecord[]) => list.some((e) => e.eventName === 'invoice_generated'),
      },
      {
        label: '4. PDF Downloaded',
        match: (list: AnalyticsEventRecord[]) => list.some((e) => e.eventName === 'pdf_downloaded'),
      },
      {
        label: '5. Pricing Viewed',
        match: (list: AnalyticsEventRecord[]) =>
          list.some((e) => e.eventName === 'pricing_viewed' || e.path.includes('/plans')),
      },
      {
        label: '6. Subscribed',
        match: (list: AnalyticsEventRecord[]) =>
          list.some((e) => e.eventName === 'subscribed' || e.eventName === 'checkout_started'),
      },
    ];
    const allSessions: AnalyticsEventRecord[][] = Array.from(sessionMap.values());
    const base = Math.max(1, allSessions.length);
    return stepDefs.map((step, idx) => {
      const count = allSessions.filter((list) => step.match(list)).length;
      const pctOfVisits = (count / base) * 100;
      return { ...step, idx, count, pctOfVisits };
    });
  }, [sessionMap]);

  // Events explorer
  const distinctEventNames = useMemo(
    () => Array.from(new Set(scopedEvents.map((e) => e.eventName))).sort(),
    [scopedEvents]
  );
  const distinctSources = useMemo(
    () => Array.from(new Set(scopedEvents.map((e) => e.utmSource || 'direct'))).sort(),
    [scopedEvents]
  );
  const filteredExplorerEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedEvents
      .filter((e) => {
        if (eventNameFilter !== 'all' && e.eventName !== eventNameFilter) return false;
        if (sourceFilter !== 'all' && (e.utmSource || 'direct') !== sourceFilter) return false;
        if (!q) return true;
        return (
          e.path.toLowerCase().includes(q) ||
          e.eventName.toLowerCase().includes(q) ||
          e.country.toLowerCase().includes(q) ||
          e.city.toLowerCase().includes(q) ||
          e.browser.toLowerCase().includes(q)
        );
      })
      .slice(0, 150);
  }, [scopedEvents, eventNameFilter, sourceFilter, searchQuery]);

  const handleExportCsv = () => {
    downloadCsv(
      `navobill-analytics-${daysRange}d.csv`,
      ['Timestamp', 'Event', 'Path', 'Source', 'Medium', 'Campaign', 'Country', 'City', 'Device', 'Browser', 'OS', 'TimeOnPageSec', 'SessionID'],
      scopedEvents.map((e) => [
        e.timestamp,
        e.eventName,
        e.path,
        e.utmSource,
        e.utmMedium,
        e.utmCampaign,
        e.country,
        e.city,
        e.device,
        e.browser,
        e.os,
        e.timeOnPageSec,
        e.sessionId,
      ])
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-neutral-900">Visitor Analytics</h2>
          <p className="text-xs text-neutral-500">
            First-party cookieless analytics via <span className="font-mono">/api/track</span> (IP hashed, DNT respected, rate-limited).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-neutral-200 bg-white p-0.5">
            {[1, 7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDaysRange(d)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                  daysRange === d ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                {d === 1 ? '24h' : `${d}d`}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-1.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Sub-Navigation */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-neutral-200 pb-2">
        {(
          [
            ['overview', 'Overview'],
            ['realtime', `Real-time (${realtimeData.onlineCount})`],
            ['pages', 'Pages'],
            ['sources', 'Sources & Campaigns'],
            ['geography', 'Geography'],
            ['devices', 'Devices & Browsers'],
            ['funnel', 'Conversion Funnel'],
            ['events', 'Events Explorer'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              subTab === id
                ? 'bg-neutral-900 text-white'
                : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {events.length === 0 && realtimeData.onlineCount === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center space-y-2.5">
          <p className="text-sm font-bold text-neutral-800">No visitor analytics recorded yet</p>
          <p className="text-xs text-neutral-500 max-w-md mx-auto">
            Live first-party events appear here within seconds as visitors browse the public site, or send a test event from{' '}
            <span className="font-semibold text-neutral-700">Audit &amp; Settings → Live Pipeline Test</span>.
          </p>
        </div>
      ) : subTab === 'overview' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
            {[
              { label: 'Unique Visitors', value: overviewStats.uniqueVisitors.toLocaleString('en-IN') },
              { label: 'Sessions', value: overviewStats.totalSessions.toLocaleString('en-IN') },
              { label: 'Page Views', value: overviewStats.pageViews.toLocaleString('en-IN') },
              { label: 'Bounce Rate', value: `${overviewStats.bounceRate.toFixed(1)}%` },
              { label: 'Avg Session Time', value: `${overviewStats.avgTimeSec}s` },
            ].map((k) => (
              <div key={k.label} className="bg-white border border-neutral-200 rounded-xl p-4">
                <p className="text-[11px] font-semibold text-neutral-500">{k.label}</p>
                <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-neutral-900">{k.value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-neutral-200 rounded-xl p-5">
              <h3 className="text-sm font-bold text-neutral-900 mb-3">Custom Event Totals</h3>
              <div className="divide-y divide-neutral-100 text-xs">
                {[
                  'session_start',
                  'invoice_started',
                  'invoice_generated',
                  'pdf_downloaded',
                  'template_changed',
                  'cta_clicked',
                  'signup_clicked',
                  'pricing_viewed',
                  'checkout_started',
                  'subscribed',
                ].map((evName) => {
                  const count = scopedEvents.filter((e) => e.eventName === evName).length;
                  return (
                    <div key={evName} className="py-2 flex items-center justify-between">
                      <span className="font-mono text-neutral-700">{evName}</span>
                      <span className="font-mono font-bold tabular-nums text-neutral-900">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl p-5">
              <h3 className="text-sm font-bold text-neutral-900 mb-3">Top Countries &amp; Sources</h3>
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-2">Countries</p>
                  {geoStats.countries.length === 0 ? (
                    <p className="text-neutral-400">No data yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {geoStats.countries.slice(0, 6).map((c) => (
                        <div key={c.country} className="flex items-center justify-between">
                          <span className="text-neutral-700 truncate">{c.country}</span>
                          <span className="font-mono tabular-nums font-semibold">{c.visitors}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-2">Channels</p>
                  {sourceStats.channels.length === 0 ? (
                    <p className="text-neutral-400">No data yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {sourceStats.channels.slice(0, 6).map((s) => (
                        <div key={s.source} className="flex items-center justify-between">
                          <span className="text-neutral-700 capitalize truncate">{s.source}</span>
                          <span className="font-mono tabular-nums font-semibold">{s.sessions}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Live Event Stream (Last 50 Events, Newest on Top) */}
          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-neutral-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Radio className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
                <h3 className="text-xs font-bold text-neutral-900">
                  Live Event Stream (Last 50 Events — Newest on Top)
                </h3>
              </div>
              <span className="text-[11px] font-mono text-neutral-500">
                {realtimeData.liveStream.length} events
              </span>
            </div>
            {realtimeData.liveStream.length === 0 ? (
              <div className="p-6 text-center text-xs text-neutral-500">
                Waiting for live events from <span className="font-mono">/api/track</span>…
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-neutral-50 z-10">
                    <tr className="border-b border-neutral-200 text-[11px] uppercase text-neutral-500">
                      <th className="py-2 px-4">Time</th>
                      <th className="py-2 px-4">Event</th>
                      <th className="py-2 px-4">Path</th>
                      <th className="py-2 px-4">Source</th>
                      <th className="py-2 px-4">Location</th>
                      <th className="py-2 px-4">Device</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {realtimeData.liveStream.map((ev) => (
                      <tr key={ev.id} className="hover:bg-neutral-50/80">
                        <td className="py-2 px-4 font-mono text-[11px] text-neutral-500 whitespace-nowrap">
                          {new Date(ev.timestamp).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </td>
                        <td className="py-2 px-4 whitespace-nowrap">
                          <span className="font-mono font-semibold text-neutral-900">{ev.eventName}</span>
                          {ev.isTest && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-bold">
                              TEST
                            </span>
                          )}
                          {ev.isDemo && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-bold">
                              DEMO
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-4 font-mono text-neutral-700">{ev.path}</td>
                        <td className="py-2 px-4 capitalize text-neutral-600">{ev.utmSource || 'direct'}</td>
                        <td className="py-2 px-4 text-neutral-600">
                          {ev.city}, {ev.country}
                        </td>
                        <td className="py-2 px-4 capitalize text-neutral-600">
                          {ev.device} · {ev.browser}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : subTab === 'realtime' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <Activity className="w-4 h-4" />
                  Users Online Now (60s Heartbeat)
                </div>
                <p className="mt-3 text-4xl font-extrabold font-mono tabular-nums text-neutral-900">
                  {realtimeData.onlineCount}
                </p>
                <p className="text-xs text-neutral-500 mt-1">
                  Visitors send a heartbeat every 30s and stay online if active within the last 60 seconds.
                </p>
              </div>
              <div className="pt-3 border-t border-neutral-100">
                <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-2">
                  Current Active Pages
                </p>
                {realtimeData.activePages.length === 0 ? (
                  <p className="text-xs text-neutral-400">No active pages right now.</p>
                ) : (
                  <div className="space-y-1.5 text-xs">
                    {realtimeData.activePages.map((p) => (
                      <div key={p.path} className="flex items-center justify-between gap-2">
                        <span className="font-mono text-neutral-800 truncate">{p.path}</span>
                        <span className="font-mono font-bold tabular-nums text-emerald-700">
                          {p.count} online
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-2 bg-white border border-neutral-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-neutral-200 text-xs font-bold text-neutral-900">
                Active Sessions Right Now (Last 60s)
              </div>
              {realtimeData.activeList.length === 0 ? (
                <div className="p-8 text-center text-xs text-neutral-500">
                  No visitors online in the last 60 seconds.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] text-neutral-500 uppercase">
                        <th className="py-2 px-4">Current Path</th>
                        <th className="py-2 px-4">Last Signal</th>
                        <th className="py-2 px-4">Location</th>
                        <th className="py-2 px-4">Device / Browser</th>
                        <th className="py-2 px-4 text-right">Last Seen</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {realtimeData.activeList.map((s) => (
                        <tr key={s.sessionId}>
                          <td className="py-2.5 px-4 font-mono text-neutral-900">
                            {s.path}
                            {s.isTest && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-bold">
                                TEST
                              </span>
                            )}
                            {s.isDemo && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-bold">
                                DEMO
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-neutral-600">{s.lastEvent}</td>
                          <td className="py-2.5 px-4 text-neutral-700">
                            {s.city}, {s.country}
                          </td>
                          <td className="py-2.5 px-4 text-neutral-600 capitalize">
                            {s.device} · {s.browser}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-neutral-500">
                            {new Date(s.lastSeenAt).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Live Event Stream (Last 50 Events) */}
          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-neutral-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Radio className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
                <h3 className="text-xs font-bold text-neutral-900">
                  Live Event Stream (Last 50 Events — Newest on Top)
                </h3>
              </div>
              <span className="text-[11px] font-mono text-neutral-500">
                {realtimeData.liveStream.length} events
              </span>
            </div>
            {realtimeData.liveStream.length === 0 ? (
              <div className="p-6 text-center text-xs text-neutral-500">
                No analytics events received yet.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-neutral-50 z-10">
                    <tr className="border-b border-neutral-200 text-[11px] uppercase text-neutral-500">
                      <th className="py-2 px-4">Timestamp</th>
                      <th className="py-2 px-4">Event</th>
                      <th className="py-2 px-4">Path</th>
                      <th className="py-2 px-4">Source</th>
                      <th className="py-2 px-4">Location</th>
                      <th className="py-2 px-4">Device / Browser</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {realtimeData.liveStream.map((ev) => (
                      <tr key={ev.id} className="hover:bg-neutral-50/80">
                        <td className="py-2 px-4 font-mono text-[11px] text-neutral-500 whitespace-nowrap">
                          {new Date(ev.timestamp).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </td>
                        <td className="py-2 px-4 font-mono font-semibold text-neutral-900 whitespace-nowrap">
                          {ev.eventName}
                          {ev.isTest && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-bold">
                              TEST
                            </span>
                          )}
                          {ev.isDemo && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-bold">
                              DEMO
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-4 font-mono text-neutral-700">{ev.path}</td>
                        <td className="py-2 px-4 capitalize text-neutral-600">{ev.utmSource || 'direct'}</td>
                        <td className="py-2 px-4 text-neutral-600">
                          {ev.city}, {ev.country}
                        </td>
                        <td className="py-2 px-4 capitalize text-neutral-600">
                          {ev.device} · {ev.browser}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : subTab === 'pages' ? (
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-bold uppercase text-neutral-500">
                  <th className="py-2.5 px-4">Page Path</th>
                  <th className="py-2.5 px-4 text-right">Views</th>
                  <th className="py-2.5 px-4 text-right">Unique Visitors</th>
                  <th className="py-2.5 px-4 text-right">Entry Sessions</th>
                  <th className="py-2.5 px-4 text-right">Exit Sessions</th>
                  <th className="py-2.5 px-4 text-right">Avg Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {pageStats.map((row) => (
                  <tr key={row.path} className="hover:bg-neutral-50">
                    <td className="py-2.5 px-4 font-mono font-semibold text-neutral-900">{row.path}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{row.views}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{row.uniqueVisitors}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700">{row.entries}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-neutral-600">{row.exits}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{row.avgTimeSec}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : subTab === 'sources' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-neutral-200 flex items-center gap-2 text-xs font-bold text-neutral-900">
              <Share2 className="w-3.5 h-3.5" /> Traffic Channels
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] uppercase text-neutral-500">
                  <th className="py-2 px-4">Source</th>
                  <th className="py-2 px-4 text-right">Sessions</th>
                  <th className="py-2 px-4 text-right">Conversions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {sourceStats.channels.map((c) => (
                  <tr key={c.source}>
                    <td className="py-2.5 px-4 font-semibold capitalize text-neutral-900">{c.source}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{c.sessions}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700">{c.conversions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-neutral-200 text-xs font-bold text-neutral-900">
              UTM Campaigns
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] uppercase text-neutral-500">
                  <th className="py-2 px-4">Campaign</th>
                  <th className="py-2 px-4">Source / Medium</th>
                  <th className="py-2 px-4 text-right">Sessions</th>
                  <th className="py-2 px-4 text-right">Conv.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {sourceStats.campaigns.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 px-4 text-center text-neutral-400">
                      No UTM campaign tags tracked in this range.
                    </td>
                  </tr>
                ) : (
                  sourceStats.campaigns.map((c) => (
                    <tr key={`${c.source}-${c.campaign}`}>
                      <td className="py-2.5 px-4 font-mono text-neutral-900">{c.campaign}</td>
                      <td className="py-2.5 px-4 text-neutral-600">
                        {c.source} / {c.medium}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">{c.sessions}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700">{c.conversions}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : subTab === 'geography' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-neutral-200 flex items-center gap-2 text-xs font-bold">
              <Globe className="w-3.5 h-3.5" /> Countries
            </div>
            <div className="divide-y divide-neutral-100 text-xs">
              {geoStats.countries.map((c) => (
                <div key={c.country} className="px-4 py-2.5 flex items-center justify-between">
                  <span className="font-semibold text-neutral-800">{c.country}</span>
                  <span className="font-mono tabular-nums text-neutral-700">{c.visitors} visitors</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2 bg-white border border-neutral-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-neutral-200 text-xs font-bold">Cities</div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] uppercase text-neutral-500">
                    <th className="py-2 px-4">City</th>
                    <th className="py-2 px-4">Country</th>
                    <th className="py-2 px-4 text-right">Unique Visitors</th>
                    <th className="py-2 px-4 text-right">Total Events</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {geoStats.cities.map((c) => (
                    <tr key={`${c.country}-${c.city}`}>
                      <td className="py-2.5 px-4 font-semibold text-neutral-900">{c.city}</td>
                      <td className="py-2.5 px-4 text-neutral-600">{c.country}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">{c.visitors}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">{c.events}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : subTab === 'devices' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(
            [
              ['Devices', techStats.devices],
              ['Browsers', techStats.browsers],
              ['Operating Systems', techStats.os],
            ] as const
          ).map(([title, rows]) => (
            <div key={title} className="bg-white border border-neutral-200 rounded-xl p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-neutral-900 mb-4">
                <Laptop className="w-3.5 h-3.5" /> {title}
              </div>
              <div className="space-y-3">
                {rows.map((r) => (
                  <div key={r.label}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="capitalize font-medium text-neutral-800">{r.label}</span>
                      <span className="font-mono tabular-nums text-neutral-600">
                        {r.count} ({r.pct}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                      <div className="h-full bg-neutral-900 rounded-full" style={{ width: `${Math.max(4, r.pct)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : subTab === 'funnel' ? (
        <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-neutral-900">Product Conversion Funnel</h3>
            <p className="text-xs text-neutral-500">
              Visit → Generator opened → Invoice generated → PDF downloaded → Pricing viewed → Subscribed
            </p>
          </div>
          <div className="space-y-3.5">
            {funnelSteps.map((step) => (
              <div key={step.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-900">{step.label}</span>
                  <span className="font-mono tabular-nums text-neutral-700">
                    {step.count} sessions ({step.pctOfVisits.toFixed(1)}%)
                  </span>
                </div>
                <div className="w-full h-6 rounded-lg bg-neutral-100 overflow-hidden">
                  <div
                    className="h-full bg-[#FF5238] rounded-lg transition-all"
                    style={{ width: `${Math.max(2, Math.min(100, step.pctOfVisits))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Events Explorer */
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="p-3 border-b border-neutral-200 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by path, event, city, browser…"
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#FF5238]"
              />
            </div>
            <SlidersHorizontal className="w-3.5 h-3.5 text-neutral-400" />
            <select
              value={eventNameFilter}
              onChange={(e) => setEventNameFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
            >
              <option value="all">All Events</option>
              {distinctEventNames.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
            >
              <option value="all">All Sources</option>
              {distinctSources.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] uppercase text-neutral-500">
                  <th className="py-2.5 px-4">Timestamp</th>
                  <th className="py-2.5 px-4">Event</th>
                  <th className="py-2.5 px-4">Path</th>
                  <th className="py-2.5 px-4">Source</th>
                  <th className="py-2.5 px-4">Location</th>
                  <th className="py-2.5 px-4">Device / Browser</th>
                  <th className="py-2.5 px-4 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredExplorerEvents.map((ev) => (
                  <tr key={ev.id} className="hover:bg-neutral-50">
                    <td className="py-2 px-4 font-mono text-[11px] text-neutral-500 whitespace-nowrap">
                      {new Date(ev.timestamp).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-2 px-4 font-mono font-semibold text-neutral-900">{ev.eventName}</td>
                    <td className="py-2 px-4 font-mono text-neutral-700">{ev.path}</td>
                    <td className="py-2 px-4 capitalize text-neutral-600">{ev.utmSource || 'direct'}</td>
                    <td className="py-2 px-4 text-neutral-600">
                      {ev.city}, {ev.country}
                    </td>
                    <td className="py-2 px-4 text-neutral-600 capitalize">
                      {ev.device} · {ev.browser} ({ev.os})
                    </td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums text-neutral-600">
                      {ev.timeOnPageSec}s
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
