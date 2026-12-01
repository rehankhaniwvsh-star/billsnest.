import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Headphones,
  Plus,
  RotateCcw,
  ShieldAlert,
  X,
} from 'lucide-react';
import type {
  AdminAlertsPayload,
  AlertCategory,
  HighPriorityAlert,
  SupportTicketCategory,
  SupportTicketPriority,
} from '../../types/billing';
import type { SupportInboxMessage } from '../../types/adminOps';
import { billingApi } from '../../services/billingApi';

interface AdminHighPriorityAlertsWidgetProps {
  alertsPayload: AdminAlertsPayload;
  inboxMessages?: SupportInboxMessage[];
  onAlertsUpdated: (next: AdminAlertsPayload) => void;
  onNavigateTab?: (tab: string) => void;
  onToast?: (type: 'ok' | 'err', text: string) => void;
}

function formatUptime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${Math.max(1, m)}m`;
}

function formatTimeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diffMs) || diffMs < 60_000) return 'just now';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export const AdminHighPriorityAlertsWidget: React.FC<AdminHighPriorityAlertsWidgetProps> = ({
  alertsPayload,
  inboxMessages = [],
  onAlertsUpdated,
  onNavigateTab,
  onToast,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | AlertCategory>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [priority, setPriority] = useState<SupportTicketPriority>('critical');
  const [category, setCategory] = useState<SupportTicketCategory>('payment');
  const [summary, setSummary] = useState('');
  const [creating, setCreating] = useState(false);

  // Merge unresolved critical/high support inbox messages from Firestore into the unified alert list
  const mergedAlerts = useMemo<HighPriorityAlert[]>(() => {
    const existingIds = new Set(alertsPayload.alerts.map((a) => a.id));
    const inboxAlerts: HighPriorityAlert[] = inboxMessages
      .filter((m) => m.status !== 'resolved' && (m.priority === 'critical' || m.priority === 'high'))
      .map((m) => ({
        id: `inbox_alert_${m.id}`,
        category: 'support_ticket' as const,
        severity: m.priority === 'critical' ? ('critical' as const) : ('high' as const),
        title: `${m.ticketNumber}: ${m.subject}`,
        description: m.message,
        customerEmail: m.email,
        sourceRef: m.ticketNumber,
        canAcknowledge: false,
        createdAt: m.createdAt,
      }))
      .filter((a) => !existingIds.has(a.id));

    return [...alertsPayload.alerts, ...inboxAlerts].sort((a, b) => {
      const rank = { critical: 0, high: 1, warning: 2 };
      const diff = rank[a.severity] - rank[b.severity];
      if (diff !== 0) return diff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [alertsPayload.alerts, inboxMessages]);

  const filteredAlerts = useMemo(
    () =>
      categoryFilter === 'all'
        ? mergedAlerts
        : mergedAlerts.filter((a) => a.category === categoryFilter),
    [mergedAlerts, categoryFilter]
  );

  const counts = useMemo(
    () => ({
      total: mergedAlerts.length,
      critical: mergedAlerts.filter((a) => a.severity === 'critical').length,
      system: mergedAlerts.filter((a) => a.category === 'system_health').length,
      payment: mergedAlerts.filter((a) => a.category === 'payment_failure').length,
      support: mergedAlerts.filter((a) => a.category === 'support_ticket').length,
    }),
    [mergedAlerts]
  );

  const health = alertsPayload.systemHealth;

  const handleAcknowledge = async (alertId: string) => {
    setBusyId(alertId);
    try {
      const res = await billingApi.acknowledgeAlert(alertId);
      onAlertsUpdated(res.alertsPayload);
      onToast?.('ok', 'Alert acknowledged.');
    } catch (err: any) {
      onToast?.('err', err?.message || 'Unable to acknowledge alert.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRestore = async () => {
    setBusyId('restore');
    try {
      const res = await billingApi.restoreDismissedAlerts();
      onAlertsUpdated(res.alertsPayload);
      onToast?.('ok', 'Dismissed alerts restored.');
    } catch (err: any) {
      onToast?.('err', err?.message || 'Unable to restore alerts.');
    } finally {
      setBusyId(null);
    }
  };

  const handleTicketStatus = async (ticketId: string, status: 'investigating' | 'resolved') => {
    setBusyId(ticketId);
    try {
      const res = await billingApi.updateSupportTicket(ticketId, {
        status,
        resolutionNote: status === 'resolved' ? 'Resolved via High-Priority Alerts panel' : undefined,
      });
      onAlertsUpdated(res.alertsPayload);
      onToast?.('ok', status === 'resolved' ? 'Support ticket marked resolved.' : 'Ticket marked investigating.');
    } catch (err: any) {
      onToast?.('err', err?.message || 'Unable to update ticket.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await billingApi.createSupportTicket({
        subject,
        customerEmail,
        customerName,
        priority,
        category,
        summary,
      });
      onAlertsUpdated(res.alertsPayload);
      setTicketModalOpen(false);
      setSubject('');
      setCustomerEmail('');
      setCustomerName('');
      setSummary('');
      onToast?.('ok', `Ticket ${res.ticket.ticketNumber} logged.`);
    } catch (err: any) {
      onToast?.('err', err?.message || 'Failed to log ticket.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
      {/* Header Row */}
      <div className="px-5 py-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ShieldAlert
            className={`w-4 h-4 ${counts.critical > 0 ? 'text-rose-600' : 'text-neutral-700'}`}
          />
          <div>
            <h3 className="text-sm font-bold text-neutral-900">High-Priority Operational Alerts</h3>
            <p className="text-xs text-neutral-500">
              Live system health metrics, payment verification failures, and critical support tickets.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {alertsPayload.dismissedCount > 0 && (
            <button
              type="button"
              onClick={handleRestore}
              disabled={busyId === 'restore'}
              className="px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-600 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restore ({alertsPayload.dismissedCount})
            </button>
          )}
          <button
            type="button"
            onClick={() => setTicketModalOpen(true)}
            className="px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Log Critical Ticket
          </button>
        </div>
      </div>

      {/* System Health Strip */}
      <div className="px-5 py-3 bg-neutral-50 border-b border-neutral-200 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
        <div>
          <p className="text-[11px] text-neutral-500">System Health</p>
          <p
            className={`font-bold capitalize mt-0.5 ${
              health.status === 'healthy'
                ? 'text-emerald-700'
                : health.status === 'degraded'
                ? 'text-amber-700'
                : 'text-rose-700'
            }`}
          >
            {health.status}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-neutral-500">Heap Usage</p>
          <p className="font-mono tabular-nums font-bold text-neutral-900 mt-0.5">
            {health.heapUsagePercent.toFixed(0)}%{' '}
            <span className="text-neutral-400 font-normal">({health.memoryHeapUsedMb}MB)</span>
          </p>
        </div>
        <div>
          <p className="text-[11px] text-neutral-500">Uptime</p>
          <p className="font-mono tabular-nums font-bold text-neutral-900 mt-0.5">
            {formatUptime(health.uptimeSeconds)}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-neutral-500">Throttle Rate</p>
          <p className="font-mono tabular-nums font-bold text-neutral-900 mt-0.5">
            {health.throttleRatePercent.toFixed(1)}%
          </p>
        </div>
        <div>
          <p className="text-[11px] text-neutral-500">Razorpay Keys</p>
          <p
            className={`font-bold mt-0.5 ${
              health.razorpayConfigured ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {health.razorpayConfigured ? 'Configured' : 'Missing'}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-neutral-500">Payment Failures</p>
          <p
            className={`font-mono tabular-nums font-bold mt-0.5 ${
              counts.payment > 0 ? 'text-rose-600' : 'text-neutral-900'
            }`}
          >
            {counts.payment}
          </p>
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="px-5 py-2.5 border-b border-neutral-200 flex flex-wrap items-center gap-1.5 text-xs">
        {(
          [
            ['all', `All Alerts (${counts.total})`],
            ['system_health', `System Health (${counts.system})`],
            ['payment_failure', `Payment Failures (${counts.payment})`],
            ['support_ticket', `Support Tickets (${counts.support})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setCategoryFilter(key)}
            className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
              categoryFilter === key
                ? 'bg-neutral-900 text-white'
                : 'text-neutral-600 hover:bg-neutral-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Alert Rows */}
      {filteredAlerts.length === 0 ? (
        <div className="px-5 py-7 flex items-center justify-center gap-2 text-xs text-neutral-600">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>No active high-priority alerts in this category. All core systems operating normally.</span>
        </div>
      ) : (
        <div className="divide-y divide-neutral-100">
          {filteredAlerts.slice(0, 8).map((alert) => {
            const Icon =
              alert.category === 'payment_failure'
                ? CreditCard
                : alert.category === 'support_ticket'
                ? Headphones
                : alert.severity === 'critical'
                ? AlertOctagon
                : Activity;
            const sevClass =
              alert.severity === 'critical'
                ? 'text-rose-700 bg-rose-50 border-rose-200'
                : alert.severity === 'high'
                ? 'text-amber-700 bg-amber-50 border-amber-200'
                : 'text-neutral-700 bg-neutral-100 border-neutral-200';

            return (
              <div
                key={alert.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-neutral-50/70"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`p-1.5 rounded-lg border shrink-0 mt-0.5 ${sevClass}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-neutral-900">{alert.title}</span>
                      <span
                        className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border ${sevClass}`}
                      >
                        {alert.severity}
                      </span>
                      {alert.metricValue && (
                        <span className="text-[11px] font-mono tabular-nums text-neutral-600">
                          {alert.metricValue}
                        </span>
                      )}
                      <span className="text-[11px] text-neutral-400">
                        {formatTimeAgo(alert.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-600 mt-0.5 line-clamp-2">{alert.description}</p>
                    {alert.customerEmail && (
                      <p className="text-[11px] text-neutral-500 mt-0.5 font-mono">
                        Customer: {alert.customerEmail}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {alert.ticketId && (
                    <>
                      {alert.ticketStatus !== 'investigating' && (
                        <button
                          type="button"
                          disabled={busyId === alert.ticketId}
                          onClick={() => handleTicketStatus(alert.ticketId!, 'investigating')}
                          className="px-2.5 py-1 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 text-[11px] font-semibold text-neutral-700 cursor-pointer"
                        >
                          Investigate
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === alert.ticketId}
                        onClick={() => handleTicketStatus(alert.ticketId!, 'resolved')}
                        className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        Resolve
                      </button>
                    </>
                  )}
                  {alert.id.startsWith('inbox_alert_') && onNavigateTab && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('inbox')}
                      className="px-2.5 py-1 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 text-[11px] font-semibold text-neutral-700 cursor-pointer"
                    >
                      Open Inbox
                    </button>
                  )}
                  {alert.targetTab && onNavigateTab && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab(alert.targetTab!)}
                      className="px-2.5 py-1 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 text-[11px] font-semibold text-neutral-700 cursor-pointer"
                    >
                      Inspect
                    </button>
                  )}
                  {alert.canAcknowledge && (
                    <button
                      type="button"
                      disabled={busyId === alert.id}
                      onClick={() => handleAcknowledge(alert.id)}
                      className="px-2.5 py-1 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 text-[11px] font-semibold text-neutral-500 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Log Critical Ticket Modal */}
      {ticketModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-neutral-200 rounded-2xl max-w-md w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#FF5238]" />
                <h4 className="text-sm font-bold text-neutral-900">Log Critical Support Ticket</h4>
              </div>
              <button
                type="button"
                onClick={() => setTicketModalOpen(false)}
                className="p-1 rounded-lg hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateTicket} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g., Razorpay UPI capture delay on Pro annual"
                  className="w-full px-3 py-2 rounded-lg border border-neutral-200 focus:outline-none focus:border-[#FF5238]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Customer Email</label>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="user@company.in"
                    className="w-full px-3 py-2 rounded-lg border border-neutral-200 focus:outline-none focus:border-[#FF5238]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Customer Name</label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3 py-2 rounded-lg border border-neutral-200 focus:outline-none focus:border-[#FF5238]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as SupportTicketPriority)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-200 bg-white"
                  >
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="normal">Normal</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-200 bg-white"
                  >
                    <option value="payment">Payment</option>
                    <option value="billing">Billing</option>
                    <option value="outage">Outage</option>
                    <option value="account">Account</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Summary</label>
                <textarea
                  required
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Describe the incident or payment reference..."
                  className="w-full px-3 py-2 rounded-lg border border-neutral-200 focus:outline-none focus:border-[#FF5238]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setTicketModalOpen(false)}
                  className="px-3 py-2 rounded-lg border border-neutral-200 font-semibold text-neutral-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 rounded-lg bg-[#FF5238] hover:bg-[#e5432b] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {creating ? 'Logging…' : 'Create Ticket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
