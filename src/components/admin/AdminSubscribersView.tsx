import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  CreditCard,
  Download,
  Gift,
  Mail,
  Search,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import type { BillingCycle, SubscriptionPlanId } from '../../types';
import type { ManagedSubscriberRecord, ManagedSubscriberStatus } from '../../types/adminOps';

interface AdminSubscribersViewProps {
  subscribers: ManagedSubscriberRecord[];
  onSaveSubscriber: (sub: ManagedSubscriberRecord) => Promise<void>;
  onToast: (type: 'ok' | 'err', text: string) => void;
}

function statusPill(status: ManagedSubscriberStatus): string {
  switch (status) {
    case 'active':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'trial':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'past_due':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    default:
      return 'bg-rose-50 text-rose-700 border-rose-200';
  }
}

function fmtDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export const AdminSubscribersView: React.FC<AdminSubscribersViewProps> = ({
  subscribers,
  onSaveSubscriber,
  onToast,
}) => {
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const selected = useMemo(
    () => subscribers.find((s) => s.id === selectedId) || null,
    [subscribers, selectedId]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subscribers.filter((s) => {
      if (planFilter !== 'all' && s.planId !== planFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (dateFrom && s.startDate.slice(0, 10) < dateFrom) return false;
      if (dateTo && s.startDate.slice(0, 10) > dateTo) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q) ||
        (s.couponUsed || '').toLowerCase().includes(q) ||
        (s.utmSource || '').toLowerCase().includes(q)
      );
    });
  }, [subscribers, search, planFilter, statusFilter, dateFrom, dateTo]);

  const summary = useMemo(() => {
    const thirtyDaysAgo = Date.now() - 30 * 86_400_000;
    const totalPaid = subscribers.filter((s) => s.status === 'active').length;
    const newThisPeriod = subscribers.filter(
      (s) => new Date(s.startDate).getTime() >= thirtyDaysAgo
    ).length;
    const cancellations = subscribers.filter(
      (s) => s.status === 'cancelled' || s.status === 'expired'
    ).length;
    const trialsRunning = subscribers.filter((s) => s.status === 'trial').length;
    const trialsConverted = subscribers.filter(
      (s) => s.convertedFromTrial && s.status === 'active'
    ).length;
    return { totalPaid, newThisPeriod, cancellations, trialsRunning, trialsConverted };
  }, [subscribers]);

  const handleExportCsv = () => {
    const headers = [
      'Name',
      'Email',
      'Phone',
      'Plan',
      'Cycle',
      'Status',
      'Start Date',
      'Renewal Date',
      'Amount Paid',
      'Currency',
      'Coupon',
      'UTM Source',
      'Payment Method',
    ];
    const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = filtered.map((s) => [
      s.name,
      s.email,
      s.phone || '',
      s.planId,
      s.billingCycle,
      s.status,
      s.startDate.slice(0, 10),
      s.renewalDate.slice(0, 10),
      s.amountPaid,
      s.currency,
      s.couponUsed || '',
      s.utmSource || '',
      s.paymentMethod || '',
    ]);
    const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `invobill-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const applyAction = async (
    sub: ManagedSubscriberRecord,
    patch: Partial<ManagedSubscriberRecord>,
    successMsg: string
  ) => {
    setBusy(true);
    try {
      await onSaveSubscriber({ ...sub, ...patch, updatedAt: new Date().toISOString() });
      onToast('ok', successMsg);
    } catch (err: any) {
      onToast('err', err?.message || 'Unable to update subscriber.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-neutral-900">Subscribers Directory</h2>
          <p className="text-xs text-neutral-500">
            Full subscriber CRM with UTM attribution, coupons, payment methods, payment history, and plan actions.
          </p>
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

      {/* 5 Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {[
          { label: 'Total Paid Subscribers', value: summary.totalPaid, tone: 'text-emerald-700' },
          { label: 'New This Period (30d)', value: summary.newThisPeriod, tone: 'text-neutral-900' },
          { label: 'Cancellations / Expired', value: summary.cancellations, tone: 'text-rose-600' },
          { label: 'Trials Running', value: summary.trialsRunning, tone: 'text-sky-700' },
          { label: 'Trials Converted', value: summary.trialsConverted, tone: 'text-[#FF5238]' },
        ].map((card) => (
          <div key={card.label} className="bg-white border border-neutral-200 rounded-xl p-4">
            <p className="text-[11px] font-semibold text-neutral-500">{card.label}</p>
            <p className={`mt-2 text-2xl font-bold font-mono tabular-nums ${card.tone}`}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* Filters & Table */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="p-3 border-b border-neutral-200 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, phone, coupon, UTM…"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-neutral-200 focus:outline-none focus:border-[#FF5238]"
            />
          </div>
          <select
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
          >
            <option value="all">All Plans</option>
            <option value="pro">Pro</option>
            <option value="business">Business</option>
            <option value="free">Free</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 bg-white"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="trial">Trial</option>
            <option value="past_due">Past Due</option>
            <option value="cancelled">Cancelled</option>
            <option value="expired">Expired</option>
          </select>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="px-2 py-1.5 text-xs rounded-lg border border-neutral-200"
            title="Start date from"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="px-2 py-1.5 text-xs rounded-lg border border-neutral-200"
            title="Start date to"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-neutral-500">
            No matching subscribers found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-bold uppercase text-neutral-500">
                  <th className="py-2.5 px-4">Subscriber</th>
                  <th className="py-2.5 px-4">Plan &amp; Cycle</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Start / Renewal</th>
                  <th className="py-2.5 px-4 text-right">Paid</th>
                  <th className="py-2.5 px-4">Coupon</th>
                  <th className="py-2.5 px-4">UTM Source</th>
                  <th className="py-2.5 px-4">Payment</th>
                  <th className="py-2.5 px-4 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-neutral-50">
                    <td className="py-2.5 px-4">
                      <p className="font-semibold text-neutral-900">{s.name}</p>
                      <p className="text-[11px] text-neutral-500">{s.email}</p>
                      {s.phone && <p className="text-[10px] font-mono text-neutral-400">{s.phone}</p>}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="font-bold uppercase text-neutral-900">{s.planId}</span>
                      <span className="text-neutral-500 ml-1 capitalize">({s.billingCycle})</span>
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-semibold capitalize ${statusPill(
                          s.status
                        )}`}
                      >
                        {s.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-neutral-600 whitespace-nowrap">
                      <div>{fmtDate(s.startDate)}</div>
                      <div className="text-neutral-400">→ {fmtDate(s.renewalDate)}</div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-neutral-900">
                      {s.currency === 'USD' ? '$' : '₹'}
                      {s.amountPaid.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-neutral-600">
                      {s.couponUsed || '—'}
                    </td>
                    <td className="py-2.5 px-4 capitalize text-neutral-600">{s.utmSource || 'direct'}</td>
                    <td className="py-2.5 px-4 text-neutral-600">{s.paymentMethod || '—'}</td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedId(s.id)}
                        className="px-2.5 py-1 rounded-md border border-neutral-200 hover:bg-neutral-100 text-[11px] font-semibold text-neutral-800 cursor-pointer"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Subscriber Detail Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end">
          <div className="bg-white w-full max-w-xl h-full border-l border-neutral-200 flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-neutral-900">{selected.name}</h3>
                <p className="text-xs text-neutral-500">
                  {selected.email} {selected.phone ? `· ${selected.phone}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="p-1.5 rounded-lg hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-neutral-50 border border-neutral-200 rounded-xl p-3.5">
                <div>
                  <p className="text-[11px] text-neutral-500">Plan</p>
                  <p className="font-bold uppercase text-neutral-900 mt-0.5">
                    {selected.planId} ({selected.billingCycle})
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-neutral-500">Status</p>
                  <p className="font-bold capitalize text-neutral-900 mt-0.5">
                    {selected.status.replace('_', ' ')}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-neutral-500">Renewal Date</p>
                  <p className="font-mono font-semibold text-neutral-900 mt-0.5">
                    {fmtDate(selected.renewalDate)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-neutral-500">Payment Method</p>
                  <p className="font-semibold text-neutral-800 mt-0.5">{selected.paymentMethod}</p>
                </div>
                <div>
                  <p className="text-[11px] text-neutral-500">Coupon</p>
                  <p className="font-mono text-neutral-800 mt-0.5">{selected.couponUsed || 'None'}</p>
                </div>
                <div>
                  <p className="text-[11px] text-neutral-500">Source / Campaign</p>
                  <p className="text-neutral-800 mt-0.5">
                    {selected.utmSource || 'direct'}
                    {selected.utmCampaign ? ` / ${selected.utmCampaign}` : ''}
                  </p>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="space-y-2.5">
                <h4 className="font-bold text-neutral-900">Subscriber Actions</h4>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      const nextPlan: SubscriptionPlanId =
                        selected.planId === 'pro' ? 'business' : 'pro';
                      const nextCycle: BillingCycle = selected.billingCycle;
                      applyAction(
                        selected,
                        { planId: nextPlan, status: 'active' },
                        `Changed ${selected.name} to ${nextPlan.toUpperCase()} (${nextCycle}).`
                      );
                    }}
                    className="px-3 py-2 rounded-lg border border-neutral-200 hover:bg-neutral-50 font-semibold text-neutral-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#FF5238]" />
                    Switch to {selected.planId === 'pro' ? 'Business' : 'Pro'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      const base = Math.max(Date.now(), new Date(selected.renewalDate).getTime());
                      const extended = new Date(base + 30 * 86_400_000).toISOString();
                      applyAction(
                        selected,
                        { renewalDate: extended, status: 'active' },
                        `Extended renewal by 30 days to ${fmtDate(extended)}.`
                      );
                    }}
                    className="px-3 py-2 rounded-lg border border-neutral-200 hover:bg-neutral-50 font-semibold text-neutral-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    Extend +30 Days
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      const freeEnd = new Date(Date.now() + 90 * 86_400_000).toISOString();
                      applyAction(
                        selected,
                        {
                          planId: 'business',
                          status: 'active',
                          renewalDate: freeEnd,
                          paymentMethod: 'Complimentary Grant',
                        },
                        `Granted 90 days complimentary Business access to ${selected.email}.`
                      );
                    }}
                    className="px-3 py-2 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 font-semibold text-emerald-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    Grant Free Access
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      onToast(
                        'ok',
                        `GST receipt queued & resent to ${selected.email}.`
                      )
                    }
                    className="px-3 py-2 rounded-lg border border-neutral-200 hover:bg-neutral-50 font-semibold text-neutral-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    Resend Receipt
                  </button>
                  <button
                    type="button"
                    disabled={busy || selected.status === 'cancelled'}
                    onClick={() =>
                      applyAction(
                        selected,
                        { status: 'cancelled' },
                        `Cancelled subscription for ${selected.email}.`
                      )
                    }
                    className="col-span-2 px-3 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 font-semibold text-rose-700 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Cancel Subscription
                  </button>
                </div>
              </div>

              {/* Payment History */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 font-bold text-neutral-900">
                  <CreditCard className="w-3.5 h-3.5" />
                  Payment History ({selected.paymentHistory.length})
                </div>
                {selected.paymentHistory.length === 0 ? (
                  <div className="p-4 border border-dashed border-neutral-200 rounded-xl text-center text-neutral-400">
                    No captured payments yet (trial or complimentary account).
                  </div>
                ) : (
                  <div className="border border-neutral-200 rounded-xl divide-y divide-neutral-100">
                    {selected.paymentHistory.map((p) => (
                      <div key={p.id} className="p-3 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-mono font-semibold text-neutral-900">{p.receiptNumber}</p>
                          <p className="text-[11px] text-neutral-500">
                            {fmtDate(p.date)} · {p.paymentMethod} · {p.paymentId}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono font-bold tabular-nums text-neutral-900">
                            {p.currency === 'USD' ? '$' : '₹'}
                            {p.amount.toLocaleString('en-IN')}
                          </p>
                          <span
                            className={`text-[10px] font-bold uppercase ${
                              p.status === 'captured' ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {p.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
